import React, { useEffect, useMemo, useState } from "react";
import Button from "../../ui/Button/Button";
import TableFilterCell, { applyFilters } from "../../ui/TableFilter/TableFilterCell";
import { getNashrFullData } from "../../../api/nashr";
import NashrProjectSearchBar from "./NashrProjectSearchBar";
import useNashrProjectLookup from "./useNashrProjectLookup";

const fallbackData = [
  { id: 1, raqmMashro3: "2588888", ismMashro3: "اعمال رفع كفاءة شبكة الكهرباء الرئيسية بالمجمع الطبي بكوبري القبة", taklfaMashro3: "45478744.0000", kodFar3: "12", ismFar3Monafez: "فرع الصيانة", matbo3: "", meba3: "" },
  { id: 2, raqmMashro3: "2588888", ismMashro3: "توريد اسمنت لزوم مباني ميناء ابو قير الجديد بشرق الاسكندرية (ابو قير)", taklfaMashro3: "41545451012.544", kodFar3: "65", ismFar3Monafez: "فرع الامداد", matbo3: "", meba3: "" },
  { id: 3, raqmMashro3: "2588888", ismMashro3: "اعمال التصميمات لرفع كفاءة مستشفى سوهاج العسكري", taklfaMashro3: "487754.000", kodFar3: "877", ismFar3Monafez: "اللواء 150 اشغال", matbo3: "", meba3: "" },
  { id: 4, raqmMashro3: "2588888", ismMashro3: "توريد كابلات نحاس لزوم انشاء مشروع مزارير(3) لعدد(9)فيلا نموذج (A) والعدد (44) شانية نموذج (B) والعدد(10)", taklfaMashro3: "781.122.000", kodFar3: "587", ismFar3Monafez: "اللواء 152 انشاءات", matbo3: "", meba3: "" },
  { id: 5, raqmMashro3: "2588888", ismMashro3: "انشاء الهيكل رقم 9 ببطاقة رقم 2 بمشروع الواجهة البحرية العربية لمدينة العالمين الجديدة", taklfaMashro3: "878784.000", kodFar3: "222", ismFar3Monafez: "اللواء 152 انشاءات", matbo3: "", meba3: "" },
  { id: 6, raqmMashro3: "2588888", ismMashro3: "انشاء الهيكل رقم 9 ببطاقة رقم 2 بمشروع الواجهة البحرية العربية لمدينة العالمين الجديدة", taklfaMashro3: "100.000.000", kodFar3: "7", ismFar3Monafez: "اللواء 152 انشاءات", matbo3: "", meba3: "" },
];

