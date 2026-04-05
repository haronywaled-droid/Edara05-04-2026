import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { getProjectPublications } from "../../../api/projectPublicationAPI";
import {
  backendRefCompaniesAPI,
  backendRefContractsAPI,
  backendRefOwnerEntitiesAPI,
  backendRefProjectsAPI,
} from "../../../api/backendRefAPI";
import Button from "../../ui/Button/Button";
import Input from "../../ui/Input/Input";
import Loading from "../../common/Loading/Loading";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "../../ui/Table/Table";
import {
  firstNonEmpty,
  normalizeCandidateCompany,
  normalizeCondition,
} from "./projectsDetailsMappers";

const formatDate = (d) =>
  d ? new Date(d).toISOString().split("T")[0] : "";

const getContractBackRefValue = (contract) => ({
  projectName: firstNonEmpty(
    contract?.contractName,
    contract?.project?.name,
    contract?.name,
  ),
  projectCode: firstNonEmpty(
    contract?.committeeNumber,
    contract?.project?.code,
    contract?.code,
  ),
  projectTypeCode: firstNonEmpty(
    contract?.projectTypeCode,
    contract?.projectType,
    contract?.project?.projectTypeCode,
    contract?.project?.projectType,
  ),
  financialYear: firstNonEmpty(
    contract?.financialYear,
    contract?.fiscalYear,
    contract?.project?.financialYear,
    contract?.project?.fiscalYear,
  ),
  estimatedCost: firstNonEmpty(
    contract?.estimatedCost,
    contract?.project?.estimatedCost?.value,
    contract?.project?.estimatedCost,
  ),
});

