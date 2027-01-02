import { existsSync, readdirSync, readFileSync } from "node:fs";
import { basename, dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { babelParse, parse } from "vue/compiler-sfc";

const packageDir = fileURLToPath(new URL("../", import.meta.url));
const srcDir = join(packageDir, "src");
const testsDir = join(packageDir, "tests");

const FORBIDDEN_DATA_ATTRS = new Set([
  "data-open",
  "data-closed",
  "data-checked",
  "data-unchecked",
  "data-active",
  "data-inactive",
  "data-on",
  "data-off",
  "data-pressed",
  "data-selected",
]);

const RUN_TOGETHER_DATA_ATTRS = new Set(["data-capslock"]);
const CAMEL_CASE_HTML_ATTR_PROPS = new Set([
  "autoComplete",
  "inputMode",
  "readOnly",
  "tabIndex",
  "maxLength",
  "minLength",
  "autoFocus",
]);
const MULTI_AXIS_SECOND_MODELS = new Set(["month", "open", "visible", "expanded"]);
const SINGLE_DELAY_ALLOWLIST = new Set(["src/avatar/JokiAvatarFallback.vue"]);

const NON_FAMILY_DIRS = new Set(["shared", "early", "effect", "nuxt", "resolver", "color", "token"]);

const SHARED_PLACEMENT_CSS_VARS = new Set([
  "--joki-offset",
  "--joki-padding",
  "--joki-anchor-width",
  "--joki-available-height",
  "--joki-transform-origin",
]);
function walk(dir: string): string[] {
  const results: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) results.push(...walk(full));
    else results.push(full);
  }
  return results;
}

function findStaticComponentListeners(source: string, filename: string): string[] {
  const { descriptor } = parse(source, { filename });
  const root = descriptor.template?.ast;
  if (!root) return [];

  const findings: string[] = [];
  const visit = (nodes: typeof root.children): void => {
    for (const node of nodes) {
      if (node.type !== 1) continue;
      if (node.tagType === 1) {
        for (const prop of node.props) {
          if (prop.type !== 7) continue;
          const isOn = prop.name === "on";
          const isModel = prop.name === "model";
          const isBoundOnProp = prop.name === "bind" && prop.arg?.type === 4 && /^on[A-Z]/.test(prop.arg.content);
          if (isOn || isModel || isBoundOnProp) {
            findings.push(`<${node.tag}> ${prop.rawName ?? prop.name}`);
          }
        }
      }
      visit(node.children);
    }
  };

  visit(root.children);
  return findings;
}

function hasUndefinedType(typeNode: unknown): boolean {
  if (!typeNode || typeof typeNode !== "object") return true;
  const node = typeNode as {
    readonly type?: string;
    readonly types?: readonly unknown[];
    readonly typeAnnotation?: unknown;
  };
  if (
    node.type === "TSUndefinedKeyword" ||
    node.type === "TSUnknownKeyword" ||
    node.type === "TSAnyKeyword" ||
    node.type === "TSNeverKeyword"
  ) {
    return true;
  }
  if (node.type === "TSUnionType" && Array.isArray(node.types)) {
    return node.types.some(hasUndefinedType);
  }
  if (node.type === "TSParenthesizedType") {
    return hasUndefinedType(node.typeAnnotation);
  }
  return false;
}

function collectMissingUndefinedInMembers(members: readonly unknown[]): string[] {
  const missing: string[] = [];
  for (const member of members) {
    const prop = member as {
      readonly type?: string;
      readonly optional?: boolean;
      readonly key?: { readonly name?: string; readonly value?: string };
      readonly typeAnnotation?: { readonly typeAnnotation?: unknown };
    };
    if (prop.type !== "TSPropertySignature" || !prop.typeAnnotation?.typeAnnotation) continue;
    const key = prop.key?.name ?? prop.key?.value ?? "<unknown>";
    if (prop.optional && !hasUndefinedType(prop.typeAnnotation.typeAnnotation)) {
      missing.push(key);
    }
    for (const nested of collectMissingUndefinedInType(prop.typeAnnotation.typeAnnotation)) {
      missing.push(`${key}.${nested}`);
    }
  }
  return missing;
}

function collectMissingUndefinedInType(typeNode: unknown): string[] {
  if (!typeNode || typeof typeNode !== "object") return [];
  const node = typeNode as {
    readonly type?: string;
    readonly members?: readonly unknown[];
    readonly types?: readonly unknown[];
    readonly typeAnnotation?: unknown;
    readonly elementType?: unknown;
  };
  if (node.type === "TSTypeLiteral" && Array.isArray(node.members)) {
    return collectMissingUndefinedInMembers(node.members);
  }
  if ((node.type === "TSUnionType" || node.type === "TSIntersectionType") && Array.isArray(node.types)) {
    return node.types.flatMap(collectMissingUndefinedInType);
  }
  if (node.type === "TSParenthesizedType" || node.type === "TSTypeOperator") {
    return collectMissingUndefinedInType(node.typeAnnotation);
  }
  if (node.type === "TSArrayType") {
    return collectMissingUndefinedInType(node.elementType);
  }
  return [];
}

function findMacroTypeArg(ast: ReturnType<typeof babelParse>, macroName: string): unknown {
  let result: unknown = null;
  const visit = (node: unknown): void => {
    if (result !== null || !node || typeof node !== "object") return;
    const item = node as {
      readonly type?: string;
      readonly callee?: { readonly type?: string; readonly name?: string };
      readonly typeParameters?: { readonly params?: readonly unknown[] };
      readonly [key: string]: unknown;
    };
    if (item.type === "CallExpression" && item.callee?.type === "Identifier" && item.callee.name === macroName) {
      result = item.typeParameters?.params?.[0] ?? null;
      return;
    }
    for (const value of Object.values(item)) {
      if (Array.isArray(value)) {
        for (const child of value) visit(child);
      } else if (value && typeof value === "object" && "type" in value) {
        visit(value);
      }
    }
  };
  visit(ast.program);
  return result;
}

