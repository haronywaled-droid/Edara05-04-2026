import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import api from "../../../api/axiosInstance";
import PageTitle from "../../ui/PageTitle/PageTitle";
import Input from "../../ui/Input/Input";
import Button from "../../ui/Button/Button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../../ui/Table/Table";

const modeConfig = {
  manager: {
    title: "مهام المدير",
    columns: ["رقم المهمة", "عنوان / وصف المهمة", "الحالة", "الموظف", "تاريخ/وقت الإسناد", "تاريخ الاستحقاق"],
    endpoint: "/tasks",
  },
  employee: {
    title: "مهام الموظف",
    columns: ["عنوان المهمة", "المكتب", "تاريخ/وقت الإسناد", "تاريخ الاستحقاق", "الحالة"],
    endpoint: "/tasks/assigned",
  },
  assign: {
    title: "إسناد المهمة",
    columns: ["الموظف", "الكود", "إجراء"],
    endpoint: "/employees",
  },
};

export default function TaskFlowPage({ mode, officeLabel, officeId = "nashr" }) {
  const cfg = modeConfig[mode];
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [taskId, setTaskId] = useState("");

  const { data, isLoading } = useQuery({
    queryKey: ["task-flow", mode, officeId, search],
    queryFn: async () => {
      const params = { officeId, search };
      const res = await api.get(cfg.endpoint, { params });
      return res.data;
    },
  });

  const assignMutation = useMutation({
    mutationFn: ({ employeeId }) => api.post("/task-assignments", { taskId, employeeId, officeId }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["task-flow", mode, officeId] }),
  });

  const rows = useMemo(() => {
    if (mode === "assign") return data?.employees || [];
    return data?.tasks || [];
  }, [data, mode]);

  return (
    <div dir="rtl" className="space-y-4 p-4">
      <PageTitle>{cfg.title} - {officeLabel}</PageTitle>
      <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
        <Input label="بحث" value={search} onChange={(e) => setSearch(e.target.value)} />
        {mode === "assign" && <Input label="رقم المهمة" value={taskId} onChange={(e) => setTaskId(e.target.value)} />}
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            {cfg.columns.map((c) => <TableHead key={c}>{c}</TableHead>)}
          </TableRow>
        </TableHeader>
        <TableBody>
          {isLoading && <TableRow><TableCell colSpan={cfg.columns.length}>جاري التحميل...</TableCell></TableRow>}
          {!isLoading && rows.length === 0 && <TableRow><TableCell colSpan={cfg.columns.length}>لا توجد بيانات</TableCell></TableRow>}
          {!isLoading && mode === "manager" && rows.map((row) => (
            <TableRow key={row.id || row._id}>
              <TableCell>{row.id || row._id}</TableCell><TableCell>{row.title || row.description || "-"}</TableCell><TableCell>{row.status || "-"}</TableCell><TableCell>{row.assignedEmployeeName || "-"}</TableCell><TableCell>{row.assignedAt || "-"}</TableCell><TableCell>{row.dueDate || "-"}</TableCell>
            </TableRow>
          ))}
          {!isLoading && mode === "employee" && rows.map((row) => (
            <TableRow key={row.id || row._id}>
              <TableCell>{row.title || row.description || "-"}</TableCell><TableCell>{row.officeName || officeLabel}</TableCell><TableCell>{row.assignedAt || "-"}</TableCell><TableCell>{row.dueDate || "-"}</TableCell><TableCell>{row.status || "-"}</TableCell>
            </TableRow>
          ))}
          {!isLoading && mode === "assign" && rows.map((row) => (
            <TableRow key={row.id || row._id}>
              <TableCell>{row.name || row.fullNameArabic || row.fullName || "-"}</TableCell><TableCell>{row.employeeCode || row.id || row._id}</TableCell><TableCell><Button size="sm" onClick={() => assignMutation.mutate({ employeeId: row.id || row._id })}>إسناد</Button></TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
