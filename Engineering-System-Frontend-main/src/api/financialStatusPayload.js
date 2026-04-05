export const normalizeFinancialStatusPayload = (payload = {}) => {
  const normalizedPayload = { ...payload };

  const cardArrivalDate = normalizedPayload.cardArrivalDate ?? normalizedPayload.cardReceivedDate;
  if (cardArrivalDate !== undefined) {
    normalizedPayload.cardArrivalDate = cardArrivalDate;
  }

  const letterCode = normalizedPayload.letterCode ?? normalizedPayload.letter;
  if (letterCode !== undefined) {
    normalizedPayload.letterCode = letterCode;
  }

  const responsibleEmployee = normalizedPayload.responsibleEmployee ?? normalizedPayload.employeeName;
  if (responsibleEmployee !== undefined) {
    normalizedPayload.responsibleEmployee = responsibleEmployee;
  }

  const responsibleEmployeeNumber =
    normalizedPayload.responsibleEmployeeNumber ?? normalizedPayload.employeeNumber;
  if (responsibleEmployeeNumber !== undefined) {
    normalizedPayload.responsibleEmployeeNumber = responsibleEmployeeNumber;
  }

  delete normalizedPayload.cardReceivedDate;
  delete normalizedPayload.letter;
  delete normalizedPayload.employeeName;
  delete normalizedPayload.employeeNumber;

  return normalizedPayload;
};
