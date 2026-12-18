import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const html = fs.readFileSync("index.html", "utf8");
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
function setup() {
  const calls = [];
  const context = vm.createContext({ window: {}, URL, URLSearchParams, Intl, fetch: async (...args) => {
    calls.push(args);
    return { ok: true, json: async () => ({ ParsedResults: [{ ParsedText: "Widget 10 pcs $2.00 $20.00" }] }) };
  }});
  vm.runInContext(script, context);
  return { context, calls };
}
test("origin parsing excludes quantities and rejects ambiguous text", () => {
  const { context } = setup();
  assert.equal(context.detectOrigin("Widget made in Vietnam 10 pcs $2.00 $20.00"), "Vietnam");
  assert.equal(context.detectOrigin("Country of origin: United States"), "United States");
  assert.equal(context.detectOrigin("Widget made in Vietnam factory batch"), "");
});
test("OCR requires consent and a public HTTPS URL", async () => {
  const { context, calls } = setup();
  await context.runOcrSpace({ invoice_image_url: "https://example.com/invoice" }, "test-key");
  await context.runOcrSpace({ invoice_image_url: "https://127.0.0.1/file", external_ocr_consent: true }, "test-key");
  assert.equal(calls.length, 0);
  await context.runOcrSpace({ invoice_image_url: "https://example.com/invoice", external_ocr_consent: true }, "test-key");
  assert.equal(calls.length, 1);
});
