import test from "node:test";
import assert from "node:assert/strict";
import {
  getProjectAutofillData,
  validateMaintenanceReportForm,
} from "./createMaintenanceReportValidation.js";

test("getProjectAutofillData returns explicit error when autofill misses required project fields", () => {
  const { autofillError } = getProjectAutofillData(
    [{ code: "P-100", name: "" }],
    "P-100",
  );

  assert.match(autofillError, /تعذر الإكمال التلقائي/);
});

test("validateMaintenanceReportForm blocks submit when projectName/projectNumber are missing", () => {
  const errors = validateMaintenanceReportForm({
    projectNumber: " ",
    projectName: "",
    fromDate: "2026-01-01",
    toDate: "2026-01-02",
    isStopped: false,
    stoppedNote: "",
  });

  assert.equal(errors.projectNumber, "رقم المشروع مطلوب.");
  assert.equal(errors.projectName, "اسم المشروع مطلوب.");
});

test("validateMaintenanceReportForm preserves toDate/fromDate and stoppedNote constraints", () => {
  const errors = validateMaintenanceReportForm({
    projectNumber: "P-200",
    projectName: "Project X",
    fromDate: "2026-02-10",
    toDate: "2026-02-01",
    isStopped: true,
    stoppedNote: " ",
  });

  assert.equal(errors.toDate, "يجب أن يكون تاريخ إلى أكبر من أو يساوي تاريخ من.");
  assert.equal(errors.stoppedNote, "سبب الإيقاف مطلوب عند تحديد أن المشروع متوقف.");
});
