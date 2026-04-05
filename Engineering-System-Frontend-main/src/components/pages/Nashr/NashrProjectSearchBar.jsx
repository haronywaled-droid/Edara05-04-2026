import React from "react";
import Input from "../../ui/Input/Input";

export default function NashrProjectSearchBar({
  projectLookupVal,
  setProjectLookupVal,
  filteredProjectOptions,
  onSelectProject,
  fiscalYear,
  onFiscalYearChange,
}) {
  return (
    <div className="flex flex-wrap items-end gap-3 border border-gray-200 rounded p-3 bg-base">
      <div className="w-full md:w-auto md:min-w-[320px]">
        <Input
          label="بحث المشروع (الاسم / الكود)"
          value={projectLookupVal}
          onChange={(e) => setProjectLookupVal(e.target.value)}
          list="project-search-options"
          onBlur={onSelectProject}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              onSelectProject();
            }
          }}
        />
        <datalist id="project-search-options">
          {filteredProjectOptions.map((project) => (
            <option key={`${project.id}-code-title`} value={`${project.projectCode} - ${project.title}`} />
          ))}
          {filteredProjectOptions.map((project) => (
            <option key={`${project.id}-code`} value={project.projectCode} />
          ))}
          {filteredProjectOptions.map((project) => (
            <option key={`${project.id}-title`} value={project.title} />
          ))}
        </datalist>
      </div>
      <div className="w-full md:w-[160px]">
        <Input
          label="العام المالي"
          type="select"
          showLabel={false}
          value={fiscalYear}
          onChange={onFiscalYearChange}
          options={[{ value: fiscalYear, label: fiscalYear }]}
        />
      </div>
    </div>
  );
}
