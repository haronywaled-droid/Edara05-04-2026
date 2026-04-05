const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const isValidIsoDate = (value) => {
  if (!ISO_DATE_PATTERN.test(value)) return false;

  const [year, month, day] = value.split("-").map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));

  return (
    parsed.getUTCFullYear() === year
    && parsed.getUTCMonth() === month - 1
    && parsed.getUTCDate() === day
  );
};

export const parseInlinePatchDate = (value) => {
  const normalized = typeof value === "string" ? value.trim() : "";

  if (!normalized) return { valid: true, value: null };
  if (!isValidIsoDate(normalized)) return { valid: false, value: null };

  return { valid: true, value: normalized };
};

export const buildClaimInlinePatchPayload = (row, field, value) => {
  const nextArchiveReceiptDate = parseInlinePatchDate(
    field === "archiveReceiptDate" ? value : row.archiveReceiptDate,
  );
  const nextExitDate = parseInlinePatchDate(field === "exitDate" ? value : row.exitDate);

  if (!nextArchiveReceiptDate.valid || !nextExitDate.valid) return null;

  return {
    _id: row._id,
    extractId: row.extractId,
    claimNumber: row.extractNumber,
    projectCode: row.projectCode,
    archiveReceiptDate: nextArchiveReceiptDate.value,
    exitDate: nextExitDate.value,
    completionNotes: field === "completionNotes" ? value : row.completionNotes,
  };
};
