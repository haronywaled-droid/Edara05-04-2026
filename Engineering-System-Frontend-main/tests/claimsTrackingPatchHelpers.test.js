import test from "node:test";
import assert from "node:assert/strict";

import {
  buildClaimInlinePatchPayload,
  parseInlinePatchDate,
} from "../src/components/pages/GuaranteeLetters/claimsTrackingPatchHelpers.js";

const baseRow = {
  _id: "id-1",
  extractId: "extract-1",
  extractNumber: "CL-10",
  projectCode: "20252028",
  archiveReceiptDate: "2026-01-05",
  exitDate: "2026-01-10",
  completionNotes: "done",
};

test("parseInlinePatchDate accepts valid ISO date and empty value", () => {
  assert.deepEqual(parseInlinePatchDate("2026-02-18"), { valid: true, value: "2026-02-18" });
  assert.deepEqual(parseInlinePatchDate(""), { valid: true, value: null });
});

test("parseInlinePatchDate rejects invalid date strings", () => {
  assert.deepEqual(parseInlinePatchDate("2026-02-31"), { valid: false, value: null });
  assert.deepEqual(parseInlinePatchDate("abc"), { valid: false, value: null });
});

test("buildClaimInlinePatchPayload builds payload for valid inline date edit", () => {
  const payload = buildClaimInlinePatchPayload(baseRow, "archiveReceiptDate", "2026-03-01");

  assert.equal(payload.archiveReceiptDate, "2026-03-01");
  assert.equal(payload.exitDate, "2026-01-10");
});

test("buildClaimInlinePatchPayload blocks invalid inline date edit", () => {
  const payload = buildClaimInlinePatchPayload(baseRow, "exitDate", "not-a-date");

  assert.equal(payload, null);
});
