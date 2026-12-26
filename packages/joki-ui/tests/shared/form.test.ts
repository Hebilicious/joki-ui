import { describe, expect, test } from "vite-plus/test";
import { ownerForm } from "../../src/shared/form.js";

describe("ownerForm", () => {
  test("returns the enclosing form when formId is omitted", () => {
    const form = document.createElement("form");
    const el = document.createElement("div");
    form.append(el);
    document.body.append(form);
    try {
      expect(ownerForm(el)).toBe(form);
    } finally {
      form.remove();
    }
  });

  test("resolves a form by id in Document, ignoring an enclosing form and non-form targets", () => {
    const innerForm = document.createElement("form");
    const targetForm = document.createElement("form");
    targetForm.id = "target-owner-form";
    const nonForm = document.createElement("div");
    nonForm.id = "not-a-form";
    const el = document.createElement("div");
    innerForm.append(el);
    document.body.append(innerForm, targetForm, nonForm);
    try {
      expect(ownerForm(el, "target-owner-form")).toBe(targetForm);
      expect(ownerForm(el, "not-a-form")).toBeNull();
      expect(ownerForm(el, "missing-form")).toBeNull();
    } finally {
      innerForm.remove();
      targetForm.remove();
      nonForm.remove();
    }
  });

  test("resolves a form by id inside a ShadowRoot and returns null for detached elements with formId", () => {
    const host = document.createElement("div");
    const shadow = host.attachShadow({ mode: "open" });
    const shadowForm = document.createElement("form");
    shadowForm.id = "shadow-owner-form";
    const el = document.createElement("div");
    shadow.append(shadowForm, el);
    document.body.append(host);
    const detached = document.createElement("div");
    try {
      expect(ownerForm(el, "shadow-owner-form")).toBe(shadowForm);
      expect(ownerForm(detached, "shadow-owner-form")).toBeNull();
      expect(ownerForm(detached)).toBeNull();
    } finally {
      host.remove();
    }
  });
});
