export const getProjectAutofillData = (projects = [], projectCode = "") => {
  const selected = projects.find((project) => (project.code || project.projectCode) === projectCode);

  if (!selected) {
    return { selected: null, autofillError: "تعذر تحميل بيانات المشروع المختار. يرجى إعادة الاختيار." };
  }

  const projectNumber = selected.code || selected.projectCode || "";
  const projectName = selected.name || selected.projectName || "";

  if (!projectNumber || !projectName) {
    return {
      selected,
      autofillError: "تعذر الإكمال التلقائي لبيانات المشروع المطلوبة. يرجى إدخال رقم/اسم المشروع يدويًا قبل الحفظ.",
    };
  }

  return { selected, autofillError: "" };
};

export const validateMaintenanceReportForm = (formData) => {
  const errors = {};
  const projectNumber = formData?.projectNumber?.trim?.() || "";
  const projectName = formData?.projectName?.trim?.() || "";
  const stoppedNote = formData?.stoppedNote?.trim?.() || "";

  if (!projectNumber) errors.projectNumber = "رقم المشروع مطلوب.";
  if (!projectName) errors.projectName = "اسم المشروع مطلوب.";

  if (formData?.fromDate && formData?.toDate && formData.toDate < formData.fromDate) {
    errors.toDate = "يجب أن يكون تاريخ إلى أكبر من أو يساوي تاريخ من.";
  }

  if (formData?.isStopped && !stoppedNote) {
    errors.stoppedNote = "سبب الإيقاف مطلوب عند تحديد أن المشروع متوقف.";
  }

  return errors;
};
