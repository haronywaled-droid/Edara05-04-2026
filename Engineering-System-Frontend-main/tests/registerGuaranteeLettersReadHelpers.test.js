import test from "node:test";
import assert from "node:assert/strict";

import {
  buildGuaranteeLettersQueryParams,
  normalizeGuaranteeLetter,
} from "../src/components/pages/GuaranteeLetters/registerReadHelpers.js";

test("buildGuaranteeLettersQueryParams sends both project_id and projectCode", () => {
  assert.deepEqual(buildGuaranteeLettersQueryParams("PRJ-22"), {
    project_id: "PRJ-22",
    projectCode: "PRJ-22",
  });
});

test("buildGuaranteeLettersQueryParams trims and safely defaults", () => {
  assert.deepEqual(buildGuaranteeLettersQueryParams("  "), {
    project_id: "",
    projectCode: "",
  });
});

test("normalizeGuaranteeLetter protects row rendering with partial data", () => {
  const row = normalizeGuaranteeLetter({
    guaranteeItemNumber: 7,
    itemDescription: "",
    isActive: 1,
    projectCode: null,
    projectType: undefined,
  });

  assert.equal(row.itemNumber, "7");
  assert.equal(row.description, "-");
  assert.equal(row.isActive, true);
  assert.equal(row.projectCode, "-");
  assert.equal(row.projectType, "-");
});