type DeclaredProp = {
  readonly name: string;
  readonly optional: boolean;
  readonly typeAnnotation: unknown;
};

function collectPropertySignatures(typeNode: unknown): readonly DeclaredProp[] {
  if (!typeNode || typeof typeNode !== "object") return [];
  const node = typeNode as {
    readonly type?: string;
    readonly members?: readonly unknown[];
    readonly types?: readonly unknown[];
    readonly typeAnnotation?: unknown;
  };
  if (node.type === "TSTypeLiteral" && Array.isArray(node.members)) {
    const out: DeclaredProp[] = [];
    for (const member of node.members) {
      const prop = member as {
        readonly type?: string;
        readonly optional?: boolean;
        readonly key?: { readonly name?: string; readonly value?: string };
        readonly typeAnnotation?: { readonly typeAnnotation?: unknown };
      };
      if (prop.type === "TSPropertySignature") {
        const name = prop.key?.name ?? prop.key?.value;
        if (name) {
          out.push({
            name,
            optional: Boolean(prop.optional),
            typeAnnotation: prop.typeAnnotation?.typeAnnotation ?? null,
          });
        }
      }
    }
    return out;
  }
  if (node.type === "TSIntersectionType" && Array.isArray(node.types)) {
    return node.types.flatMap(collectPropertySignatures);
  }
  if (node.type === "TSParenthesizedType") {
    return collectPropertySignatures(node.typeAnnotation);
  }
  return [];
}

function findBareBooleanGenericProps(
  genericAttr: string | boolean | undefined,
  declaredProps: readonly DeclaredProp[],
): { readonly propName: string; readonly paramName: string }[] {
  if (typeof genericAttr !== "string" || genericAttr.trim() === "") return [];
  const genericAst = babelParse(`type __Generic<${genericAttr}> = unknown;`, {
    sourceType: "module",
    plugins: ["typescript"],
  });
  const firstStmt = genericAst.program.body[0] as {
    readonly typeParameters?: {
      readonly params?: readonly {
        readonly name?: string;
        readonly constraint?: { readonly type?: string };
      }[];
    };
  };
  const boolParams = new Set<string>();
  for (const param of firstStmt?.typeParameters?.params ?? []) {
    if (param.name && param.constraint?.type === "TSBooleanKeyword") {
      boolParams.add(param.name);
    }
  }
  if (boolParams.size === 0) return [];

  const findBareParam = (typeNode: unknown, intersectedWithBoolean: boolean): string | null => {
    if (!typeNode || typeof typeNode !== "object") return null;
    const node = typeNode as {
      readonly type?: string;
      readonly typeName?: { readonly type?: string; readonly name?: string };
      readonly types?: readonly unknown[];
      readonly typeAnnotation?: unknown;
    };
    if (
      node.type === "TSTypeReference" &&
      node.typeName?.type === "Identifier" &&
      node.typeName.name &&
      boolParams.has(node.typeName.name)
    ) {
      return intersectedWithBoolean ? null : node.typeName.name;
    }
    if (node.type === "TSIntersectionType" && Array.isArray(node.types)) {
      const hasBool =
        intersectedWithBoolean ||
        node.types.some((item) => (item as { readonly type?: string } | null)?.type === "TSBooleanKeyword");
      for (const child of node.types) {
        const hit = findBareParam(child, hasBool);
        if (hit !== null) return hit;
      }
      return null;
    }
    if (node.type === "TSUnionType" && Array.isArray(node.types)) {
      for (const child of node.types) {
        const hit = findBareParam(child, intersectedWithBoolean);
        if (hit !== null) return hit;
      }
      return null;
    }
    if (node.type === "TSParenthesizedType") {
      return findBareParam(node.typeAnnotation, intersectedWithBoolean);
    }
    return null;
  };

  const findings: { readonly propName: string; readonly paramName: string }[] = [];
  for (const prop of declaredProps) {
    const paramName = findBareParam(prop.typeAnnotation, false);
    if (paramName !== null) {
      findings.push({ propName: prop.name, paramName });
    }
  }
  return findings;
}

function isReadonlyArrayType(typeNode: unknown): boolean {
  if (!typeNode || typeof typeNode !== "object") return false;
  const node = typeNode as {
    readonly type?: string;
    readonly operator?: string;
    readonly typeAnnotation?: unknown;
    readonly typeName?: { readonly type?: string; readonly name?: string };
    readonly types?: readonly unknown[];
    readonly elementType?: unknown;
  };
  if (node.type === "TSNamedTupleMember") {
    return isReadonlyArrayType(node.elementType);
  }
  if (node.type === "TSParenthesizedType" || node.type === "TSOptionalType") {
    return isReadonlyArrayType(node.typeAnnotation);
  }
  if (node.type === "TSTypeOperator" && node.operator === "readonly") {
    const inner = node.typeAnnotation as { readonly type?: string } | undefined;
    return inner?.type === "TSArrayType" || inner?.type === "TSTupleType";
  }
  if (
    node.type === "TSTypeReference" &&
    node.typeName?.type === "Identifier" &&
    node.typeName.name === "ReadonlyArray"
  ) {
    return true;
  }
  if ((node.type === "TSUnionType" || node.type === "TSIntersectionType") && Array.isArray(node.types)) {
    return node.types.some(isReadonlyArrayType);
  }
  return false;
}

