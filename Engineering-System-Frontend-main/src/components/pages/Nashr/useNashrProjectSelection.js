import { useEffect, useState } from "react";

const DEFAULT_PROJECT_CODE = "";
const STORAGE_KEY = "nashr:selectedProjectCode";

const readStoredCode = () => {
  if (typeof window === "undefined") return DEFAULT_PROJECT_CODE;
  return window.localStorage.getItem(STORAGE_KEY) || DEFAULT_PROJECT_CODE;
};

export default function useNashrProjectSelection() {
  const [projectCode, setProjectCode] = useState(readStoredCode);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (projectCode) {
      window.localStorage.setItem(STORAGE_KEY, projectCode);
      return;
    }

    window.localStorage.removeItem(STORAGE_KEY);
  }, [projectCode]);

  return {
    projectCode,
    setProjectCode,
    defaultProjectCode: DEFAULT_PROJECT_CODE,
  };
}
