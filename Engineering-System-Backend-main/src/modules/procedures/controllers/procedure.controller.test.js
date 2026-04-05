import test from "node:test";
import assert from "node:assert/strict";
import { normalizeProcedurePayload } from "./procedure.controller.js";
import { AppError } from "../../../utils/AppError.js";

test("normalizeProcedurePayload supports legacy projectId input", () => {
  const payload = normalizeProcedurePayload({
    projectId: "507f1f77bcf86cd799439011",
    procedureType: "company_offers",
  });

  assert.deepEqual(payload, {
    project: "507f1f77bcf86cd799439011",
    procedureType: "company_offers",
  });
});

test("normalizeProcedurePayload throws AppError with actionable message when project is missing", () => {
  assert.throws(() => normalizeProcedurePayload({}), (error) => {
    assert.equal(error instanceof AppError, true);
    assert.equal(error.status, 400);
    assert.match(
      error.message,
      /Project is required\. Please select a project before creating a procedure\./
    );
    return true;
  });
});
