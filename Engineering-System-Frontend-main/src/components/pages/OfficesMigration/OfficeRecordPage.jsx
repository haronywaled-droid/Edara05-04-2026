import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import PageTitle from "../../ui/PageTitle/PageTitle";
import Input from "../../ui/Input/Input";
import Button from "../../ui/Button/Button";
import SearchInput from "../../ui/SearchInput/SearchInput";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../../ui/Table/Table";
import { createOfficeRecord, deleteOfficeRecord, getOfficeRecords, updateOfficeRecord } from "../../../api/officeRecordsAPI";
import { OFFICE_PAGE_CONFIG } from "./pageConfigs";

const getValue = (obj, path) => path.split('.').reduce((acc, key) => {
  if (acc == null) return "-";
  if (/^\d+$/.test(key)) return acc[Number(key)] ?? "-";
  return acc[key] ?? "-";
}, obj);

export default function OfficeRecordPage({ pageKey }) {
  const config = OFFICE_PAGE_CONFIG[pageKey];
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [selectedProject, setSelectedProject] = useState(null);
  const [activeTab, setActiveTab] = useState(config.tabs?.[0] || "");
  const [form, setForm] = useState(Object.fromEntries((config.formFields || []).map((f) => [f, ""])));
  const projectCode = selectedProject?.value?.trim() || "";

  const { data, isLoading, isError } = useQuery({
    queryKey: ["office-records", config.officeKey, pageKey, search, projectCode],
    queryFn: () => getOfficeRecords({
      officeKey: config.officeKey,
      pageKey,
      search,
      q: projectCode || undefined,
      page: 1,
      limit: 200,
    }),
  });

  const createMut = useMutation({
    mutationFn: () => createOfficeRecord({ officeKey: config.officeKey, pageKey, ...form }),
    onSuccess: () => {
      setForm(Object.fromEntries((config.formFields || []).map((f) => [f, ""])));
      qc.invalidateQueries({ queryKey: ["office-records", config.officeKey, pageKey] });
    },
  });

  const updateMut = useMutation({
    mutationFn: (record) => updateOfficeRecord({ id: record._id, payload: { ...record, status: record.status === "active" ? "closed" : "active" } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["office-records", config.officeKey, pageKey] }),
  });

  const deleteMut = useMutation({
    mutationFn: (id) => deleteOfficeRecord(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["office-records", config.officeKey, pageKey] }),
  });

  const rows = useMemo(() => data?.data || [], [data]);

  return (
    <div dir="rtl" className="space-y-4 p-4">
      <PageTitle>{config.title}</PageTitle>

      {!!config.tabs?.length && (
        <div className="flex flex-wrap gap-2">
          {config.tabs.map((tab) => (
            <Button key={tab} variant={activeTab === tab ? "primary" : "outline"} size="sm" onClick={() => setActiveTab(tab)}>
              {tab}
            </Button>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 gap-2 md:grid-cols-4">
        <Input label={config.searchPlaceholder || "بحث"} value={search} onChange={(e) => setSearch(e.target.value)} />
        <div>
          <span className="mb-2 block text-sm font-semibold text-primary-500">فلتر المشروع</span>
          <SearchInput
            model="projects"
            type="global"
            office={config.officeKey}
            value={selectedProject}
            onSelect={setSelectedProject}
            placeholder="ابحث باسم/كود المشروع"
            allowFreeText
          />
        </div>
        {(config.formFields || []).slice(0, 5).map((f) => (
          <Input key={f} label={f} value={form[f] || ""} onChange={(e) => setForm((prev) => ({ ...prev, [f]: e.target.value }))} />
        ))}
      </div>
      <div>
        <Button loading={createMut.isPending} onClick={() => createMut.mutate()}>حفظ سجل جديد</Button>
      </div>

      {isLoading && <div className="rounded border p-4">جاري التحميل...</div>}
      {isError && <div className="rounded border border-red-300 p-4 text-red-600">حدث خطأ أثناء التحميل</div>}

      {!isLoading && !isError && (
        <Table>
          <TableHeader>
            <TableRow>
              {config.columnLabels.map((c) => <TableHead key={c}>{c}</TableHead>)}
              <TableHead>إجراء</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 && (
              <TableRow><TableCell colSpan={config.columnLabels.length + 1}>لا توجد بيانات</TableCell></TableRow>
            )}
            {rows.map((row) => (
              <TableRow key={row._id}>
                {config.columns.map((k) => <TableCell key={k}>{String(getValue(row, k) ?? "-")}</TableCell>)}
                <TableCell>
                  <div className="flex gap-2 justify-center">
                    <Button size="sm" variant="outline" onClick={() => updateMut.mutate(row)}>تغيير الحالة</Button>
                    <Button size="sm" variant="danger" onClick={() => deleteMut.mutate(row._id)}>حذف</Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