function findReadonlyUpdateEmits(ast: ReturnType<typeof babelParse>): string[] {
  const firstParam = findMacroTypeArg(ast, "defineEmits") as
    | { readonly type?: string; readonly members?: readonly unknown[] }
    | undefined;
  if (firstParam?.type !== "TSTypeLiteral" || !Array.isArray(firstParam.members)) return [];
  const findings: string[] = [];
  for (const member of firstParam.members) {
    const sig = member as {
      readonly type?: string;
      readonly key?: { readonly name?: string; readonly value?: string };
      readonly typeAnnotation?: {
        readonly typeAnnotation?: { readonly type?: string; readonly elementTypes?: readonly unknown[] };
      };
      readonly parameters?: readonly { readonly typeAnnotation?: { readonly typeAnnotation?: unknown } }[];
    };
    if (sig.type === "TSPropertySignature") {
      const name = sig.key?.value ?? sig.key?.name;
      const tuple = sig.typeAnnotation?.typeAnnotation;
      if (
        name?.startsWith("update:") &&
        tuple?.type === "TSTupleType" &&
        Array.isArray(tuple.elementTypes) &&
        tuple.elementTypes.some(isReadonlyArrayType)
      ) {
        findings.push(name);
      }
    } else if (sig.type === "TSCallSignatureDeclaration" && Array.isArray(sig.parameters)) {
      const firstArg = sig.parameters[0]?.typeAnnotation?.typeAnnotation as
        | { readonly type?: string; readonly literal?: { readonly value?: unknown } }
        | undefined;
      const eventName =
        firstArg?.type === "TSLiteralType" && typeof firstArg.literal?.value === "string"
          ? firstArg.literal.value
          : null;
      if (
        eventName?.startsWith("update:") &&
        sig.parameters.slice(1).some((param) => isReadonlyArrayType(param.typeAnnotation?.typeAnnotation))
      ) {
        findings.push(eventName);
      }
    }
  }
  return findings;
}

function collectPolymorphicTemplateRefs(descriptor: ReturnType<typeof parse>["descriptor"]): Set<string> {
  const names = new Set<string>();
  const root = descriptor.template?.ast;
  if (!root) return names;
  const visit = (nodes: typeof root.children): void => {
    for (const node of nodes) {
      if (node.type !== 1) continue;
      if (node.tag === "component") {
        for (const prop of node.props) {
          if (prop.type === 6 && prop.name === "ref" && prop.value?.content) {
            names.add(prop.value.content);
          }
        }
      }
      visit(node.children);
    }
  };
  visit(root.children);
  return names;
}

