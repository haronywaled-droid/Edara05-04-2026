export const normalizeCreateProcedurePayload = (formData = {}) => {
  const { project, projectId, ...rest } = formData;
  const resolvedProject = project || projectId;

  if (!resolvedProject) {
    throw new Error("Project is required. Please select a project before creating a procedure.");
  }

  return {
    ...rest,
    project: resolvedProject,
  };
};
