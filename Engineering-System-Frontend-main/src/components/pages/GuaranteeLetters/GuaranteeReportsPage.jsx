import React, { useState } from "react";
import Button from "../../ui/Button/Button";
import Card from "../../ui/Card/Card";
import Input from "../../ui/Input/Input";
import { reportButtons } from "./mockData";

// TODO(backend): Use guaranteeReportsService adapter for lookup + report calls once endpoints are available.
// TODO(backend): Map page state to GenerateGuaranteeReportRequest before wiring print actions.

export default function GuaranteeReportsPage() {
  const [projectCode, setProjectCode] = useState("");
  const [projectName, setProjectName] = useState("");
  const [companyCode, setCompanyCode] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [employeeCode, setEmployeeCode] = useState("");
  const [employeeName, setEmployeeName] = useState("");
  const [projectNameFilter, setProjectNameFilter] = useState("");
  const [companyNameFilter, setCompanyNameFilter] = useState("");
  const [reportTitle, setReportTitle] = useState("تقرير متابعة المستخلصات");
  const [useDate, setUseDate] = useState(true);
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  return (
    <div className="space-y-4" dir="rtl">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex flex-col gap-2">
          <span className="border border-gray-300 rounded px-3 py-1 text-sm bg-base">TRDD_UF</span>
          <span className="border border-gray-300 rounded px-3 py-1 text-sm bg-base">20252028</span>
        </div>
        <div className="flex-1 flex justify-center">
          <h1 className="text-xl font-bold bg-primary-500 text-white px-8 py-2 rounded">التقارير</h1>
        </div>
        <div className="flex flex-col gap-2">
          <button className="border border-gray-300 rounded px-3 py-1 text-sm bg-base hover:bg-primary-50">قسم العقود</button>
          <button className="border border-gray-300 rounded px-3 py-1 text-sm bg-base hover:bg-primary-50">اجراثات التعاقد /قسم العقود</button>
        </div>
      </div>

      <Card className="p-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <Input label="كود المشروع الرئيسى" type="number" value={projectCode} onChange={(e) => setProjectCode(e.target.value)} />
          <Input label="اسم المشروع" value={projectName} onChange={(e) => setProjectName(e.target.value)} readOnly />
          <Input label="كود الشركة" type="number" value={companyCode} onChange={(e) => setCompanyCode(e.target.value)} />
          <Input label="اسم الشركة" value={companyName} onChange={(e) => setCompanyName(e.target.value)} readOnly />
          <Input label="الموظف" type="number" value={employeeCode} onChange={(e) => setEmployeeCode(e.target.value)} />
          <Input label="التاريخ من" type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} disabled={!useDate} />
          <Input label="إلى التاريخ" type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} disabled={!useDate} />
        </div>
      </Card>

      <Card className="p-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {reportButtons.map((title) => (
            <Button key={title} className={title === "طباعة التقرير ككل متأخر" ? "border-2 border-primary-700" : ""}>{title}</Button>
          ))}
        </div>
      </Card>
    </div>
  );
}