// ─────────────────────────────────────────────
//  TAB 1 – المشروع
// ─────────────────────────────────────────────
const ProjectTab = ({ project }) => {
  const backendRefValues = project.backendRefValues || {};

  const editableValue = (value) => value || "";
  const noop = () => {};

  return (
    <div>
      {/* Form */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Input
          label="كود المشروع"
          value={editableValue(backendRefValues.projectCode || project.projectCode)}
          onChange={noop}
        />
        <Input
          label="كود نوع المشروع"
          value={editableValue(backendRefValues.projectTypeCode || project.projectType)}
          onChange={noop}
        />
        <Input
          label="العام المالي"
          value={editableValue(backendRefValues.financialYear || project.financialYear)}
          onChange={noop}
        />

        <div className="md:col-span-3">
          <Input
            label="اسم المشروع"
            value={editableValue(backendRefValues.projectName || project.projectName)}
            onChange={noop}
          />
        </div>

        <Input
          label="تاريخ ورود الكارت"
          type="date"
          value={formatDate(project.issueDate)}
          onChange={noop}
        />
        <Input
          label="تاريخ الاصدار"
          type="date"
          value={formatDate(project.siteExitDate)}
          onChange={noop}
        />
        <Input
          label="اسلوب النشر والتعاقد"
          value={editableValue(project.contractingMethod)}
          onChange={noop}
        />
        <Input
          label="تاريخ البداية الفعلي"
          type="date"
          value={formatDate(project.actualStartDate)}
          onChange={noop}
        />
        <Input
          label="تاريخ النهاية الفعلي"
          type="date"
          value={formatDate(project.actualEndDate)}
          onChange={noop}
        />
        <div className="md:col-span-3 flex flex-col md:flex-row gap-3 items-end">
          <div className="w-full flex-1">
            <Input
              label="الجهة الطالبة"
              value={editableValue(backendRefValues.ownerEntity || project.ownerEntity)}
              onChange={noop}
            />
          </div>
          <Button size="sm">تسجيل جهة جديدة</Button>
        </div>

        <Input
          label="التكلفة التقديرية"
          type="number"
          value={editableValue(backendRefValues.estimatedCost || project.estimatedCost)}
          onChange={noop}
        />
        <Input
          label="نسبة العلاوة"
          type="number"
          value={editableValue(project.costPercentage)}
          onChange={noop}
        />
        <Input
          label="رقم مذكرة الفرع المالي"
          value={editableValue(project.treasuryCode)}
          onChange={noop}
        />
        <Input
          label="الفرع المسؤل"
          value={editableValue(project.responsibleBranch)}
          onChange={noop}
        />

        <div className="md:col-span-2">
          <Input
          label="الشركة"
            value={editableValue(backendRefValues.company || project.company)}
            onChange={noop}
          />
        </div>

        <Input
          label="تاريخ النشر"
          type="date"
          value={formatDate(project.publicationDate)}
          onChange={noop}
        />
        <Input
          label="تاريخ الفتح الفعلي"
          type="date"
          value={formatDate(project.openingDate)}
          onChange={noop}
        />
        <Input
          label="الموظف المسؤل"
          value={editableValue(project.responsibleEmployee)}
          onChange={noop}
        />

        <div className="md:col-span-2">
          <Input
            label="المشروع الرئيسي"
            value={editableValue(backendRefValues.mainProject || project.mainProject)}
            onChange={noop}
          />
        </div>
        <Button variant="secondary" size="sm">
          طباعة تقرير اللجان
        </Button>
      </div>
    </div>
  );
};

// ─────────────────────────────────────────────
//  TAB 2 – شروط المشروع
// ─────────────────────────────────────────────
const ConditionsTab = ({ project }) => {
  const conditions = project.projectConditions || [];

  return (
    <div>
      {/* Section Header */}
      <div className="flex justify-between items-center mb-6">
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" disabled={true}>
            تحميل شروط المذكرة
          </Button>
          <Button disabled={true}>
            تسجيل شروط النشر
          </Button>
        </div>
      </div>

      {/* Project code display */}
      <div className="mb-6">
        <Input
          label="كود المشروع"
          value={project?.projectCode || ""}
          disabled={true}
        />
      </div>

      {/* Conditions table */}
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>ترتيب الشروط</TableHead>
            <TableHead>كود نوع الشرط</TableHead>
            <TableHead>اسم نوع الشرط</TableHead>
            <TableHead>مسلسل/ الكود</TableHead>
            <TableHead>وصف الشرط</TableHead>
            <TableHead>القيمة</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {conditions.length === 0 ? (
            <TableRow>
              <TableCell colSpan={6} className="text-center text-gray-500 py-8">
                لا توجد شروط مضافة
              </TableCell>
            </TableRow>
          ) : (
            conditions.map((cond, index) => {
              const normalizedCondition = normalizeCondition(cond, index);
              return (
              <TableRow key={index}>
                <TableCell>{normalizedCondition.order}</TableCell>
                <TableCell>{normalizedCondition.conditionTypeCode || "-"}</TableCell>
                <TableCell>{normalizedCondition.conditionTypeName || "-"}</TableCell>
                <TableCell>{normalizedCondition.serialCode || "-"}</TableCell>
                <TableCell>{normalizedCondition.conditionDesc || "-"}</TableCell>
                <TableCell>{normalizedCondition.value || "-"}</TableCell>
              </TableRow>
            );
            })
          )}
        </TableBody>
      </Table>
    </div>
  );
};

// ─────────────────────────────────────────────
//  TAB 3 – ترشيح الشركات
// ─────────────────────────────────────────────
const CompaniesTab = ({ project }) => {
  const [companySearch, setCompanySearch] = useState("");
  const [recordSearch, setRecordSearch] = useState("");
  const [selectedCompanyIndex, setSelectedCompanyIndex] = useState(null);

  const companySearchTerm = companySearch.trim() || recordSearch.trim() || undefined;

  const { data: backendRefCompaniesData, isLoading: isLoadingCompanies } = useQuery({
    queryKey: ["projectDetailsPage", "backend-ref", "companies-tab", companySearchTerm],
    queryFn: () =>
      backendRefCompaniesAPI.getAll({
        search: companySearchTerm,
        limit: 200,
      }),
    keepPreviousData: true,
  });

  const companies = backendRefCompaniesData?.data || project.candidateCompanies || [];

  const filteredCompanies = companies.filter((c) => {
    const normalizedCompany = normalizeCandidateCompany(c);
    const companyName = normalizedCompany.companyName;
    const commercialRegister = normalizedCompany.commercialRegister;
    const matchName = companySearch
      ? companyName?.toLowerCase().includes(companySearch.toLowerCase())
      : true;
    const matchRecord = recordSearch
      ? commercialRegister?.toLowerCase().includes(recordSearch.toLowerCase())
      : true;
    return matchName && matchRecord;
  });

  const candidateNames = filteredCompanies.map((c) => normalizeCandidateCompany(c).companyName);

  return (
    <div>
      {/* Section Header */}
      <div className="flex justify-between items-center mb-6">
        <Button
          variant="danger"
          disabled={true}
        >
          حذف المحدد
        </Button>
      </div>

      {/* Search row */}
      <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 mb-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
          <Input
            label="بحث باسم الشركة"
            value={companySearch}
            onChange={(e) => setCompanySearch(e.target.value)}
            placeholder="اسم الشركة"
          />
          <Input
            label="بحث برقم السجل"
            value={recordSearch}
            onChange={(e) => setRecordSearch(e.target.value)}
            placeholder="رقم السجل"
          />
          <div className="flex items-end">
            <Button onClick={() => {}} variant="secondary" className="w-full">
              بحث
            </Button>
          </div>
        </div>
      </div>

      {/* Two-panel layout */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Left panel - candidate company names */}
        <div className="bg-white border border-gray-200 rounded-lg overflow-hidden shadow-sm">
          <div className="px-4 py-3 border-b border-gray-200 bg-gray-50">
            <h4 className="text-sm font-semibold text-gray-700">اسم الشركات المرشحة</h4>
          </div>
          <div className="max-h-72 overflow-y-auto">
            {candidateNames.length === 0 ? (
              <div className="text-center py-8 text-gray-500 text-sm">
                لا توجد شركات
              </div>
            ) : (
              candidateNames.map((name, index) => (
                <div
                  key={index}
                  onClick={() => setSelectedCompanyIndex(index)}
                  className={`px-4 py-2 text-sm border-b border-gray-100 cursor-pointer transition-colors hover:bg-blue-50 ${
                    selectedCompanyIndex === index
                      ? "bg-blue-50 font-semibold text-primary-600 border-r-2 border-r-primary-600"
                      : "text-gray-700"
                  }`}
                >
                  {name || "-"}
                </div>
              ))
            )}
          </div>
        </div>

        {/* Right panel - full table */}
        <div className="md:col-span-2">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>الشركات</TableHead>
                <TableHead>رقم السجل</TableHead>
                <TableHead>رقم الموافقة</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoadingCompanies ? (
                <TableRow>
                  <TableCell colSpan={3} className="text-center text-gray-500 py-8">
                    جاري تحميل الشركات...
                  </TableCell>
                </TableRow>
              ) : filteredCompanies.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={3} className="text-center text-gray-500 py-8">
                    لا توجد شركات مرشحة
                  </TableCell>
                </TableRow>
              ) : (
                filteredCompanies.map((company, index) => {
                  const normalizedCompany = normalizeCandidateCompany(company);
                  return (
                  <TableRow
                    key={index}
                    onClick={() => setSelectedCompanyIndex(index)}
                    className={`cursor-pointer transition-colors ${
                      selectedCompanyIndex === index ? "bg-blue-50" : ""
                    }`}
                  >
                    <TableCell>{normalizedCompany.companyName || "-"}</TableCell>
                    <TableCell>{normalizedCompany.commercialRegister || "-"}</TableCell>
                    <TableCell>{normalizedCompany.securityApprovalNumber || "-"}</TableCell>
                  </TableRow>
                );
                })
              )}
            </TableBody>
          </Table>
        </div>
      </div>
    </div>
  );
};

