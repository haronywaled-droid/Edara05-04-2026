import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import Button from "../../ui/Button/Button";
import Card from "../../ui/Card/Card";
import Input from "../../ui/Input/Input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../../ui/Table/Table";
import { fiscalYears, settlementsRows } from "./mockData";
import { getProjects } from "../../../api/projectAPI";
import Loading from "../../common/Loading/Loading";

export default function SettlementsFollowupPage() {
  const [projectCodeInput, setProjectCodeInput] = useState("");
  const [fiscalYear, setFiscalYear] = useState(fiscalYears[0].value);
  const [committed, setCommitted] = useState(null);

  const handleSearch = () => {
    if (projectCodeInput.trim()) {
      setCommitted({ projectCode: projectCodeInput.trim(), fiscalYear });
    }
  };

  const handleClear = () => {
    setProjectCodeInput("");
    setCommitted(null);
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter") handleSearch();
  };

  const { data, isLoading, error } = useQuery({
    queryKey: ["settlements-project", committed],
    queryFn: getProjects,
    enabled: !!committed?.projectCode,
    keepPreviousData: true,
  });

  const projectDetails = (data?.data || []).find(
    (project) => project.projectCode === committed?.projectCode
  ) || {};

  const rows = committed ? settlementsRows : [];

  return (
    <div dir="rtl" className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex flex-col gap-2">
          <span className="border border-gray-300 rounded px-3 py-1 text-sm bg-base">TRDD_UF</span>
          <span className="border border-gray-300 rounded px-3 py-1 text-sm bg-base">20252028</span>
        </div>
        <div className="flex-1 flex justify-center">
          <h1 className="text-xl font-bold bg-primary-500 text-white px-8 py-2 rounded">متابعة التسويات</h1>
        </div>
        <div className="flex flex-col gap-2">
          <button className="border border-gray-300 rounded px-3 py-1 text-sm bg-base hover:bg-primary-50">قسم العقود</button>
          <button className="border border-gray-300 rounded px-3 py-1 text-sm bg-base hover:bg-primary-50">اجراثات التعاقد /قسم العقود</button>
        </div>
      </div>

      <Card className="p-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
          <Input
            label="كود المشروع"
            value={projectCodeInput}
            onChange={(e) => setProjectCodeInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="أدخل كود المشروع"
          />
          <div>
            <label className="text-sm font-semibold">العام المالي</label>
            <select className="border rounded px-3 py-2 w-full" value={fiscalYear} onChange={(e) => setFiscalYear(e.target.value)}>
              {fiscalYears.map((fy) => (
                <option key={fy.value} value={fy.value}>{fy.label}</option>
              ))}
            </select>
          </div>
          <div className="flex gap-2">
            <Button onClick={handleSearch} className="flex-1">بحث</Button>
            <Button variant="secondary" onClick={handleClear} className="flex-1">مسح</Button>
          </div>
        </div>
      </Card>

      {!committed && (
        <div className="text-center py-10 text-gray-500 bg-white shadow rounded-lg">
          أدخل كود المشروع للبحث
        </div>
      )}

      {committed && (
        isLoading ? <Loading /> : error ? (
          <div className="text-center py-8">
            <p className="text-red-600">حدث خطأ أثناء تحميل البيانات</p>
            <p className="text-gray-600">{error.response?.data?.message || error.message}</p>
          </div>
        ) : (
        <Card className="p-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-sm">
            <p><span className="font-bold">كود المشروع:</span> {projectDetails.projectCode || committed.projectCode}</p>
            <p><span className="font-bold">رقم امر التوريد:</span> {projectDetails.mainProject || "-"}</p>
            <p><span className="font-bold">تاريخ امر التوريد:</span> {projectDetails.openingDate || "-"}</p>
            <p><span className="font-bold">قيمة الامر:</span> {projectDetails.estimatedCost || "-"}</p>
            <p><span className="font-bold">نسبة الخصم%:</span> {projectDetails.discountPercent || "-"}</p>
            <p><span className="font-bold">قيمة الخصم:</span> {projectDetails.discountValue || "-"}</p>
            <p><span className="font-bold">القيمة الفعلية للامر:</span> {projectDetails.actualOrderValue || "-"}</p>
            <p><span className="font-bold">الشركة:</span> {projectDetails.company || "-"}</p>
            <p><span className="font-bold">اسم الشركة:</span> {projectDetails.company || "-"}</p>
          </div>
          <p className="mt-3 text-sm"><span className="font-bold">الوصف:</span> {projectDetails.projectName || "-"}</p>
        </Card>
        )
      )}

      {committed && (
        <Card className="p-2">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>م</TableHead>
                <TableHead>تاريخ الورود من المشتريات</TableHead>
                <TableHead>تاريخ ورود التسوية</TableHead>
                <TableHead>تاريخ بداية الاجراء</TableHead>
                <TableHead>كود المراجع</TableHead>
                <TableHead>اسم المراجع</TableHead>
                <TableHead>تاريخ الارسال للهيئة</TableHead>
                <TableHead>قيمة التسوية</TableHead>
                <TableHead>ملاحظات</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.length > 0 ? (
                rows.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell>{row.id}</TableCell>
                    <TableCell>{row.arrivalFromProcurementDate}</TableCell>
                    <TableCell>{row.settlementReceiptDate}</TableCell>
                    <TableCell>{row.procedureStartDate}</TableCell>
                    <TableCell>{row.reviewerCode}</TableCell>
                    <TableCell>{row.reviewerName}</TableCell>
                    <TableCell>{row.sentToAuthorityDate || "-"}</TableCell>
                    <TableCell>{row.settlementValue || "-"}</TableCell>
                    <TableCell className="whitespace-normal text-right">{row.notes}</TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={9} className="text-center text-gray-500 py-8">لا توجد بيانات</TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
          <div className="mt-3">
            <Button variant="outline" size="sm">تأكيد ورود الامر</Button>
          </div>
        </Card>
      )}
    </div>
  );
}
