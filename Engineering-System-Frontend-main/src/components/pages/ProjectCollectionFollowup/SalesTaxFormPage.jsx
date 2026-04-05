import React, { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useParams } from "react-router-dom";
import Button from "../../ui/Button/Button";
import Card from "../../ui/Card/Card";
import Input from "../../ui/Input/Input";
import { salesTaxPrimaryActions, salesTaxSecondaryActions } from "./mockData";
import { getProjects } from "../../../api/projectAPI";
import Loading from "../../common/Loading/Loading";

const formFields = [
  { key: "supplyOrderValue", label: "قيمة امر التوريد" },
  { key: "taxRate", label: "نسبة الضريبة" },
  { key: "taxValue", label: "قيمة الضريبة" },
  { key: "orderContractNumber", label: "رقم الامر/العقد" },
  { key: "orderContractDate", label: "تاريخ الامر/العقد" },
  { key: "roundingValue", label: "قيمة التقريب" },
  { key: "partValue", label: "قيمة جزء" },
  { key: "contractDate", label: "تاريخ التعاقد" },
  { key: "advancePaymentRate", label: "نسبة الدفعة المقدمة" },
  { key: "advancePaymentValue", label: "قيمة الدفعة المقدمة" },
  { key: "proofCalculatedValue", label: "القيمة المحسوبة الاثبات" },
  { key: "proofRatio", label: "النسبة" },
  { key: "proofPercentValue", label: "القيمة %" },
  { key: "proofNumbers", label: "الارقام" },
  { key: "industryCalculatedValue", label: "القيمة المحسوبة الصناعة" },
  { key: "industryRatio", label: "النسبة" },
  { key: "industryPercentValue", label: "القيمة %" },
  { key: "industryNumbers", label: "الارقام" },
  { key: "company", label: "الشركة" },
  { key: "companyAddress", label: "عنوان الشركة" },
  { key: "responsibleManagerName", label: "اسم المدير المسؤل" },
  { key: "advanceStatement", label: "بيان السلفة" },
  { key: "taxValueSecond", label: "قيمة الضريبة" },
  { key: "salesTaxRegistrationNumber", label: "رقم التسجيل بضريبة المبيعات" },
  { key: "relatedTaxAuthority", label: "المأمورية التابعة لها" },
  { key: "taxFileNumber", label: "رقم الملف الضريبي" },
  { key: "generalTaxCardNumber", label: "رقم البطاقة الضريبية عامة" },
  { key: "taxFileNumberSecond", label: "رقم الملف الضريبي" },
  { key: "commercialRegisterNumber", label: "رقم السجل التجاري" },
];

