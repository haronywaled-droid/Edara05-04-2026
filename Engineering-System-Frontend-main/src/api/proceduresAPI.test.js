import test from "node:test";
import assert from "node:assert/strict";
import { normalizeCreateProcedurePayload } from "./proceduresPayload.js";

test("normalizeCreateProcedurePayload maps projectId into project", () => {
  const payload = normalizeCreateProcedurePayload({
    projectId: "507f1f77bcf86cd799439011",
    procedureType: "company_offers",
  });

  assert.deepEqual(payload, {
    project: "507f1f77bcf86cd799439011",
    procedureType: "company_offers",
  });
});

test("normalizeCreateProcedurePayload throws actionable error when project is missing", () => {
  assert.throws(
    () => normalizeCreateProcedurePayload({ procedureType: "company_offers" }),
    /Project is required\. Please select a project before creating a procedure\./
  );
});