export default function Tahsilat() {
  const {
    projectCode: kodMashro3,
    projectLookupVal,
    setProjectLookupVal,
    filteredProjectOptions,
    selectByLookupValue,
  } = useNashrProjectLookup();
  const [amMali, setAmMali] = useState("2026/2025");
  const [filters, setFilters] = useState({ raqmMashro3: "", ismMashro3: "", taklfaMashro3: "", kodFar3: "", ismFar3Monafez: "", matbo3: "", meba3: "" });
    const [rows, setRows] = useState(fallbackData);

  useEffect(() => {
    getNashrFullData(kodMashro3).then((payload) => {
      if (!payload?.tahsilat?.length) return;
      setRows(payload.tahsilat.map((item, index) => ({
        id: item.id || index + 1,
        raqmMashro3: item.metadata?.raqmMashro3 || item.projectCode || "",
        ismMashro3: item.title || "",
        taklfaMashro3: String(item.amount ?? ""),
        kodFar3: item.metadata?.kodFar3 || "",
        ismFar3Monafez: item.metadata?.ismFar3Monafez || "",
        matbo3: item.metadata?.matbo3 || "",
        meba3: item.metadata?.meba3 || "",
      })));
    }).catch(() => {});
  }, [kodMashro3]);

  const filteredRows = useMemo(() => applyFilters(rows, filters), [rows, filters]);

  return (
    <div className="p-4 space-y-4" dir="rtl">
      {/* Header Info */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex flex-col gap-2">
          <span className="border border-gray-300 rounded px-3 py-1 text-sm bg-base">TRDD_UF</span>
          <span className="border border-gray-300 rounded px-3 py-1 text-sm bg-base">20252028</span>
        </div>
        <div className="flex-1 flex justify-center">
          <h1 className="text-xl font-bold bg-primary-500 text-white px-8 py-2 rounded">التحصيلات</h1>
        </div>
        <div className="flex flex-col gap-2">
          <button className="border border-gray-300 rounded px-3 py-1 text-sm bg-base hover:bg-primary-50">قسم العقود</button>
          <button className="border border-gray-300 rounded px-3 py-1 text-sm bg-base hover:bg-primary-50">اجراثات التعاقد /قسم العقود</button>
        </div>
      </div>

      <NashrProjectSearchBar
        projectLookupVal={projectLookupVal}
        setProjectLookupVal={setProjectLookupVal}
        filteredProjectOptions={filteredProjectOptions}
        fiscalYear={amMali}
        onFiscalYearChange={(e) => setAmMali(e.target.value)}
        onSelectProject={() => selectByLookupValue(projectLookupVal)}
      />

      {/* Table */}
      <div className="overflow-x-auto border border-gray-200 rounded bg-base">
        <table className="w-full text-sm text-right">
          <thead>
            <tr className="border-b border-gray-200 bg-gray-50">
              <th className="p-3 font-semibold text-foreground border-l border-gray-200">رقم المشروع</th>
              <th className="p-3 font-semibold text-foreground border-l border-gray-200">اسم المشروع</th>
              <th className="p-3 font-semibold text-foreground border-l border-gray-200">تكلفة المشروع</th>
              <th className="p-3 font-semibold text-foreground border-l border-gray-200">كود الفرع</th>
              <th className="p-3 font-semibold text-foreground border-l border-gray-200">اسم الفرع المنفذ</th>
              <th className="p-3 font-semibold text-foreground border-l border-gray-200">المطبوع</th>
              <th className="p-3 font-semibold text-foreground">المباع</th>
              <th className="p-3 font-semibold text-foreground border-l border-gray-200"></th>
            </tr>

            <tr className="border-b border-gray-200 bg-base align-top">
              <th className="p-2 border-l border-gray-100"><TableFilterCell value={filters.raqmMashro3} onChange={(v) => setFilters((p) => ({ ...p, raqmMashro3: v }))} placeholder="فلتر" /></th>
              <th className="p-2 border-l border-gray-100"><TableFilterCell value={filters.ismMashro3} onChange={(v) => setFilters((p) => ({ ...p, ismMashro3: v }))} placeholder="فلتر" /></th>
              <th className="p-2 border-l border-gray-100"><TableFilterCell value={filters.taklfaMashro3} onChange={(v) => setFilters((p) => ({ ...p, taklfaMashro3: v }))} placeholder="فلتر" /></th>
              <th className="p-2 border-l border-gray-100"><TableFilterCell value={filters.kodFar3} onChange={(v) => setFilters((p) => ({ ...p, kodFar3: v }))} placeholder="فلتر" /></th>
              <th className="p-2 border-l border-gray-100"><TableFilterCell value={filters.ismFar3Monafez} onChange={(v) => setFilters((p) => ({ ...p, ismFar3Monafez: v }))} placeholder="فلتر" /></th>
              <th className="p-2 border-l border-gray-100"><TableFilterCell value={filters.matbo3} onChange={(v) => setFilters((p) => ({ ...p, matbo3: v }))} placeholder="فلتر" /></th>
              <th className="p-2 border-l border-gray-100"><TableFilterCell value={filters.meba3} onChange={(v) => setFilters((p) => ({ ...p, meba3: v }))} placeholder="فلتر" /></th>
              <th className="p-2"></th>
            </tr>
          </thead>
          <tbody>
            {filteredRows.map((row, idx) => (
              <tr key={row.id} className={`border-b border-gray-100 ${idx % 2 === 0 ? "bg-base" : "bg-gray-50/50"} hover:bg-primary-50 transition-colors`}>
                <td className="p-3 border-l border-gray-100">{row.raqmMashro3}</td>
                <td className="p-3 border-l border-gray-100 max-w-xs">{row.ismMashro3}</td>
                <td className="p-3 border-l border-gray-100">{row.taklfaMashro3}</td>
                <td className="p-3 border-l border-gray-100">{row.kodFar3}</td>
                <td className="p-3 border-l border-gray-100">{row.ismFar3Monafez}</td>
                <td className="p-3 border-l border-gray-100">{row.matbo3}</td>
                <td className="p-3">{row.meba3}</td>
                <td className="p-2 border-l border-gray-100">
                  <div className="flex gap-1">
                    <Button size="sm" variant="primary">البيان</Button>
                    <Button size="sm" variant="danger">الأمر</Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
