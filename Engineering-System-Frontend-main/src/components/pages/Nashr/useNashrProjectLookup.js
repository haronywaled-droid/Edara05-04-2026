import { useEffect, useMemo, useState } from "react";
import { getNashrRecords } from "../../../api/nashr";
import useNashrProjectSelection from "./useNashrProjectSelection";

export default function useNashrProjectLookup() {
  const { projectCode, setProjectCode } = useNashrProjectSelection();
  const [projectLookupVal, setProjectLookupVal] = useState("");
  const [projectOptions, setProjectOptions] = useState([]);

  const filteredProjectOptions = useMemo(() => {
    const query = projectLookupVal.trim().toLowerCase();
    if (!query) return projectOptions;

    return projectOptions.filter((project) => (
      String(project.projectCode || "").toLowerCase().includes(query)
      || String(project.title || "").toLowerCase().includes(query)
    ));
  }, [projectOptions, projectLookupVal]);

  const applySelectedProject = (selectedCode) => {
    if (!selectedCode) return null;
    const selected = projectOptions.find((project) => project.projectCode === selectedCode);
    if (!selected) return null;

    setProjectCode(selected.projectCode);
    setProjectLookupVal(`${selected.projectCode} - ${selected.title}`);
    return selected;
  };

  const selectByLookupValue = (lookupValue = projectLookupVal) => {
    const normalizedLookup = String(lookupValue || "").trim();
    if (!normalizedLookup) {
      setProjectCode("");
      setProjectLookupVal("");
      return null;
    }

    const matched = filteredProjectOptions.find((project) => (
      `${project.projectCode} - ${project.title}` === normalizedLookup
      || project.projectCode === normalizedLookup
      || project.title === normalizedLookup
    ));

    return matched ? applySelectedProject(matched.projectCode) : null;
  };

  useEffect(() => {
    getNashrRecords({ page: 1, pageSize: 500 }).then((records) => {
      const projects = records.filter((item) => item.subtype === "project");
      const normalized = projects.map((item, index) => ({
        id: item.id || item._id || index + 1,
        projectCode: item.projectCode || "",
        title: item.title || "",
        metadata: item.metadata || {},
      }));

      setProjectOptions(normalized);
      const currentProject = normalized.find((project) => project.projectCode === projectCode);
      if (currentProject) {
        setProjectLookupVal(`${currentProject.projectCode} - ${currentProject.title}`);
      }
    }).catch(() => {});
  }, [projectCode]);

  return {
    projectCode,
    projectLookupVal,
    setProjectLookupVal,
    projectOptions,
    filteredProjectOptions,
    applySelectedProject,
    selectByLookupValue,
  };
}
