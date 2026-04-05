import api from "./axiosInstance";

const toArray = (payload) => (Array.isArray(payload) ? payload : []);

const normalizeProject = (row) => ({
  id: row._id,
  subtype: "project",
  projectCode: row.projectCode || "",
  title: row.projectName || row.title || "",
  amount: row.projectCost || row.amount || 0,
  metadata: {
    ownerEntity: row.ownerName || row.beneficiary || "",
    status: row.status || "",
    projectType: row.projectType || "",
  },
});

const normalizeCondition = (row) =>
  toArray(row.conditions).map((c, idx) => ({
    id: `${row._id}-c-${idx}`,
    subtype: "condition",
    projectCode: row.projectCode || "",
    title: c.conditionTypeName || "",
    amount: c.value || 0,
    metadata: {
      kod: c.conditionTypeCode || "",
      ismNaw3Shart: c.conditionTypeName || "",
      mosalsal: c.serial || "",
      wasf: c.description || "",
      qima: String(c.value ?? ""),
      tartib: String(c.sortOrder ?? ""),
    },
  }));

const normalizeCompanies = (row) =>
  (toArray(row.offers).length ? row.offers : [{ companyName: row.companyName, companyCode: row.companyCode, paymentMethod: row.paymentMethod }]).map((o, idx) => ({
    id: `${row._id}-co-${idx}`,
    subtype: "nominated-company",
    projectCode: row.projectCode || "",
    title: o.companyName || row.companyName || "",
    metadata: {
      kod: o.companyCode || row.companyCode || "",
      tamAlShra: row.metadata?.purchased ?? false,
      tariqaDaf3: o.paymentMethod || row.paymentMethod || "بدون",
      raqmSijl: row.metadata?.raqmSijl || "",
      raqmMwafaqa: row.securityApprovalNo || row.metadata?.raqmMwafaqa || "",
    },
  }));

const normalizeWorkItems = (row) =>
  toArray(row.workItems).map((w, idx) => ({
    id: `${row._id}-w-${idx}`,
    subtype: "work-item",
    projectCode: row.projectCode || "",
    title: w.description || "",
    amount: w.total || 0,
    metadata: {
      mosalsal: w.serial || "",
      kod: w.code || "",
      wahda: w.unit || "",
      kamiya: String(w.quantity ?? ""),
      qima: String(w.unitPrice ?? ""),
      ijmali: String(w.total ?? ""),
    },
  }));

const normalizeTahsilat = (row) => ({
  id: row._id,
  subtype: "tahsilat",
  projectCode: row.projectCode || "",
  title: row.projectName || row.title || "",
  amount: row.amount || row.projectCost || 0,
  metadata: {
    raqmMashro3: row.projectCode || "",
    kodFar3: row.branchCode || "",
    ismFar3Monafez: row.branchName || "",
    matbo3: String(row.metadata?.printed ?? ""),
    meba3: String(row.metadata?.sold ?? ""),
  },
});

const listNashrOfficeRows = async (projectCode) => {
  const pageKeys = [
    "ByanatAlmashro3",
    "IdafaShorot",
    "Tahsilat",
    "Bay3Krassat",
    "Tiba3aMozakrat",
    "IstkmalByanat",
  ];

  const responses = await Promise.all(
    pageKeys.map((pageKey) =>
      api
        .get("/office-records", {
          params: { officeKey: "nashr", pageKey, projectCode: projectCode || undefined, limit: 200 },
        })
        .then((res) => res.data?.data || [])
        .catch(() => [])
    )
  );

  return responses.flat();
};

export const getNashrRecords = async () => {
  const rows = await listNashrOfficeRows();
  const records = [];
  rows.forEach((row) => {
    records.push(normalizeProject(row));
    records.push(...normalizeCondition(row));
    records.push(...normalizeCompanies(row));
    records.push(...normalizeWorkItems(row));
    records.push(normalizeTahsilat(row));
  });
  return records;
};

export const getNashrFullData = async (projectCode = "") => {
  const rows = await listNashrOfficeRows(projectCode);
  const first = rows[0] || {};

  const project = normalizeProject(first);
  const nominatedCompanies = rows.flatMap(normalizeCompanies);
  const workItems = rows.flatMap(normalizeWorkItems);
  const conditions = rows.flatMap(normalizeCondition);
  const tahsilat = rows.map(normalizeTahsilat);

  return {
    project,
    nominatedCompanies,
    workItems,
    conditions,
    tahsilat,
    bay3KrassatProjects: rows.map((row) => ({
      id: row._id,
      projectCode: row.projectCode,
      title: row.projectName,
      amount: row.projectCost,
      metadata: {
        raqmMashro3: row.projectCode,
        kodFar3: row.branchCode,
        ismFar3Monafez: row.branchName,
      },
    })),
    bay3KrassatCompanies: nominatedCompanies,
    tiba3aMozakrat: rows.map((row) => ({
      id: row._id,
      projectCode: row.projectCode,
      title: row.projectName,
      amount: row.projectCost,
      metadata: {
        raqmMashro3: row.projectCode,
        kodFar3: row.branchCode,
        ismFar3Monafez: row.branchName,
        askariMadani: row.projectType || "",
      },
    })),
  };
};

export const createNashrProjectRecord = async (payload) => {
  const { data } = await api.post("/office-records", {
    officeKey: "nashr",
    pageKey: payload.pageKey || "ByanatAlmashro3",
    pageSubtype: payload.subtype,
    projectCode: payload.projectCode,
    projectName: payload.title,
    amount: payload.amount,
    metadata: payload.metadata || {},
  });
  return data?.data;
};

export const updateNashrProjectRecord = async (id, payload) => {
  const { data } = await api.patch(`/office-records/${id}`, {
    officeKey: "nashr",
    pageKey: payload.pageKey || "ByanatAlmashro3",
    projectCode: payload.projectCode,
    projectName: payload.title,
    amount: payload.amount,
    metadata: payload.metadata || {},
    status: payload.status,
  });
  return data?.data;
};

export const softDeleteNashrNominatedCompany = async (id) => {
  const { data } = await api.delete(`/office-records/${id}`);
  return data;
};

export const softDeleteNashrWorkItem = async (id) => {
  const { data } = await api.delete(`/office-records/${id}`);
  return data;
};

export const updateNashrWorkItem = async (id, payload) => {
  const { data } = await api.patch(`/office-records/${id}`, {
    officeKey: "nashr",
    pageKey: payload.pageKey || "ByanatAlmashro3",
    projectCode: payload.projectCode,
    projectName: payload.title,
    amount: payload.amount,
    metadata: payload.metadata || {},
  });
  return data?.data;
};
