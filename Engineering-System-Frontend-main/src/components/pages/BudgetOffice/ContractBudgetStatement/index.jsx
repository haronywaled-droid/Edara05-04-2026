import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router";
import { getContractBudgetStatements } from "../../../../api/contractBudgetStatementAPI";
import PageTitle from "../../../ui/PageTitle/PageTitle";
import Button from "../../../ui/Button/Button";
import Input from "../../../ui/Input/Input";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "../../../ui/Table/Table";
import Pagination from "../../../ui/Pagination/Pagination";
import Loading from "../../../common/Loading/Loading";
import { buildListQueryParams, toStatementListRow } from "./listRowHelpers";

export default function ContractBudgetStatement() {
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [projectCodeInput, setProjectCodeInput] = useState("");
  const [financialYearInput, setFinancialYearInput] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [committed, setCommitted] = useState({ projectCode: "", financialYear: "", search: "" });

  const { data, isLoading, error } = useQuery({
    queryKey: ["contractBudgetStatements", page, committed],
    queryFn: () =>
      getContractBudgetStatements(
        buildListQueryParams({
          page,
          limit: 10,
          search: committed.search,
          projectCode: committed.projectCode,
          financialYear: committed.financialYear,
        }),
      ),
    keepPreviousData: true,
  });

  const handleSearch = () => {
    setPage(1);
    setCommitted({
      projectCode: projectCodeInput.trim(),
      financialYear: financialYearInput.trim(),
      search: searchInput.trim(),
    });
  };

  const handleClear = () => {
    setPage(1);
    setProjectCodeInput("");
    setFinancialYearInput("");
    setSearchInput("");
    setCommitted({ projectCode: "", financialYear: "", search: "" });
  };

  const handleKeyDown = (e) => e.key === "Enter" && handleSearch();

  if (isLoading) return <Loading />;
  if (error) return <div className="text-center py-8 text-red-600">حدث خطأ أثناء تحميل البيانات</div>;

  const statements = data?.data || [];
  const totalPages = data?.pagination?.pages || 1;

  return (
    <div dir="rtl">
      <PageTitle title="تسجيل بيان التعاقد والموازنة والصرف" />
      <div className="bg-white shadow rounded-lg p-6 mt-6">
        <div className="bg-white shadow rounded-lg p-6 mb-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
            <Input
              label="كود المشروع"
              value={projectCodeInput}
              onChange={(e) => setProjectCodeInput(e.target.value)}
              onKeyDown={handleKeyDown}
            />
            <Input
              label="العام المالي"
              value={financialYearInput}
              onChange={(e) => setFinancialYearInput(e.target.value)}
              onKeyDown={handleKeyDown}
            />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
              <Input
                label="البحث"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                onKeyDown={handleKeyDown}
              />
              <div className="flex gap-2 mt-2">
                <Button onClick={handleSearch}>بحث</Button>
                <Button variant="secondary" onClick={handleClear}>مسح</Button>
              </div>
            </div>
          </div>
        </div>

        <div className="flex justify-end mb-4">
          <Button onClick={() => navigate("/budget-office/contract-budget-statement/form")} variant="primary">
            + إضافة بيان جديد
          </Button>
        </div>

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>الإجراءات</TableHead>
              <TableHead>الحالة</TableHead>
              <TableHead>نسبة الصرف %</TableHead>
              <TableHead>المبلغ المصروف</TableHead>
              <TableHead>الموازنة الكلية</TableHead>
              <TableHead>اسم المقاول</TableHead>
              <TableHead>اسم المشروع</TableHead>
              <TableHead>كود المشروع</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {statements.length > 0 ? (
              statements.map((statement, index) => {
                const row = toStatementListRow(statement);
                return (
                  <TableRow key={row.id || `statement-${index}`}>
                    <TableCell>
                      <Button
                        size="sm"
                        variant="primary"
                        onClick={() => row.id && navigate(`/budget-office/contract-budget-statement/form/${row.id}`)}
                        disabled={!row.id}
                      >
                        فتح الصفحة
                      </Button>
                    </TableCell>
                    <TableCell>{row.status}</TableCell>
                    <TableCell>{row.disbursementPercentage}%</TableCell>
                    <TableCell>{row.totalDisbursed}</TableCell>
                    <TableCell>{row.totalBudget}</TableCell>
                    <TableCell>{row.contractorName}</TableCell>
                    <TableCell>{row.projectName}</TableCell>
                    <TableCell>{row.projectCode}</TableCell>
                  </TableRow>
                );
              })
            ) : (
              <TableRow>
                <TableCell colSpan={8} className="text-center text-gray-500 py-8">
                  لا توجد بيانات
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>

        {totalPages > 1 && <Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} />}
      </div>
    </div>
  );
}
