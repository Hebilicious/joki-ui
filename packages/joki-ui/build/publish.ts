/**
 * Publishes the joki-ui version that a release tag names, from release-npm.yml. It packs the built package (after
 * `moon run verify`, which builds and checks it), checks that the packed version is the tag's, skips a version that is
 * on npm already, and publishes with npm's trusted publishing: npm trusts this repository's workflow (OIDC), so there
 * is no token, and npm adds provenance. npm accepts a trusted publisher only for a package that exists, so a missing
 * package stops here: reserve the name first (.agents/skills/npm-release).
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

const { values } = parseArgs({ options: { version: { type: "string" } } });
const packageDir = fileURLToPath(new URL("../", import.meta.url));
const { name, version } = JSON.parse(readFileSync(join(packageDir, "package.json"), "utf8")) as {
  name: string;
  version: string;
};

if (values.version !== version) {
  console.error(`The tag names version ${values.version ?? "(none)"}, but ${name} has version ${version}.`);
  process.exit(1);
}

function npmView(spec: string, field: string): string | undefined {
  try {
    return execFileSync("npm", ["view", spec, field], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return undefined; // npm view fails when the package or the version does not exist.
  }
}

if (npmView(name, "name") === undefined) {
  console.error(
    `${name} is not on npm, so it has no trusted publisher yet. Nothing was published. Reserve the name and add the ` +
      "trusted publisher, as .agents/skills/npm-release tells, then run this workflow again.",
  );
  process.exit(1);
}
if (npmView(`${name}@${version}`, "version") === version) {
  console.log(`${name}@${version} is on npm already.`);
  process.exit(0);
}

const destination = mkdtempSync(join(tmpdir(), "joki-ui-publish-"));
try {
  execFileSync("pnpm", ["pack", "--pack-destination", destination], { cwd: packageDir, stdio: "inherit" });
  const tarball = readdirSync(destination).find((file) => file.endsWith(".tgz"));
  if (!tarball) throw new Error("pnpm pack wrote no tarball");
  const tag = version.includes("-") ? ["--tag", "next"] : [];
  execFileSync("npm", ["publish", join(destination, tarball), "--access", "public", ...tag], { stdio: "inherit" });
  console.log(`Published ${name}@${version}.`);
} finally {
  rmSync(destination, { recursive: true, force: true });
}