export default function SalesTaxFormPage() {
  const { projectId } = useParams();

  const [projectCodeInput, setProjectCodeInput] = useState(projectId || "");
  const [committed, setCommitted] = useState(projectId ? { projectCode: projectId } : null);

  const emptyForm = useMemo(
    () =>
      formFields.reduce((acc, field) => {
        acc[field.key] = "";
        return acc;
      }, {}),
    []
  );

  const [formData, setFormData] = useState(emptyForm);
  const [projectSummary, setProjectSummary] = useState({
    projectCode: "",
    projectName: "",
    projectCost: "",
    branchCode: "",
    executingBranchName: "",
  });

  const { data, isLoading, error } = useQuery({
    queryKey: ["sales-tax-project", committed],
    queryFn: getProjects,
    enabled: !!committed?.projectCode,
    keepPreviousData: true,
  });

  useEffect(() => {
    if (!committed?.projectCode) {
      setFormData(emptyForm);
      setProjectSummary({
        projectCode: "",
        projectName: "",
        projectCost: "",
        branchCode: "",
        executingBranchName: "",
      });
      return;
    }

    const project = (data?.data || []).find(
      (item) => item.projectCode === committed.projectCode
    );

    if (!project) return;

    setProjectSummary({
      projectCode: project.projectCode || "",
      projectName: project.projectName || "",
      projectCost: project.estimatedCost || "",
      branchCode: project.responsibleBranch || "",
      executingBranchName: project.responsibleBranch || "",
    });

    setFormData((prev) => ({
      ...prev,
      company: project.company || prev.company || "",
    }));
  }, [committed, data, emptyForm]);

  const handleFieldChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleSearch = () => {
    if (projectCodeInput.trim()) {
      setCommitted({ projectCode: projectCodeInput.trim() });
    }
  };

  const handleClear = () => {
    setProjectCodeInput("");
    setCommitted(null);
    setFormData(emptyForm);
    setProjectSummary({
      projectCode: "",
      projectName: "",
      projectCost: "",
      branchCode: "",
      executingBranchName: "",
    });
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter") handleSearch();
  };

  return (
    <div dir="rtl" className="space-y-4">
      <Card className="p-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex flex-col gap-2">
            <span className="border border-gray-300 rounded px-3 py-1 text-sm bg-base">TRDD_UF</span>
            <span className="border border-gray-300 rounded px-3 py-1 text-sm bg-base">20252028</span>
          </div>
          <div className="flex-1 flex justify-center">
            <h1 className="text-xl font-bold bg-primary-500 text-white px-8 py-2 rounded">نموذج ضريبة المبيعات توريدات</h1>
          </div>
          <div className="flex flex-col gap-2">
            <button className="border border-gray-300 rounded px-3 py-1 text-sm bg-base hover:bg-primary-50">قسم العقود</button>
            <button className="border border-gray-300 rounded px-3 py-1 text-sm bg-base hover:bg-primary-50">اجراثات التعاقد /قسم العقود</button>
          </div>
        </div>
      </Card>

      <Card className="p-4">
        <div className="flex gap-3 flex-wrap items-end">
          <Input
            label="كود المشروع"
            value={projectCodeInput}
            onChange={(e) => setProjectCodeInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="أدخل كود المشروع"
          />
          <div className="flex gap-2">
            <Button onClick={handleSearch}>بحث</Button>
            <Button variant="secondary" onClick={handleClear}>مسح</Button>
          </div>
        </div>
      </Card>

      {!committed && (
        <div className="text-center py-10 text-gray-500 bg-white shadow rounded-lg">
          أدخل كود المشروع للبحث
        </div>
      )}

      {committed && (isLoading ? <Loading /> : error ? (
        <div className="text-center py-8">
          <p className="text-red-600">حدث خطأ أثناء تحميل البيانات</p>
          <p className="text-gray-600">{error.response?.data?.message || error.message}</p>
        </div>
      ) : (
        <>
          <Card className="p-4 overflow-x-auto">
            <table className="w-full border border-gray-300 text-sm">
              <thead>
                <tr className="bg-gray-100">
                  <th className="border border-gray-300 px-3 py-2">رقم المشروع</th>
                  <th className="border border-gray-300 px-3 py-2">اسم المشروع</th>
                  <th className="border border-gray-300 px-3 py-2">تكلفة المشروع</th>
                  <th className="border border-gray-300 px-3 py-2">كود الفرع</th>
                  <th className="border border-gray-300 px-3 py-2">اسم الفرع المنفذ</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="border border-gray-300 px-3 py-2">{projectSummary.projectCode || "-"}</td>
                  <td className="border border-gray-300 px-3 py-2">{projectSummary.projectName || "-"}</td>
                  <td className="border border-gray-300 px-3 py-2">{projectSummary.projectCost || "-"}</td>
                  <td className="border border-gray-300 px-3 py-2">{projectSummary.branchCode || "-"}</td>
                  <td className="border border-gray-300 px-3 py-2">{projectSummary.executingBranchName || "-"}</td>
                </tr>
              </tbody>
            </table>
          </Card>

          <Card className="p-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-sm">
              {formFields.map((field) => (
                <div key={field.key}>
                  <label className="font-semibold">{field.label}</label>
                  <input
                    className="border rounded px-3 py-2 w-full"
                    value={formData[field.key]}
                    onChange={(e) => handleFieldChange(field.key, e.target.value)}
                  />
                </div>
              ))}
            </div>
          </Card>

          <Card className="p-4">
            <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
              {salesTaxPrimaryActions.map((title) => (
                <Button key={title} size="sm">{title}</Button>
              ))}
            </div>
            <div className="grid grid-cols-2 md:grid-cols-5 gap-2 mt-2">
              {salesTaxSecondaryActions.map((title) => (
                <Button key={title} size="sm" variant="secondary">{title}</Button>
              ))}
            </div>
          </Card>
        </>
      ))}
    </div>
  );
}
