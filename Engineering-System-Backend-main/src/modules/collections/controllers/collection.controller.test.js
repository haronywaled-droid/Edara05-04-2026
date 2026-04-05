import test from "node:test";
import assert from "node:assert/strict";
import { normalizeCollectionUpdatePayload } from "./collection.controller.js";

test("normalizeCollectionUpdatePayload maps legacy action to paymentButtons without dropping existing entries", () => {
  const payload = normalizeCollectionUpdatePayload(
    { action: "البيان" },
    {
      paymentButtons: [{ buttonLabel: "الأمر", buttonAction: "pending" }],
    }
  );

  assert.equal(payload.action, undefined);
  assert.deepEqual(payload.paymentButtons, [
    { buttonLabel: "الأمر", buttonAction: "pending" },
    { buttonLabel: "البيان", buttonAction: "triggered" },
  ]);
});

test("normalizeCollectionUpdatePayload updates existing matching payment button when legacy action repeats", () => {
  const payload = normalizeCollectionUpdatePayload(
    { action: "الأمر" },
    {
      paymentButtons: [{ buttonLabel: "الأمر", buttonAction: "pending" }],
    }
  );

  assert.deepEqual(payload.paymentButtons, [
    { buttonLabel: "الأمر", buttonAction: "triggered" },
  ]);
});

test("normalizeCollectionUpdatePayload keeps explicit paymentButtons payload unchanged", () => {
  const payload = normalizeCollectionUpdatePayload({
    paymentButtons: [{ buttonLabel: "البيان", buttonAction: "triggered" }],
  });

  assert.deepEqual(payload, {
    paymentButtons: [{ buttonLabel: "البيان", buttonAction: "triggered" }],
  });
});


test("normalizeCollectionUpdatePayload merges explicit paymentButtons updates into existing buttons", () => {
  const payload = normalizeCollectionUpdatePayload(
    {
      paymentButtons: [{ buttonLabel: "البيان", buttonAction: "triggered" }],
    },
    {
      paymentButtons: [{ buttonLabel: "الأمر", buttonAction: "pending" }],
    }
  );

  assert.deepEqual(payload.paymentButtons, [
    { buttonLabel: "الأمر", buttonAction: "pending" },
    { buttonLabel: "البيان", buttonAction: "triggered" },
  ]);
});
