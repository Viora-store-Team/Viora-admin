import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

const loader = registerHooks({
  resolve(specifier, context, nextResolve) {
    const source = specifier === "@/lib/strings"
      ? new URL("../../src/lib/strings.ts", import.meta.url).href
      : specifier;
    return nextResolve(source, context);
  },
});
const { attemptKindLabel, mergeMessages, sideLabel } = await import("../../src/lib/admin/chatFormat.ts");
loader.deregister();

test("overlapping older and newer pages merge by sequence in ascending order", () => {
  const current = [{ seq: 5, text: "first copy" }, { seq: 6 }, { seq: 7 }];
  const older = [{ seq: 3 }, { seq: 5, text: "stale copy" }];
  const newer = [{ seq: 9 }, { seq: 7, text: "refreshed" }];
  const messages = mergeMessages(mergeMessages(current, newer), older);

  assert.deepEqual(messages.map(({ seq }) => seq), [3, 5, 6, 7, 9]);
  assert.equal(messages[3].text, "refreshed");
  assert.deepEqual(current.map(({ seq }) => seq), [5, 6, 7]);
});

test("contact attempt kinds have Arabic labels with a raw fallback", () => {
  assert.equal(attemptKindLabel("PHONE"), "رقم جوال");
  assert.equal(attemptKindLabel("LINK"), "رابط");
  assert.equal(attemptKindLabel("HANDLE"), "اسم مستخدم");
  assert.equal(attemptKindLabel("EMAIL"), "بريد إلكتروني");
  assert.equal(attemptKindLabel("KEYWORD"), "كلمة تدل على وسيلة تواصل");
  assert.equal(attemptKindLabel("FUTURE_KIND"), "FUTURE_KIND");
  assert.equal(attemptKindLabel("toString"), "toString");
});

test("both conversation sides have Arabic labels", () => {
  assert.equal(sideLabel("STORE"), "المتجر");
  assert.equal(sideLabel("CUSTOMER"), "الزبون");
});