function findUnsafePolymorphicTemplateRefs(
  descriptor: ReturnType<typeof parse>["descriptor"],
  ast: ReturnType<typeof babelParse>,
  declaredProps: readonly DeclaredProp[],
): readonly { readonly varName: string; readonly refName: string }[] {
  if (!declaredProps.some((prop) => prop.name === "as")) return [];
  const polyRefNames = collectPolymorphicTemplateRefs(descriptor);
  if (polyRefNames.size === 0) return [];

  const rawRefVars = new Map<string, string>();
  const declNodes = new Set<unknown>();

  const collectDecls = (node: unknown): void => {
    if (!node || typeof node !== "object") return;
    const item = node as {
      readonly type?: string;
      readonly id?: { readonly type?: string; readonly name?: string };
      readonly init?: {
        readonly type?: string;
        readonly callee?: { readonly type?: string; readonly name?: string };
        readonly arguments?: readonly { readonly type?: string; readonly value?: unknown }[];
      };
      readonly [key: string]: unknown;
    };
    if (
      item.type === "VariableDeclarator" &&
      item.id?.type === "Identifier" &&
      item.init?.type === "CallExpression" &&
      item.init.callee?.type === "Identifier" &&
      item.init.callee.name === "useTemplateRef"
    ) {
      const firstArg = item.init.arguments?.[0];
      if (
        item.id.name &&
        firstArg?.type === "StringLiteral" &&
        typeof firstArg.value === "string" &&
        polyRefNames.has(firstArg.value)
      ) {
        rawRefVars.set(item.id.name, firstArg.value);
        declNodes.add(item);
      }
    }
    for (const [key, value] of Object.entries(item)) {
      if (key === "loc" || key === "start" || key === "end") continue;
      if (Array.isArray(value)) {
        for (const child of value) collectDecls(child);
      } else if (value && typeof value === "object" && "type" in value) {
        collectDecls(value);
      }
    }
  };
  collectDecls(ast.program);
  if (rawRefVars.size === 0) return [];

  const SAFE_WRAPPERS = new Set(["resolveElement", "focusElement"]);
  const findings: { readonly varName: string; readonly refName: string }[] = [];
  const seen = new Set<string>();

  const isInsideSafeWrapper = (ancestors: readonly unknown[]): boolean => {
    for (let i = ancestors.length - 1; i >= 0; i--) {
      const anc = ancestors[i] as {
        readonly type?: string;
        readonly callee?: { readonly type?: string; readonly name?: string };
        readonly property?: { readonly type?: string; readonly name?: string };
        readonly computed?: boolean;
      };
      if (anc.type === "CallExpression") {
        return anc.callee?.type === "Identifier" && SAFE_WRAPPERS.has(anc.callee.name ?? "");
      }
      if (
        (anc.type === "MemberExpression" || anc.type === "OptionalMemberExpression") &&
        !anc.computed &&
        anc.property?.type === "Identifier" &&
        anc.property.name === "value"
      ) {
        continue;
      }
      if (
        anc.type === "LogicalExpression" ||
        anc.type === "ConditionalExpression" ||
        anc.type === "TSAsExpression" ||
        anc.type === "TSNonNullExpression"
      ) {
        continue;
      }
      return false;
    }
    return false;
  };

  const visit = (node: unknown, ancestors: unknown[]): void => {
    if (!node || typeof node !== "object" || declNodes.has(node)) return;
    const item = node as { readonly type?: string; readonly name?: string; readonly [key: string]: unknown };
    if (item.type === "Identifier" && item.name && rawRefVars.has(item.name)) {
      const parent = ancestors[ancestors.length - 1] as
        | {
            readonly type?: string;
            readonly key?: unknown;
            readonly property?: unknown;
            readonly computed?: boolean;
            readonly shorthand?: boolean;
          }
        | undefined;
      const isPropertyName =
        (parent?.type === "MemberExpression" || parent?.type === "OptionalMemberExpression") &&
        parent.property === item &&
        !parent.computed;
      const isNonShorthandObjectKey =
        parent?.type === "ObjectProperty" && parent.key === item && !parent.computed && !parent.shorthand;
      if (!isPropertyName && !isNonShorthandObjectKey && !isInsideSafeWrapper(ancestors) && !seen.has(item.name)) {
        seen.add(item.name);
        findings.push({ varName: item.name, refName: rawRefVars.get(item.name)! });
      }
      return;
    }
    ancestors.push(node);
    for (const [key, value] of Object.entries(item)) {
      if (key === "loc" || key === "start" || key === "end") continue;
      if (Array.isArray(value)) {
        for (const child of value) visit(child, ancestors);
      } else if (value && typeof value === "object" && "type" in value) {
        visit(value, ancestors);
      }
    }
    ancestors.pop();
  };
  visit(ast.program, []);
  return findings;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function hasUnusedAsProp(
  descriptor: ReturnType<typeof parse>["descriptor"],
  ast: ReturnType<typeof babelParse>,
  declaredProps: readonly DeclaredProp[],
): boolean {
  if (!declaredProps.some((prop) => prop.name === "as")) return false;

  const isPropsCall = (node: unknown): boolean => {
    const item = node as {
      readonly type?: string;
      readonly callee?: { readonly type?: string; readonly name?: string };
      readonly arguments?: readonly unknown[];
    } | null;
    if (item?.type !== "CallExpression" || item.callee?.type !== "Identifier") return false;
    return item.callee.name === "defineProps" || (item.callee.name === "withDefaults" && isPropsCall(item.arguments?.[0]));
  };

  let propsVarName: string | null = null;
  let destructuredAsLocal: string | null = null;
  let definePropsNode: unknown = null;

  for (const stmt of ast.program.body) {
    if (stmt.type === "VariableDeclaration") {
      for (const decl of stmt.declarations) {
        if (!isPropsCall(decl.init)) continue;
        definePropsNode = decl.init;
        if (decl.id.type === "Identifier") {
          propsVarName = decl.id.name;
        } else if (decl.id.type === "ObjectPattern") {
          for (const prop of decl.id.properties) {
            if (prop.type !== "ObjectProperty") continue;
            const keyName =
              prop.key.type === "Identifier"
                ? prop.key.name
                : prop.key.type === "StringLiteral"
                  ? prop.key.value
                  : null;
            if (keyName === "as") {
              const target = prop.value.type === "AssignmentPattern" ? prop.value.left : prop.value;
              if (target.type === "Identifier") destructuredAsLocal = target.name;
            }
          }
        }
      }
    } else if (stmt.type === "ExpressionStatement" && isPropsCall(stmt.expression)) {
      definePropsNode = stmt.expression;
    }
  }

  let usedInScript = false;
  const visitScript = (node: unknown, parent: unknown): void => {
    if (usedInScript || !node || typeof node !== "object" || node === definePropsNode) return;
    const item = node as {
      readonly type?: string;
      readonly name?: string;
      readonly object?: { readonly type?: string; readonly name?: string };
      readonly property?: { readonly type?: string; readonly name?: string; readonly value?: string };
      readonly computed?: boolean;
      readonly id?: { readonly type?: string; readonly properties?: readonly unknown[] };
      readonly init?: { readonly type?: string; readonly name?: string };
      readonly [key: string]: unknown;
    };
    if (
      propsVarName !== null &&
      item.type === "MemberExpression" &&
      item.object?.type === "Identifier" &&
      item.object.name === propsVarName &&
      ((!item.computed && item.property?.type === "Identifier" && item.property.name === "as") ||
        (item.computed && item.property?.type === "StringLiteral" && item.property.value === "as"))
    ) {
      usedInScript = true;
      return;
    }
    if (
      propsVarName !== null &&
      item.type === "VariableDeclarator" &&
      item.init?.type === "Identifier" &&
      item.init.name === propsVarName &&
      item.id?.type === "ObjectPattern"
    ) {
      for (const prop of item.id.properties ?? []) {
        const objProp = prop as {
          readonly type?: string;
          readonly key?: { readonly type?: string; readonly name?: string; readonly value?: string };
        };
        if (
          objProp.type === "ObjectProperty" &&
          ((objProp.key?.type === "Identifier" && objProp.key.name === "as") ||
            (objProp.key?.type === "StringLiteral" && objProp.key.value === "as"))
        ) {
          usedInScript = true;
          return;
        }
      }
    }
    if (destructuredAsLocal !== null && item.type === "Identifier" && item.name === destructuredAsLocal) {
      const parentType = (parent as { readonly type?: string } | null)?.type;
      if (parentType !== "ObjectProperty" && parentType !== "AssignmentPattern") {
        usedInScript = true;
        return;
      }
    }
    for (const [key, value] of Object.entries(item)) {
      if (key === "loc" || key === "start" || key === "end") continue;
      if (Array.isArray(value)) {
        for (const child of value) visitScript(child, item);
      } else if (value && typeof value === "object" && "type" in value) {
        visitScript(value, item);
      }
    }
  };
  visitScript(ast.program, null);
  if (usedInScript) return false;

  const templateRoot = descriptor.template?.ast;
  if (!templateRoot) return true;
  const escapedProps = propsVarName ? escapeRegExp(propsVarName) : null;
  const escapedLocal = destructuredAsLocal ? escapeRegExp(destructuredAsLocal) : null;
  const templatePatterns = [
    /\b\$props\.as\b/,
    ...(escapedProps ? [new RegExp(`\\b${escapedProps}\\.as\\b`)] : []),
    ...(escapedLocal ? [new RegExp(`\\b${escapedLocal}\\b`)] : [/(?<!\.)\bas\b/]),
  ];

  let usedInTemplate = false;
  const visitTemplate = (node: unknown): void => {
    if (usedInTemplate || !node || typeof node !== "object") return;
    const item = node as {
      readonly type?: number;
      readonly content?: { readonly content?: string };
      readonly exp?: { readonly content?: string };
      readonly props?: readonly unknown[];
      readonly children?: readonly unknown[];
    };
    const expr = item.type === 5 ? item.content?.content : item.type === 7 ? item.exp?.content : undefined;
    if (expr && templatePatterns.some((pattern) => pattern.test(expr))) {
      usedInTemplate = true;
      return;
    }
    for (const list of [item.props, item.children]) {
      if (Array.isArray(list)) {
        for (const child of list) visitTemplate(child);
      }
    }
  };
  visitTemplate(templateRoot);
  return !usedInTemplate;
}

function resolveLocalModule(fromFile: string, specifier: string): string | null {
  if (!specifier.startsWith(".") || specifier.endsWith(".vue")) return null;
  const base = resolve(dirname(fromFile), specifier.replace(/\.js$/, ".ts"));
  if (existsSync(base)) return base;
  const indexCandidate = resolve(dirname(fromFile), specifier.replace(/\.js$/, ""), "index.ts");
  return existsSync(indexCandidate) ? indexCandidate : null;
}

function collectPublicSymbols() {
  const entrypoints = [
    "index.ts",
    "color/index.ts",
    "early/index.ts",
    "effect/index.ts",
    "nuxt/index.ts",
    "resolver/index.ts",
    "token/index.ts",
  ];
  const astCache = new Map<string, ReturnType<typeof babelParse>>();
  const parseTs = (filePath: string): ReturnType<typeof babelParse> => {
    let ast = astCache.get(filePath);
    if (!ast) {
      ast = babelParse(readFileSync(filePath, "utf8"), { sourceType: "module", plugins: ["typescript"] });
      astCache.set(filePath, ast);
    }
    return ast;
  };
  const publicSymbolsByFile = new Map<string, Set<string>>();
  const addPublic = (file: string, name: string): void => {
    let set = publicSymbolsByFile.get(file);
    if (!set) {
      set = new Set<string>();
      publicSymbolsByFile.set(file, set);
    }
    set.add(name);
  };

  const visitedEntries = new Set<string>();
  const collectExports = (filePath: string): void => {
    if (visitedEntries.has(filePath) || !existsSync(filePath)) return;
    visitedEntries.add(filePath);
    for (const stmt of parseTs(filePath).program.body) {
      if (stmt.type === "ExportNamedDeclaration") {
        if (stmt.source) {
          const target = resolveLocalModule(filePath, stmt.source.value);
          if (!target) continue;
          for (const spec of stmt.specifiers) {
            if (spec.type === "ExportSpecifier") addPublic(target, spec.local.name);
          }
        } else if (stmt.declaration) {
          const decl = stmt.declaration as { readonly id?: { readonly name?: string } };
          if (decl.id?.name) addPublic(filePath, decl.id.name);
        }
      } else if (stmt.type === "ExportAllDeclaration") {
        const target = resolveLocalModule(filePath, stmt.source.value);
        if (target) collectExports(target);
      }
    }
  };

  for (const ep of entrypoints) collectExports(join(srcDir, ep));

  for (const [file, names] of Array.from(publicSymbolsByFile.entries())) {
    if (!existsSync(file)) continue;
    for (const stmt of parseTs(file).program.body) {
      if (stmt.type === "ExportNamedDeclaration" && stmt.source) {
        const target = resolveLocalModule(file, stmt.source.value);
        if (!target) continue;
        for (const spec of stmt.specifiers) {
          if (spec.type === "ExportSpecifier") {
            const exportedName = spec.exported.type === "Identifier" ? spec.exported.name : spec.exported.value;
            if (names.has(exportedName)) addPublic(target, spec.local.name);
          }
        }
      }
    }
  }

  return { publicSymbolsByFile, parseTs };
}

function isStringAutocompleteBranch(typeNode: unknown): boolean {
  if (!typeNode || typeof typeNode !== "object") return false;
  const node = typeNode as {
    readonly type?: string;
    readonly types?: readonly unknown[];
    readonly typeAnnotation?: unknown;
    readonly members?: readonly unknown[];
  };
  if (node.type === "TSParenthesizedType") {
    return isStringAutocompleteBranch(node.typeAnnotation);
  }
  if (node.type === "TSIntersectionType" && Array.isArray(node.types)) {
    const hasString = node.types.some((t) => (t as { readonly type?: string } | null)?.type === "TSStringKeyword");
    const hasEmptyObject = node.types.some((t) => {
      const item = t as { readonly type?: string; readonly members?: readonly unknown[] } | null;
      return item?.type === "TSTypeLiteral" && Array.isArray(item.members) && item.members.length === 0;
    });
    return hasString && hasEmptyObject;
  }
  return false;
}

function findTypeAliasInModule(
  filePath: string,
  symbolName: string,
  parseTs: (file: string) => ReturnType<typeof babelParse>,
  seen = new Set<string>(),
): { readonly file: string; readonly typeAnnotation: unknown } | null {
  const key = `${filePath}#${symbolName}`;
  if (seen.has(key) || !existsSync(filePath)) return null;
  seen.add(key);
  const ast = parseTs(filePath);
  for (const stmt of ast.program.body) {
    const decl = stmt.type === "ExportNamedDeclaration" ? stmt.declaration : stmt;
    if (decl?.type === "TSTypeAliasDeclaration" && decl.id.name === symbolName) {
      return { file: filePath, typeAnnotation: decl.typeAnnotation };
    }
    if (stmt.type === "ExportNamedDeclaration" && stmt.source) {
      for (const spec of stmt.specifiers) {
        if (spec.type === "ExportSpecifier") {
          const exportedName = spec.exported.type === "Identifier" ? spec.exported.name : spec.exported.value;
          if (exportedName === symbolName) {
            const target = resolveLocalModule(filePath, stmt.source.value);
            if (target) {
              const found = findTypeAliasInModule(target, spec.local.name, parseTs, seen);
              if (found) return found;
            }
          }
        }
      }
    } else if (stmt.type === "ExportAllDeclaration") {
      const target = resolveLocalModule(filePath, stmt.source.value);
      if (target) {
        const found = findTypeAliasInModule(target, symbolName, parseTs, seen);
        if (found) return found;
      }
    }
  }
  return null;
}

function isExtensibleReasonType(
  filePath: string,
  typeNode: unknown,
  parseTs: (file: string) => ReturnType<typeof babelParse>,
  seen = new Set<string>(),
): boolean {
  if (!typeNode || typeof typeNode !== "object") return false;
  const node = typeNode as {
    readonly type?: string;
    readonly types?: readonly unknown[];
    readonly typeAnnotation?: unknown;
    readonly typeName?: { readonly type?: string; readonly name?: string };
  };
  if (isStringAutocompleteBranch(node)) return true;
  if (node.type === "TSParenthesizedType") {
    return isExtensibleReasonType(filePath, node.typeAnnotation, parseTs, seen);
  }
  if (node.type === "TSUnionType" && Array.isArray(node.types)) {
    return node.types.some((branch) => isExtensibleReasonType(filePath, branch, parseTs, seen));
  }
  if (node.type === "TSTypeReference" && node.typeName?.type === "Identifier" && node.typeName.name) {
    const refName = node.typeName.name;
    const key = `${filePath}#${refName}`;
    if (seen.has(key)) return false;
    seen.add(key);
    const localFound = findTypeAliasInModule(filePath, refName, parseTs);
    if (localFound) {
      return isExtensibleReasonType(localFound.file, localFound.typeAnnotation, parseTs, seen);
    }
    const ast = parseTs(filePath);
    for (const stmt of ast.program.body) {
      if (stmt.type === "ImportDeclaration") {
        for (const spec of stmt.specifiers) {
          if (spec.type === "ImportSpecifier" && spec.local.name === refName) {
            const target = resolveLocalModule(filePath, stmt.source.value);
            if (!target) continue;
            const importedName = spec.imported.type === "Identifier" ? spec.imported.name : spec.imported.value;
            const importedFound = findTypeAliasInModule(target, importedName, parseTs);
            if (importedFound) {
              return isExtensibleReasonType(importedFound.file, importedFound.typeAnnotation, parseTs, seen);
            }
          }
        }
      }
    }
  }
  return false;
}

function checkPublicTypes(): string[] {
  const { publicSymbolsByFile, parseTs } = collectPublicSymbols();
  const findings: string[] = [];
  for (const [file, names] of publicSymbolsByFile) {
    if (!existsSync(file)) continue;
    const rel = relative(packageDir, file);
    const reportMissingUndefined = (typeName: string, missingProps: readonly string[]): void => {
      for (const propName of missingProps) {
        findings.push(
          `${rel}: optional property "${typeName}.${propName}" is missing "| undefined". Why: consumers compiling with exactOptionalPropertyTypes cannot pass explicit undefined values otherwise. Fix: type "${propName}?: <Type> | undefined".`,
        );
      }
    };
    for (const stmt of parseTs(file).program.body) {
      const decl = stmt.type === "ExportNamedDeclaration" ? stmt.declaration : stmt;
      if (!decl) continue;
      if (decl.type === "TSInterfaceDeclaration" && names.has(decl.id.name)) {
        reportMissingUndefined(decl.id.name, collectMissingUndefinedInMembers(decl.body.body));
      } else if (decl.type === "TSTypeAliasDeclaration" && names.has(decl.id.name)) {
        reportMissingUndefined(decl.id.name, collectMissingUndefinedInType(decl.typeAnnotation));
        if (decl.id.name.endsWith("Reason") && !isExtensibleReasonType(file, decl.typeAnnotation, parseTs)) {
          findings.push(
            `${rel}: exported reason union "${decl.id.name}" must include "| (string & {})". Why: minor 1.x releases may add new reasons without breaking consumer code. Fix: append "| (string & {})" to "${decl.id.name}".`,
          );
        }
      }
    }
  }
  return findings;
}

const problems: string[] = [];
const srcFiles = walk(srcDir);

for (const file of srcFiles) {
  const rel = relative(packageDir, file);
  const content = readFileSync(file, "utf8");

  if (file.endsWith(".vue")) {
    const scriptTag = /<script\b[^>]*>/.exec(content)?.[0];
    if (!scriptTag || !/^<script\s+setup\s+lang="ts"(?:\s|>)/.test(scriptTag)) {
      problems.push(`${rel}: SFC must use <script setup lang="ts">`);
    } else if (/\bvapor\b/.test(scriptTag)) {
      problems.push(`${rel}: omit explicit "vapor" on <script setup> (@vitejs/plugin-vue compiles client as Vapor and server as SSR)`);
    }

    for (const hit of findStaticComponentListeners(content, rel)) {
      problems.push(`${rel}: bind listeners on ${hit} via v-bind instead of static event/model directives`);
    }

    const { descriptor } = parse(content, { filename: rel });
    const scriptContent = descriptor.scriptSetup?.content;
    if (scriptContent) {
      const scriptAst = babelParse(scriptContent, { sourceType: "module", plugins: ["typescript"] });
      const propsType = findMacroTypeArg(scriptAst, "defineProps");
      const declaredProps = collectPropertySignatures(propsType);

      for (const propName of collectMissingUndefinedInType(propsType)) {
        problems.push(
          `${rel}: optional prop "${propName}" is missing "| undefined". Why: consumers compiling with exactOptionalPropertyTypes cannot pass explicit undefined values otherwise. Fix: type "${propName}?: <Type> | undefined".`,
        );
      }

      for (const hit of findBareBooleanGenericProps(descriptor.scriptSetup?.attrs.generic, declaredProps)) {
        problems.push(
          `${rel}: generic boolean prop "${hit.propName}" uses bare "${hit.paramName}" without "& boolean". Why: Vue's SFC compiler drops runtime { type: Boolean } coercion for generic parameters, so shorthand <Comp ${hit.propName}> arrives as "" instead of true. Fix: type "${hit.propName}?: (${hit.paramName} & boolean) | undefined".`,
        );
      }

      if (basename(file).startsWith("Joki")) {
        for (const emitName of findReadonlyUpdateEmits(scriptAst)) {
          problems.push(
            `${rel}: emit "${emitName}" uses a readonly array payload. Why: Vue v-model bound to mutable refs like ref<T[]>([]) fails type-checking against readonly arrays. Fix: emit a mutable array type (T[]) and clone readonly internal state before emitting.`,
          );
        }

        for (const prop of declaredProps) {
          if (CAMEL_CASE_HTML_ATTR_PROPS.has(prop.name)) {
            const lower = prop.name.toLowerCase();
            problems.push(
              `${rel}: prop "${prop.name}" uses camelCase HTML attribute naming. Why: HTML and Vue templates pass lowercase "${lower}", causing camelCase props to miss the component prop and fall through onto the wrapper element. Fix: rename prop "${prop.name}" to "${lower}".`,
            );
          }
        }

        for (const hit of findUnsafePolymorphicTemplateRefs(descriptor, scriptAst, declaredProps)) {
          problems.push(
            `${rel}: polymorphic template ref "${hit.varName}" (for <component ref="${hit.refName}">) is used without DOM resolution. Why: in Vue Vapor, template refs on <component :is="CustomComponent"> resolve to the component instance rather than an HTMLElement, causing runtime DOM errors. Fix: use usePolymorphicElement() with a local v-* directive on <component>, or unwrap useTemplateRef("${hit.refName}") via resolveElement()/focusElement().`,
          );
        }
      }

      if (hasUnusedAsProp(descriptor, scriptAst, declaredProps)) {
        problems.push(
          `${rel}: declared prop "as" is never referenced in template or script. Why: dead "as" props mislead consumers into thinking the component is polymorphic when it renders a fixed element. Fix: bind <component :is="props.as"> (or consume props.as) or remove the "as" prop.`,
        );
      }
    }

    if (/\bdefineModel\s*(?:<|\()/.test(content)) {
      problems.push(`${rel}: use useControllable with explicit props/emits instead of defineModel`);
    }

    if (basename(file).startsWith("Joki") && /<slot\b/.test(content) && !/\bdefineSlots\s*(?:<|\()/.test(content)) {
      problems.push(`${rel}: components with <slot> must declare explicit defineSlots<...>()`);
    }

    const updateModels = [...content.matchAll(/["']update:([A-Za-z0-9]+)["']\s*:/g)]
      .map((match) => match[1])
      .filter((name): name is string => Boolean(name));
    const uniqueUpdateModels = new Set(updateModels);
    if (uniqueUpdateModels.size > 0) {
      const defaultsBlock = /withDefaults\s*\([\s\S]*?,\s*\{([\s\S]*?)\}\s*\)/.exec(content)?.[1] ?? "";
      for (const propName of uniqueUpdateModels) {
        if (!new RegExp(`\\b${propName}\\s*:\\s*undefined\\b`).test(defaultsBlock)) {
          problems.push(`${rel}: controllable prop "${propName}" must default to undefined in withDefaults`);
        }
      }
      if (uniqueUpdateModels.has("modelValue")) {
        for (const axis of uniqueUpdateModels) {
          if (axis !== "modelValue" && !MULTI_AXIS_SECOND_MODELS.has(axis)) {
            problems.push(`${rel}: avoid dual modelValue + named alias model "update:${axis}" (use only the named v-model)`);
          }
        }
      }
      if (uniqueUpdateModels.has("modelValue") && /\bdefault(?:Layout|Page)\b/.test(content)) {
        problems.push(`${rel}: pair defaultLayout/defaultPage with a named v-model instead of modelValue`);
      }
    }

    if (/\breadonly\s+delay\??\s*:/.test(content) && !SINGLE_DELAY_ALLOWLIST.has(rel.replaceAll("\\", "/"))) {
      problems.push(`${rel}: use "openDelay"/"closeDelay" instead of bare "delay"`);
    }
  }

  if (file.endsWith(".vue") || file.endsWith(".ts")) {
    if (/\basChild\b/.test(content)) {
      problems.push(`${rel}: asChild is not used in joki-ui; render the part's own element with an \`as\` prop`);
    }

    for (const match of content.matchAll(/\b(data-[a-z0-9-]+)\b/g)) {
      const attr = match[1];
      if (attr && FORBIDDEN_DATA_ATTRS.has(attr)) {
        problems.push(`${rel}: use data-state instead of "${attr}"`);
      }
      if (attr && RUN_TOGETHER_DATA_ATTRS.has(attr)) {
        problems.push(`${rel}: use kebab-case data-* attribute instead of "${attr}"`);
      }
    }

    for (const match of content.matchAll(/export\s+interface\s+([A-Za-z0-9]+Details)\b[^{]*\{([\s\S]*?)\n\}/g)) {
      const iface = match[1];
      const body = match[2] ?? "";
      if (/\b(?:preventDefault|defaultPrevented)\b/.test(body)) {
        problems.push(`${rel}: ${iface} must use cancel()/canceled instead of preventDefault/defaultPrevented`);
      }
    }
  }

  if (file.endsWith(".vue") || file.endsWith(".ts") || file.endsWith(".css")) {
    const relFromSrc = relative(srcDir, file).replaceAll("\\", "/");
    const topDir = relFromSrc.includes("/") ? relFromSrc.slice(0, relFromSrc.indexOf("/")) : null;
    const familyPrefix = topDir !== null && !NON_FAMILY_DIRS.has(topDir) ? `--joki-${topDir}-` : null;

    for (const match of content.matchAll(/(?<![A-Za-z0-9_-])(--[a-z][a-z0-9-]*)(?=\s*[:),'"`])/g)) {
      const prop = match[1];
      if (!prop) continue;
      if (!prop.startsWith("--joki-")) {
        problems.push(`${rel}: CSS custom property "${prop}" must start with "--joki-"`);
      } else if (
        familyPrefix !== null &&
        !SHARED_PLACEMENT_CSS_VARS.has(prop) &&
        !prop.startsWith(familyPrefix)
      ) {
        problems.push(
          `${rel}: component-scoped CSS custom property "${prop}" must start with "${familyPrefix}"`,
        );
      }
    }
  }
}

problems.push(...checkPublicTypes());

const indexPath = join(srcDir, "index.ts");
const indexContent = readFileSync(indexPath, "utf8");

if (/\bexport\s+default\b/.test(indexContent)) {
  problems.push("src/index.ts: use named exports only (no `export default`)");
}

for (const match of indexContent.matchAll(/export\s+type\s*\{([\s\S]*?)\}/g)) {
  const block = match[1] ?? "";
  for (const nameMatch of block.matchAll(/\b(Joki[A-Za-z0-9]+)\b/g)) {
    problems.push(`src/index.ts: non-component type export "${nameMatch[1]}" must not carry the "Joki" prefix`);
  }
}
for (const match of indexContent.matchAll(/\btype\s+(Joki[A-Za-z0-9]+)\b/g)) {
  problems.push(`src/index.ts: non-component type export "${match[1]}" must not carry the "Joki" prefix`);
}

const exportedComponents = new Set<string>();
for (const match of indexContent.matchAll(/export\s*\{\s*default\s+as\s+(Joki[A-Za-z0-9]+)\s*\}/g)) {
  if (match[1]) exportedComponents.add(match[1]);
}

for (const entry of readdirSync(srcDir, { withFileTypes: true })) {
  if (!entry.isDirectory() || NON_FAMILY_DIRS.has(entry.name)) continue;

  const familyDir = join(srcDir, entry.name);
  for (const file of walk(familyDir)) {
    const name = basename(file);
    if (name.startsWith("Joki") && name.endsWith(".vue")) {
      const componentName = name.slice(0, -4);
      if (!exportedComponents.has(componentName)) {
        problems.push(`src/index.ts: missing named export for ${componentName} (${relative(packageDir, file)})`);
      }
    }
  }

  const familyTestDir = join(testsDir, entry.name);
  const testFiles = existsSync(familyTestDir)
    ? walk(familyTestDir).filter((file) => file.endsWith(".test.ts"))
    : [];
  if (testFiles.length === 0) {
    problems.push(`tests/${entry.name}/: missing browser test file (*.test.ts) for component family "${entry.name}"`);
  }
}

const nuxtComponentsPath = join(srcDir, "nuxt/components.ts");
const nuxtComponentsContent = readFileSync(nuxtComponentsPath, "utf8");
const nuxtComponents = new Set<string>();
for (const match of nuxtComponentsContent.matchAll(/"(Joki[A-Za-z0-9]+)"/g)) {
  if (match[1]) nuxtComponents.add(match[1]);
}
for (const name of exportedComponents) {
  if (!nuxtComponents.has(name)) {
    problems.push(`src/nuxt/components.ts: missing auto-import registration for ${name}`);
  }
}
for (const name of nuxtComponents) {
  if (!exportedComponents.has(name)) {
    problems.push(`src/nuxt/components.ts: unknown component ${name} (not exported by src/index.ts)`);
  }
}

const nuxtPagePath = join(packageDir, "consumer/nuxt/pages/index.vue");
if (!existsSync(nuxtPagePath)) {
  problems.push("consumer/nuxt/pages/index.vue: missing Nuxt consumer page for exported component sync check");
} else {
  const nuxtPageContent = readFileSync(nuxtPagePath, "utf8");
  const nuxtPageComponents = new Set<string>();
  for (const match of nuxtPageContent.matchAll(/<(Joki[A-Za-z0-9]+)\b/g)) {
    if (match[1]) nuxtPageComponents.add(match[1]);
  }
  for (const name of exportedComponents) {
    if (!nuxtPageComponents.has(name)) {
      problems.push(`consumer/nuxt/pages/index.vue: missing render check for exported component ${name}`);
    }
  }
  for (const name of nuxtPageComponents) {
    if (!exportedComponents.has(name)) {
      problems.push(`consumer/nuxt/pages/index.vue: unknown component ${name} (not exported by src/index.ts)`);
    }
  }
}

if (problems.length > 0) {
  console.error(`joki-ui conventions check failed with ${problems.length} problem(s):\n- ${problems.join("\n- ")}`);
  process.exit(1);
}

console.log(
  `joki-ui conventions ok (${srcFiles.length} source files, ${exportedComponents.size} exported Joki* components).`,
);