// ─────────────────────────────────────────────
//  TAB 4 – بنود الاعمال
// ─────────────────────────────────────────────
const WorkItemsTab = ({ project }) => {
  const workItems = project.workItems || [];

  return (
    <div>
      {/* Work items table */}
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>م</TableHead>
            <TableHead>الوصف</TableHead>
            <TableHead>الكود</TableHead>
            <TableHead>الوحدة</TableHead>
            <TableHead>الكمية</TableHead>
            <TableHead>سعر الوحدة</TableHead>
            <TableHead>الإجمالي</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {workItems.length === 0 ? (
            <TableRow>
              <TableCell colSpan={7} className="text-center text-gray-500 py-8">
                لا توجد أصناف مضافة لهذا المشروع
              </TableCell>
            </TableRow>
          ) : (
            workItems.map((item, index) => (
              <TableRow key={index}>
                <TableCell>{item.serial || index + 1}</TableCell>
                <TableCell>{item.desc || "-"}</TableCell>
                <TableCell>{item.code || "-"}</TableCell>
                <TableCell>{item.unit || "-"}</TableCell>
                <TableCell>{item.quantity || "-"}</TableCell>
                <TableCell>{item.value || "-"}</TableCell>
                <TableCell>
                  {item.total
                    ? parseFloat(item.total).toLocaleString("ar-EG")
                    : "-"}
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </div>
  );
};

// ─────────────────────────────────────────────
//  MAIN COMPONENT
// ─────────────────────────────────────────────
const TABS = [
  { id: "project", label: "المشروع" },
  { id: "conditions", label: "شروط المشروع" },
  { id: "companies", label: "ترشيح الشركات" },
  { id: "work_items", label: "بنود الاعمال" },
];

export default function ProjectsDetails() {
  const [activeTab, setActiveTab] = useState("project");

  const [searchInput, setSearchInput] = useState("");

  const [committed, setCommitted] = useState(null);

  const hasAnyFilter = committed !== null && !!committed.search;

  const { data, isLoading, isFetching, error } = useQuery({
    queryKey: ["projectDetailsPage", committed],
    queryFn: () => {
      return getProjectPublications({
        search: committed.search || undefined,
        limit: 50,
      });
    },
    enabled: !!hasAnyFilter,
    keepPreviousData: true,
  });

  const handleSearch = () => {
    const next = {
      search: searchInput.trim(),
    };
    if (next.search) {
      setCommitted(next);
    }
  };

  const handleClear = () => {
    setSearchInput("");
    setCommitted(null);
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter") handleSearch();
  };

  const projects = data?.data?.projectPublications || [];
  const project = projects.length > 0 ? projects[0] : null;

  const backendRefSearchTerm =
    project?.projectCode || project?.projectName || committed?.search || "";

  const { data: backendRefProjectData } = useQuery({
    queryKey: ["projectDetailsPage", "backend-ref", "project", backendRefSearchTerm],
    queryFn: () =>
      backendRefProjectsAPI.getAll({
        search: backendRefSearchTerm,
        limit: 1,
      }),
    enabled: !!backendRefSearchTerm,
  });

  const { data: backendRefOwnerData } = useQuery({
    queryKey: ["projectDetailsPage", "backend-ref", "owner", backendRefSearchTerm],
    queryFn: () =>
      backendRefOwnerEntitiesAPI.getAll({
        search: backendRefSearchTerm,
        limit: 1,
      }),
    enabled: !!backendRefSearchTerm,
  });

  const { data: backendRefCompanyData } = useQuery({
    queryKey: ["projectDetailsPage", "backend-ref", "company", backendRefSearchTerm],
    queryFn: () =>
      backendRefCompaniesAPI.getAll({
        search: backendRefSearchTerm,
        limit: 1,
      }),
    enabled: !!backendRefSearchTerm,
  });

  const { data: backendRefContractData } = useQuery({
    queryKey: ["projectDetailsPage", "backend-ref", "contract", backendRefSearchTerm],
    queryFn: () =>
      backendRefContractsAPI.getAll({
        search: backendRefSearchTerm,
        limit: 1,
      }),
    enabled: !!backendRefSearchTerm,
  });

  const backendRefProject = backendRefProjectData?.data?.[0] || null;
  const backendRefOwner =
    backendRefOwnerData?.results?.[0]?.label || backendRefOwnerData?.data?.[0]?.name || "";
  const backendRefCompany =
    backendRefCompanyData?.data?.[0]?.companyName || backendRefCompanyData?.results?.[0]?.label || "";
  const backendRefContract = backendRefContractData?.data?.[0] || null;
  const contractValues = getContractBackRefValue(backendRefContract);

  const projectWithBackendRefValues = project
    ? {
        ...project,
        backendRefValues: {
          mainProject: firstNonEmpty(
            backendRefProject?.parentProject?.name,
            backendRefProject?.mainProject,
            backendRefProject?.mainProjectCode,
          ),
          ownerEntity: backendRefOwner,
          company: backendRefCompany,
          projectName: contractValues.projectName,
          projectCode: contractValues.projectCode,
          projectTypeCode: contractValues.projectTypeCode,
          financialYear: contractValues.financialYear,
          estimatedCost: contractValues.estimatedCost,
        },
      }
    : null;

  const showLoading = (isLoading || isFetching) && hasAnyFilter;
  const showNotFound =
    !showLoading && hasAnyFilter && !error && projects.length === 0;

  return (
    <div>
      {/* Header row */}
      <div className="bg-white border border-gray-200 rounded-md p-4 mb-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-col gap-2">
            <span className="border border-gray-300 px-3 py-1 rounded text-xs text-gray-700">
              TRDD_UF
            </span>
            <span className="border border-gray-300 px-3 py-1 rounded text-xs text-gray-700">
              20252028
            </span>
          </div>

          <div className="bg-blue-700 text-white font-bold text-base px-10 py-2 rounded-md">
            بيانات المشروع
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4">
            <Button variant="secondary" size="sm">
              قسم العقود
            </Button>
            <Button variant="secondary" size="sm">
              إجراءات التعاقد /قسم العقود
            </Button>
          </div>
        </div>
      </div>

      {/* Project code / financial year strip */}
      <div className="bg-white border border-gray-200 rounded-md p-3 mb-4">
        <div className="flex flex-wrap items-center justify-center gap-6 text-sm">
          <div className="flex items-center gap-2 border border-gray-200 rounded px-3 py-2 min-w-[190px]">
            <span className="text-gray-500">العام المالي:</span>
            <span className="font-semibold">{project?.financialYear || "2026/2025"}</span>
            <span className="text-gray-400">▽</span>
          </div>
          <div className="flex items-center gap-2 border border-gray-200 rounded px-3 py-2 min-w-[190px]">
            <span className="text-gray-500">كود المشروع:</span>
            <span className="font-semibold">{project?.projectCode || "4585551456"}</span>
            <span className="text-gray-400">▽</span>
          </div>
        </div>
      </div>

      {/* Search row */}
      <div className="bg-white border border-gray-200 rounded-md px-3 py-2 mb-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            className="text-gray-500 text-lg leading-none"
            onClick={handleClear}
          >
            ❌
          </button>
          <button
            type="button"
            className="text-gray-500 text-lg leading-none"
            onClick={handleSearch}
          >
            🔍
          </button>
          <input
            className="flex-1 outline-none text-sm text-right placeholder:text-gray-400"
            dir="rtl"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="بحث"
          />
        </div>
      </div>

      {/* Loading */}
      {showLoading && (
        <div className="my-6">
          <Loading />
        </div>
      )}

      {/* Error */}
      {!showLoading && error && (
        <div className="text-center py-8 bg-white shadow rounded-lg">
          <p className="text-red-600">حدث خطأ أثناء تحميل البيانات</p>
          <p className="text-gray-600">
            {error?.response?.data?.message || error.message}
          </p>
        </div>
      )}

      {/* No results */}
      {showNotFound && (
        <div className="text-center py-10 text-gray-500 bg-white shadow rounded-lg">
          لم يتم العثور على مشروع بهذه البيانات
        </div>
      )}

      {/* Project tabs */}
      {!showLoading && project && (
        <div className="bg-white border border-gray-200 rounded-md">

          {/* Tab Navigation */}
          <div className="border-b border-gray-200">
            <div className="flex overflow-x-auto">
              {TABS.map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex-1 px-5 py-3 text-sm whitespace-nowrap transition-colors ${
                    activeTab === tab.id
                      ? "border-b-2 border-blue-700 text-blue-700 font-semibold"
                      : "text-gray-500 hover:bg-gray-50"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Tab content */}
          <div className="p-6">
            {activeTab === "project" && <ProjectTab project={projectWithBackendRefValues} />}
            {activeTab === "conditions" && <ConditionsTab project={project} />}
            {activeTab === "companies" && <CompaniesTab project={project} />}
            {activeTab === "work_items" && <WorkItemsTab project={project} />}
          </div>
        </div>
      )}
    </div>
  );
}
