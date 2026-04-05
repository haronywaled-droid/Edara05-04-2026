import React, { useMemo, useState } from "react";
import { useNavigate } from "react-router";
import Button from "../../../ui/Button/Button";
import Input from "../../../ui/Input/Input";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "../../../ui/Table/Table";

const projectFields = [
  "رقم المشروع",
  "العام المالي",
  "اسم المشروع",
  "كود نوع المشروع",
  "تاريخ بداية المشروع",
  "تاريخ نهاية المشروع",
  "الاتفاق/العقد",
  "جهة التمويل",
  "الجهة المستفيدة",
  "الفرع المسئول",
  "المشروع الرئيسى",
  "كود الشركة",
];

const contractualFields = [
  "رقم المشروع",
  "رقم المسلسل",
  "وصف المشروع",
  "العام المالي",
  "الموازنة",
  "البند",
  "الصرف",
  "بند الخصم",
  "القيمة التعاقدية",
  "كود الشركة",
  "القيمة التقديرية",
];

const disbursementSummaryFields = ["القيمة التعاقدية", "المتبقي من الرصيد", "سابق صرفة", "اجمالي المنصرف"];
const materialFields = ["العام المالي", "الميزانية", "البت الفرعي", "الصرف", "بند الخصم", "رقم المشروع"];

const disbursementColumns = [
  "رقم الاخطار",
  "تاريخ الصرف",
  "المبلغ المنصرف",
  "الرصيد السابق",
  "الرصيد الحالي",
  "كود الشركة",
  "اسم الشركة",
  "رقم الدفعة",
  "الملاحظات",
];

const materialColumns = ["الكود", "وصف الخامات", "الوحدة", "الكمية", "سعر الوحدة", "الاجمالي"];

function normalizeKey(label) {
  return label.replace(/\s+/g, "_").replace(/[/:]/g, "");
}

function SectionFields({ title, fields, values, onChange }) {
  return (
    <section className="bg-white rounded-lg border border-gray-200 p-4 space-y-3">
      <h2 className="text-lg font-semibold">{title}</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {fields.map((field) => (
          <Input
            key={field}
            label={field}
            value={values[normalizeKey(field)] || ""}
            onChange={(e) => onChange(normalizeKey(field), e.target.value)}
            type={field.includes("تاريخ") ? "date" : "text"}
          />
        ))}
      </div>
    </section>
  );
}

function EditableTable({ title, columns, rows, onCellChange, onAddRow }) {
  return (
    <section className="bg-white rounded-lg border border-gray-200 p-4 space-y-3 overflow-x-auto">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold">{title}</h3>
        <Button onClick={onAddRow} size="sm">إضافة صف</Button>
      </div>
      <Table>
        <TableHeader>
          <TableRow>
            {columns.map((column) => (
              <TableHead key={column}>{column}</TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row, rowIndex) => (
            <TableRow key={row.id}>
              {columns.map((column) => {
                const key = normalizeKey(column);
                return (
                  <TableCell key={`${row.id}-${key}`}>
                    <input
                      className="w-full border border-gray-300 rounded px-2 py-1 text-sm"
                      value={row[key] || ""}
                      onChange={(e) => onCellChange(rowIndex, key, e.target.value)}
                    />
                  </TableCell>
                );
              })}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </section>
  );
}

export default function ContractBudgetStatementFormPage() {
  const navigate = useNavigate();

  const [projectData, setProjectData] = useState({});
  const [contractualData, setContractualData] = useState({});
  const [disbursementSummary, setDisbursementSummary] = useState({});
  const [materialData, setMaterialData] = useState({});

  const [disbursementRows, setDisbursementRows] = useState([{ id: 1 }]);
  const [materialRows, setMaterialRows] = useState([{ id: 1 }]);

  const materialTotal = useMemo(
    () => materialRows.reduce((sum, row) => sum + (Number(row[normalizeKey("الاجمالي")]) || 0), 0),
    [materialRows],
  );

  const updateData = (setter) => (key, value) => setter((prev) => ({ ...prev, [key]: value }));
  const updateRow = (setter) => (rowIndex, key, value) => {
    setter((prev) => prev.map((row, index) => (index === rowIndex ? { ...row, [key]: value } : row)));
  };

  return (
    <div dir="rtl" className="space-y-4 p-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex flex-col gap-2">
          <span className="border border-gray-300 rounded px-3 py-1 text-sm bg-base">TRDD_UF</span>
          <span className="border border-gray-300 rounded px-3 py-1 text-sm bg-base">20252028</span>
        </div>
        <div className="flex-1 flex justify-center">
          <h1 className="text-xl font-bold bg-primary-500 text-white px-8 py-2 rounded">تسجيل بيان التعاقد والموازنة والصرف</h1>
        </div>
        <div className="flex flex-col gap-2">
          <button className="border border-gray-300 rounded px-3 py-1 text-sm bg-base hover:bg-primary-50">قسم العقود</button>
          <button className="border border-gray-300 rounded px-3 py-1 text-sm bg-base hover:bg-primary-50">اجراثات التعاقد /قسم العقود</button>
        </div>
      </div>

      <div className="flex justify-between items-center">
        <Button variant="secondary" onClick={() => navigate("/budget-office/contract-budget-statement")}>الرجوع للقائمة</Button>
        <Button>حفظ البيان</Button>
      </div>

      <SectionFields title="بيانات المشروع" fields={projectFields} values={projectData} onChange={updateData(setProjectData)} />
      <SectionFields title="بيانات تعاقدية" fields={contractualFields} values={contractualData} onChange={updateData(setContractualData)} />
      <SectionFields title="بيانات الصرف" fields={disbursementSummaryFields} values={disbursementSummary} onChange={updateData(setDisbursementSummary)} />

      <EditableTable
        title="جدول بيانات الصرف"
        columns={disbursementColumns}
        rows={disbursementRows}
        onCellChange={updateRow(setDisbursementRows)}
        onAddRow={() => setDisbursementRows((prev) => [...prev, { id: prev.length + 1 }])}
      />

      <SectionFields title="صرف خامات" fields={materialFields} values={materialData} onChange={updateData(setMaterialData)} />

      <EditableTable
        title="جدول صرف الخامات"
        columns={materialColumns}
        rows={materialRows}
        onCellChange={updateRow(setMaterialRows)}
        onAddRow={() => setMaterialRows((prev) => [...prev, { id: prev.length + 1 }])}
      />

      <div className="bg-white rounded-lg border border-gray-200 p-4 flex items-center gap-3">
        <span className="text-sm font-semibold">اجمالي صرف الخامات</span>
        <span className="border border-gray-300 rounded px-4 py-1 text-sm bg-primary-500 text-white">{materialTotal.toLocaleString("ar-EG")}</span>
      </div>
    </div>
  );
}
