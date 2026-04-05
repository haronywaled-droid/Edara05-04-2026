import React, { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Button from "../../ui/Button/Button";
import Card from "../../ui/Card/Card";
import Input from "../../ui/Input/Input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../../ui/Table/Table";
import Loading from "../../common/Loading/Loading";
import { getClaimsByProject, createClaim, updateClaim } from "../../../api/guaranteeLettersAPI";
import { buildClaimInlinePatchPayload } from "./claimsTrackingPatchHelpers";

const d = (v) => (v ? new Date(v).toLocaleDateString("ar-EG") : "-");

export default function ClaimsTrackingPage() {
  const [committed] = useState({ projectCode: "20252028" });
  const queryClient = useQueryClient();

  const { data: localClaimsRes, isLoading: loadingLocal, error: localError } = useQuery({
    queryKey: ["claims", committed?.projectCode],
    queryFn: () => getClaimsByProject(committed?.projectCode),
    enabled: !!committed?.projectCode,
    keepPreviousData: true,
  });

  const saveMutation = useMutation({
    mutationFn: async (payload) => {
      if (payload._id) return updateClaim(payload._id, payload);
      return createClaim(payload);
    },
    onSuccess: () => queryClient.invalidateQueries(["claims", committed?.projectCode]),
  });

  const merged = useMemo(() => {
    const localClaims = localClaimsRes?.data?.data?.claims || localClaimsRes?.data?.data || [];
    return (localClaims || []).map((claim) => ({
      _id: claim._id,
      extractId: claim.extractId || claim._id,
      projectCode: claim.projectCode || committed?.projectCode,
      extractNumber: claim.claimNumber || claim.extractNumber,
      followupCompletionDate: claim.followupCompletionDate,
      claimType: claim.claimType,
      code: claim.code || claim.projectCode,
      employeeName: claim.employeeName,
      branchName: claim.branchName,
      claimDate: claim.claimDate,
      claimValue: claim.claimValue,
      disbursementDue: claim.disbursementDue,
      archiveReceiptDate: claim.archiveReceiptDate ? claim.archiveReceiptDate.slice(0, 10) : "",
      exitDate: claim.exitDate ? claim.exitDate.slice(0, 10) : "",
      completionNotes: claim.completionNotes || claim.notes || "",
    }));
  }, [localClaimsRes, committed?.projectCode]);

  const onLocalFieldChange = (row, field, value, inputEl) => {
    const payload = buildClaimInlinePatchPayload(row, field, value);

    if (!payload) {
      if (inputEl) inputEl.value = row[field] || "";
      return;
    }

    saveMutation.mutate(payload);
  };

  const loading = loadingLocal;
  const error = localError;

  return (
    <div className="space-y-4" dir="rtl">
      <Card className="p-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex flex-col gap-2">
            <span className="border border-gray-300 rounded px-3 py-1 text-sm bg-base">TRDD_UF</span>
            <span className="border border-gray-300 rounded px-3 py-1 text-sm bg-base">20252028</span>
          </div>
          <div className="flex-1 flex justify-center">
            <h1 className="text-xl font-bold bg-primary-500 text-white px-8 py-2 rounded">متابعة دخول وخروج المستخلصات</h1>
          </div>
          <div className="flex flex-col gap-2">
            <button className="border border-gray-300 rounded px-3 py-1 text-sm bg-base hover:bg-primary-50">قسم العقود</button>
            <button className="border border-gray-300 rounded px-3 py-1 text-sm bg-base hover:bg-primary-50">اجراثات التعاقد /قسم العقود</button>
          </div>
        </div>
      </Card>

      {loading && <Loading />}
      {error && <div className="text-center py-8 text-red-600">حدث خطأ أثناء تحميل البيانات</div>}

      {!loading && !error && (
        <Card className="p-2">
          <div className="p-4 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <Input label="رقم المشروع" value="" readOnly />
              <Input label="الكود المكون" value="" readOnly />
              <Input label="وصف المشروع" value="" readOnly />
              <Input label="الشركة" value="" readOnly />
              <Input label="القيمة الراسية" value="" readOnly />
              <Input label="مدة المشروع" value="" readOnly />
              <Input label="تاريخ البث المالي" value="" readOnly />
              <Input label="تاريخ استلام الموقع" value="" readOnly />
            </div>
            <div className="flex justify-start">
              <Button onClick={() => window.print()}>طباعة التقرير</Button>
            </div>
          </div>
          <div className="max-h-[420px] overflow-y-auto">
            <Table>
              <TableHeader><TableRow><TableHead>رقم مستخلص</TableHead><TableHead>تاريخ الورود بالارشيف</TableHead><TableHead>تاريخ المتابعة الاستيفاء</TableHead><TableHead>نوع المستخلص</TableHead><TableHead>الكود</TableHead><TableHead>الموظف المسئول</TableHead><TableHead>الفرع المسئول</TableHead><TableHead>تاريخ المستخلص</TableHead><TableHead>قيمة المستخلص</TableHead><TableHead>المستحق صرفه</TableHead><TableHead>تاريخ خروج</TableHead><TableHead>ملاحظات الاستيفاء</TableHead></TableRow></TableHeader>
              <TableBody>
                {merged.length > 0 ? merged.map((claim) => (
                  <TableRow key={claim.extractId}>
                    <TableCell>{claim.extractNumber || "-"}</TableCell>
                    <TableCell><input type="date" className="border rounded px-2 py-1" defaultValue={claim.archiveReceiptDate} onBlur={(e) => onLocalFieldChange(claim, "archiveReceiptDate", e.target.value, e.target)} /></TableCell>
                    <TableCell>{d(claim.followupCompletionDate)}</TableCell>
                    <TableCell>{claim.claimType || "-"}</TableCell>
                    <TableCell>{claim.code || "-"}</TableCell>
                    <TableCell>{claim.employeeName || "-"}</TableCell>
                    <TableCell>{claim.branchName || "-"}</TableCell>
                    <TableCell>{d(claim.claimDate)}</TableCell>
                    <TableCell>{claim.claimValue || "-"}</TableCell>
                    <TableCell>{claim.disbursementDue || "-"}</TableCell>
                    <TableCell><input type="date" className="border rounded px-2 py-1" defaultValue={claim.exitDate} onBlur={(e) => onLocalFieldChange(claim, "exitDate", e.target.value, e.target)} /></TableCell>
                    <TableCell><input type="text" className="border rounded px-2 py-1" defaultValue={claim.completionNotes} onBlur={(e) => onLocalFieldChange(claim, "completionNotes", e.target.value, e.target)} /></TableCell>
                  </TableRow>
                )) : <TableRow><TableCell colSpan={12} className="text-center text-gray-500 py-8">لا توجد بيانات</TableCell></TableRow>}
              </TableBody>
            </Table>
          </div>
        </Card>
      )}
    </div>
  );
}
