import api from "./axiosInstance";

export const getOfficeRecords = async (params = {}) => {
  const { data } = await api.get("/office-records", { params });
  return data;
};

export const getOfficeRecordById = async (id) => {
  const { data } = await api.get(`/office-records/${id}`);
  return data;
};

export const createOfficeRecord = async (payload) => {
  const { data } = await api.post("/office-records", payload);
  return data;
};

export const updateOfficeRecord = async ({ id, payload }) => {
  const { data } = await api.patch(`/office-records/${id}`, payload);
  return data;
};

export const deleteOfficeRecord = async (id) => {
  const { data } = await api.delete(`/office-records/${id}`);
  return data;
};

export const upsertOfficeRecordByPageProject = async (payload) => {
  const { data } = await api.post("/office-records/upsert-by-page-project", payload);
  return data;
};
