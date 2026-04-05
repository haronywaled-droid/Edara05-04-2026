// App.jsx
import { createBrowserRouter, RouterProvider } from "react-router";
import MainLayout from "./components/layouts/MainLayout/MainLayout";
import GuestLayout from "./components/layouts/GuestLayout/GuestLayout";
import Home from "./components/pages/Home/Home";
import Login from "./components/pages/Login/Login";
import NotFound from "./components/pages/NotFound/NotFound";
import ProtectedRoute from "./components/common/ProtectedRoute/ProtectedRoute";
import { Provider } from "react-redux";
import store from "./app/store";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { Toaster } from "react-hot-toast";
import Forbidden from "./components/pages/Forbidden/Forbidden";
import Profile from "./components/pages/Profile/Profile";
import UpdateProfile from "./components/pages/Profile/UpdateProfile";
import ChangePassword from "./components/pages/Profile/ChangePassword";
import User from "./components/pages/User/User";
import AddUser from "./components/pages/User/AddUser";
import PermissionsUser from "./components/pages/User/PermissionsUser";
import PermissionsManagement from "./components/pages/User/PermissionsManagement";
import UpdateUser from "./components/pages/User/UpdateUser";
import OrganizationUnits from "./components/pages/OrganizationUnits/OrganizationUnits";
import AddOrganizationUnits from "./components/pages/OrganizationUnits/AddOrganizationUnits";
import SpecificUser from "./components/pages/User/SpecificUser";
import Company from "./components/pages/Company/Company";
import AddCompany from "./components/pages/Company/AddCompany";
import FinancialRegistration from "./components/pages/BillOfQuantities/FinancialRegistration";
import FinancialTransactions from "./components/pages/FinancialTransactions/FinancialTransactions";
import Procedures from "./components/pages/Procedures/Procedures";
import CreateProcedureForm from "./components/pages/Procedures/CreateProcedureForm";
import FinancialProcedures from "./components/pages/FinancialProcedures/FinancialProcedures";
import CreateFinancialProcedureForm from "./components/pages/FinancialProcedures/CreateFinancialProcedureForm";
import FinancialStatus from "./components/pages/FinancialStatus/FinancialStatus";
import CreateFinancialStatusForm from "./components/pages/FinancialStatus/CreateFinancialStatusForm";
import Offices from "./components/pages/Offices/Offices";
import Workflows from "./components/pages/Workflows/Workflows";
import WorkflowDetail from "./components/pages/Workflows/WorkflowDetail";
import ProjectsList from "./components/pages/Project/ProjectsList";
import ProjectFullDetails from "./components/pages/Project/ProjectFullDetails";
import FieldPermissions from "./components/pages/FieldPermissions/FieldPermissions";
import { FieldPermissionsProvider } from "./components/common/FieldGate/FieldGate";
import ProjectPublication from "./components/pages/ProjectPublication/ProjectPublication";
import Collections from "./components/pages/Collections/Collections";
import BookletSales from "./components/pages/BookletSales/BookletSales";
import PublicationMemos from "./components/pages/PublicationMemos/PublicationMemos";
import TaskActivityReport from "./components/pages/TaskActivityReport/TaskActivityReport";
import ContractBudgetStatement from "./components/pages/BudgetOffice/ContractBudgetStatement/index";
import ContractBudgetStatementFormPage from "./components/pages/BudgetOffice/ContractBudgetStatement/ContractBudgetStatementFormPage";
import FinancialDeductions from "./components/pages/BudgetOffice/FinancialDeductions";
import PublishingProjects from "./components/pages/PublishingOffice/PublishingProjects";
import ProjectDetail from "./components/pages/PublishingOffice/ProjectDetail/index";
import BudgetProjects from "./components/pages/BudgetOffice/BudgetProjects";
import BudgetProjectDetail from "./components/pages/BudgetOffice/ProjectDetail/index";
import ProjectsData from "./components/pages/PublishingOffice/ProjectsData/index";
import ProjectsDetails from "./components/pages/PublishingOffice/ProjectsDetails";
import ProjectCollectionFollowupHome from "./components/pages/ProjectCollectionFollowup/ProjectCollectionFollowupHome";
import SettlementsFollowupPage from "./components/pages/ProjectCollectionFollowup/SettlementsFollowupPage";
import ReportsPrintPage from "./components/pages/ProjectCollectionFollowup/ReportsPrintPage";
import ProjectStatusRegisterPage from "./components/pages/ProjectCollectionFollowup/ProjectStatusRegisterPage";
import SalesTaxFormPage from "./components/pages/ProjectCollectionFollowup/SalesTaxFormPage";
import ProcurementMemos from "./components/pages/ProcurementMemos/ProcurementMemos";
import GuaranteeLettersHome from "./components/pages/GuaranteeLetters/GuaranteeLettersHome";
import ClaimsTrackingPage from "./components/pages/GuaranteeLetters/ClaimsTrackingPage";
import GuaranteeReportsPage from "./components/pages/GuaranteeLetters/GuaranteeReportsPage";
import RegisterGuaranteeLettersPage from "./components/pages/GuaranteeLetters/RegisterGuaranteeLettersPage";
import MaintenanceReports from "./components/pages/Maintenance/MaintenanceReports";
import CreateMaintenanceReportForm from "./components/pages/Maintenance/CreateMaintenanceReportForm";
import EmployeeTasksPage from "./pages/offices/EmployeeTasksPage";
import HeadTasksPage from "./pages/offices/HeadTasksPage";
import TahsilatPage from "./components/pages/OfficesMigration/pages/TahsilatPage";
import Bay3KrassatPage from "./components/pages/OfficesMigration/pages/Bay3KrassatPage";
import Tiba3aMozakratPage from "./components/pages/OfficesMigration/pages/Tiba3aMozakratPage";
import ByanatAlmashro3Page from "./components/pages/OfficesMigration/pages/ByanatAlmashro3Page";
import IstkmalByanatPage from "./components/pages/OfficesMigration/pages/IstkmalByanatPage";
import IdafaShorotPage from "./components/pages/OfficesMigration/pages/IdafaShorotPage";
import ManagerTasksPage from "./components/pages/OfficesMigration/pages/ManagerTasksPage";
import EmployeeTasksOfficePage from "./components/pages/OfficesMigration/pages/EmployeeTasksPage";
import AssignTaskPage from "./components/pages/OfficesMigration/pages/AssignTaskPage";
import Ejra2atPage from "./components/pages/OfficesMigration/pages/Ejra2atPage";
import TasjilAlMawqifAlMaliPage from "./components/pages/OfficesMigration/pages/TasjilAlMawqifAlMaliPage";
import ByanatAlmashro3OqoodPage from "./components/pages/OfficesMigration/pages/ByanatAlmashro3OqoodPage";
import TasjilByanAlMashro3Page from "./components/pages/OfficesMigration/pages/TasjilByanAlMashro3Page";
import SiyanaBayanPage from "./components/pages/OfficesMigration/pages/SiyanaBayanPage";
import TasjilAlMawqifAlHaliPage from "./components/pages/OfficesMigration/pages/TasjilAlMawqifAlHaliPage";
import MutabaatAlTaswyatPage from "./components/pages/OfficesMigration/pages/MutabaatAlTaswyatPage";
import ByanAwamarTawridPage from "./components/pages/OfficesMigration/pages/ByanAwamarTawridPage";
import NamozhajDaribatAlMabiaatPage from "./components/pages/OfficesMigration/pages/NamozhajDaribatAlMabiaatPage";
import MutabaatAlTaqarirPage from "./components/pages/OfficesMigration/pages/MutabaatAlTaqarirPage";
import MohamatAlModirMashtarawatPage from "./components/pages/OfficesMigration/pages/MohamatAlModirMashtarawatPage";
import MohamatAlMowazafMashtarawatPage from "./components/pages/OfficesMigration/pages/MohamatAlMowazafMashtarawatPage";
import ByanatAlmashro3atPage from "./components/pages/OfficesMigration/pages/ByanatAlmashro3atPage";
import MahdarEjra2atPage from "./components/pages/OfficesMigration/pages/MahdarEjra2atPage";
import ByanAlTa3aqudPage from "./components/pages/OfficesMigration/pages/ByanAlTa3aqudPage";
import TasjilAlMakhsamatPage from "./components/pages/OfficesMigration/pages/TasjilAlMakhsamatPage";
import TasjilKhetabaatAlDamanPage from "./components/pages/OfficesMigration/pages/TasjilKhetabaatAlDamanPage";
import MutabaatDukholWaKhuroojAlMustakhlasatPage from "./components/pages/OfficesMigration/pages/MutabaatDukholWaKhuroojAlMustakhlasatPage";
import AlTaqarirPage from "./components/pages/OfficesMigration/pages/AlTaqarirPage";



const router = createBrowserRouter([
  {
    path: "/login",
    element: <GuestLayout />,
    children: [{ index: true, element: <Login /> }],
  },
  {
    path: "/",
    element: <MainLayout />,
    children: [
      {
        index: true,
        element: (
          <ProtectedRoute>
            <Home />
          </ProtectedRoute>
        ),
      },
      {
        path: "profile",
        element: (
          <ProtectedRoute>
            <Profile />
          </ProtectedRoute>
        ),
      },
      {
        path: "profile/change-password",
        element: (
          <ProtectedRoute>
            <ChangePassword />
          </ProtectedRoute>
        ),
      },
      {
        path: "profile/edit",
        element: (
          <ProtectedRoute>
            <UpdateProfile />
          </ProtectedRoute>
        ),
      },
      {
        path: "/projects",
        element: (
          <ProtectedRoute>
            <ProjectsList />
          </ProtectedRoute>
        ),
      },
      {
        path: "/projects/:id",
        element: (
          <ProtectedRoute>
            <ProjectFullDetails />
          </ProtectedRoute>
        ),
      },
      {
        path: "publishing-office/projects-details",
        element: (
          <ProtectedRoute>
            <ProjectsDetails />
          </ProtectedRoute>
        ),
      },
      {
        path: "organization-units",
        element: (
          <ProtectedRoute>
            <OrganizationUnits />
          </ProtectedRoute>
        ),
      },
      {
        path: "organization-units/new",
        element: (
          <ProtectedRoute>
            <AddOrganizationUnits />
          </ProtectedRoute>
        ),
      },
      {
        path: "publishing-office/projects-data",
        element: (
          <ProtectedRoute>
            <ProjectsData />
          </ProtectedRoute>
        ),
      },
      {
        path: "users",
        element: (
          <ProtectedRoute requirePermissions="users:read">
            <User />
          </ProtectedRoute>
        ),
      },
      {
        path: "users/read/:id",
        element: (
          <ProtectedRoute requirePermissions="users:read">
            <SpecificUser />
          </ProtectedRoute>
        ),
      },
      {
        path: "users/create",
        element: (
          <ProtectedRoute requirePermissions="users:create">
            <AddUser />
          </ProtectedRoute>
        ),
      },
      {
        path: "users/permissions-management",
        element: (
          <ProtectedRoute requirePermissions="users:read">
            <PermissionsManagement />
          </ProtectedRoute>
        ),
      },
      {
        path: "field-permissions",
        element: (
          <ProtectedRoute requirePermissions="users:read">
            <FieldPermissions />
          </ProtectedRoute>
        ),
      },
      {
        path: "users/permissions/:id",
        element: (
          <ProtectedRoute requirePermissions="users:update:updatePermissions">
            <PermissionsUser />
          </ProtectedRoute>
        ),
      },
      {
        path: "users/update/:id",
        element: (
          <ProtectedRoute requirePermissions="companies:update">
            <UpdateUser />
          </ProtectedRoute>
        ),
      },
      {
        path: "companies",
        element: (
          <ProtectedRoute requirePermissions="companies:read">
            <Company />
          </ProtectedRoute>
        ),
      },
      {
        path: "companies/create",
        element: (
          <ProtectedRoute requirePermissions="companies:create">
            <AddCompany />
          </ProtectedRoute>
        ),
      },
      {
        path: "financial-registration",
        element: (
          <ProtectedRoute>
            <FinancialRegistration />
          </ProtectedRoute>
        ),
      },
      {
        path: "financial-transactions",
        element: (
          <ProtectedRoute>
            <FinancialTransactions />
          </ProtectedRoute>
        ),
      },
      {
        path: "procedures",
        element: (
          <ProtectedRoute>
            <Procedures />
          </ProtectedRoute>
        ),
      },
      {
        path: "procedures/create",
        element: (
          <ProtectedRoute>
            <CreateProcedureForm />
          </ProtectedRoute>
        ),
      },
      {
        path: "financial-procedures",
        element: (
          <ProtectedRoute>
            <FinancialProcedures />
          </ProtectedRoute>
        ),
      },
      {
        path: "financial-procedures/create",
        element: (
          <ProtectedRoute>
            <CreateFinancialProcedureForm />
          </ProtectedRoute>
        ),
      },
      {
        path: "financial-status",
        element: (
          <ProtectedRoute>
            <FinancialStatus />
          </ProtectedRoute>
        ),
      },
      {
        path: "financial-status/create",
        element: (
          <ProtectedRoute>
            <CreateFinancialStatusForm />
          </ProtectedRoute>
        ),
      },
      {
        path: "offices",
        element: (
          <ProtectedRoute>
            <Offices />
          </ProtectedRoute>
        ),
      },
      {
        path: "workflows",
        element: (
          <ProtectedRoute>
            <Workflows />
          </ProtectedRoute>
        ),
      },
      {
        path: "workflows/:id",
        element: (
          <ProtectedRoute>
            <WorkflowDetail />
          </ProtectedRoute>
        ),
      },
      {
        path: "project-publication",
        element: (
          <ProtectedRoute>
            <ProjectPublication />
          </ProtectedRoute>
        ),
      },
      {
        path: "collections",
        element: (
          <ProtectedRoute>
            <Collections />
          </ProtectedRoute>
        ),
      },
      {
        path: "booklet-sales",
        element: (
          <ProtectedRoute>
            <BookletSales />
          </ProtectedRoute>
        ),
      },
      {
        path: "publication-memos",
        element: (
          <ProtectedRoute>
            <PublicationMemos />
          </ProtectedRoute>
        ),
      },
      {
        path: "task-activity-report",
        element: (
          <ProtectedRoute>
            <TaskActivityReport />
          </ProtectedRoute>
        ),
      },
      {
        path: "maintenance-reports",
        element: (
          <ProtectedRoute>
            <MaintenanceReports />
          </ProtectedRoute>
        ),
      },
      {
        path: "maintenance-reports/create",
        element: (
          <ProtectedRoute>
            <CreateMaintenanceReportForm />
          </ProtectedRoute>
        ),
      },
      {
        path: "budget-office/contract-budget-statement",
        element: (
          <ProtectedRoute>
            <ContractBudgetStatement />
          </ProtectedRoute>
        ),
      },
      {
        path: "budget-office/contract-budget-statement/form",
        element: (
          <ProtectedRoute>
            <ContractBudgetStatementFormPage />
          </ProtectedRoute>
        ),
      },
      {
        path: "budget-office/contract-budget-statement/form/:statementId",
        element: (
          <ProtectedRoute>
            <ContractBudgetStatementFormPage />
          </ProtectedRoute>
        ),
      },
      {
        path: "budget-office/financial-deductions",
        element: (
          <ProtectedRoute>
            <FinancialDeductions />
          </ProtectedRoute>
        ),
      },
      {
        path: "publishing-office/projects",
        element: (
          <ProtectedRoute>
            <PublishingProjects />
          </ProtectedRoute>
        ),
      },
      {
        path: "publishing-office/projects/:projectCode",
        element: (
          <ProtectedRoute>
            <ProjectDetail />
          </ProtectedRoute>
        ),
      },
      {
        path: "budget-office/projects",
        element: (
          <ProtectedRoute>
            <BudgetProjects />
          </ProtectedRoute>
        ),
      },
      {
        path: "budget-office/projects/:projectId",
        element: (
          <ProtectedRoute>
            <BudgetProjectDetail />
          </ProtectedRoute>
        ),
      },
      {
        path: "project-collection-followup",
        element: (
          <ProtectedRoute>
            <ProjectCollectionFollowupHome />
          </ProtectedRoute>
        ),
      },
      {
        path: "project-collection-followup/settlements",
        element: (
          <ProtectedRoute>
            <SettlementsFollowupPage />
          </ProtectedRoute>
        ),
      },
      {
        path: "project-collection-followup/reports",
        element: (
          <ProtectedRoute>
            <ReportsPrintPage />
          </ProtectedRoute>
        ),
      },
      {
        path: "project-collection-followup/project-status",
        element: (
          <ProtectedRoute>
            <ProjectStatusRegisterPage />
          </ProtectedRoute>
        ),
      },
      {
        path: "project-collection-followup/sales-tax",
        element: (
          <ProtectedRoute>
            <SalesTaxFormPage />
          </ProtectedRoute>
        ),
      },
      {
        path: "project-collection-followup/project-status/:id",
        element: (
          <ProtectedRoute>
            <ProjectStatusRegisterPage />
          </ProtectedRoute>
        ),
      },
      {
        path: "project-collection-followup/sales-tax/:projectId",
        element: (
          <ProtectedRoute>
            <SalesTaxFormPage />
          </ProtectedRoute>
        ),
      },
      {
        path: "guarantee-letters",
        element: (
          <ProtectedRoute>
            <GuaranteeLettersHome />
          </ProtectedRoute>
        ),
      },
      {
        path: "guarantee-letters/claims-tracking",
        element: (
          <ProtectedRoute>
            <ClaimsTrackingPage />
          </ProtectedRoute>
        ),
      },
      {
        path: "guarantee-letters/reports",
        element: (
          <ProtectedRoute>
            <GuaranteeReportsPage />
          </ProtectedRoute>
        ),
      },
      {
        path: "guarantee-letters/register",
        element: (
          <ProtectedRoute>
            <RegisterGuaranteeLettersPage />
          </ProtectedRoute>
        ),
      },
      {
        path: "procurement/memos",
        element: (
          <ProtectedRoute>
            <ProcurementMemos />
          </ProtectedRoute>
        ),
      },
      {
        path: "/offices/:officeKey/employee-tasks",
        element: (
          <ProtectedRoute>
            <EmployeeTasksPage />
          </ProtectedRoute>
        ),
      },
      {
        path: "/offices/:officeKey/head-tasks",
        element: (
          <ProtectedRoute>
            <HeadTasksPage />
          </ProtectedRoute>
        ),
      },
      { path: "/migration/nashr/tahsilat", element: <ProtectedRoute><TahsilatPage /></ProtectedRoute> },
      { path: "/migration/nashr/bay3-krassat", element: <ProtectedRoute><Bay3KrassatPage /></ProtectedRoute> },
      { path: "/migration/nashr/tiba3a-mozakrat", element: <ProtectedRoute><Tiba3aMozakratPage /></ProtectedRoute> },
      { path: "/migration/nashr/byanat-almashro3", element: <ProtectedRoute><ByanatAlmashro3Page /></ProtectedRoute> },
      { path: "/migration/nashr/istkmal-byanat", element: <ProtectedRoute><IstkmalByanatPage /></ProtectedRoute> },
      { path: "/migration/nashr/idafa-shorot", element: <ProtectedRoute><IdafaShorotPage /></ProtectedRoute> },
      { path: "/migration/nashr/manager-tasks", element: <ProtectedRoute><ManagerTasksPage /></ProtectedRoute> },
      { path: "/migration/nashr/employee-tasks", element: <ProtectedRoute><EmployeeTasksOfficePage /></ProtectedRoute> },
      { path: "/migration/nashr/assign-task", element: <ProtectedRoute><AssignTaskPage /></ProtectedRoute> },
      { path: "/migration/:officeId/assign-task/:taskId", element: <ProtectedRoute><AssignTaskPage /></ProtectedRoute> },
      { path: "/migration/oqood/ejra2at", element: <ProtectedRoute><Ejra2atPage /></ProtectedRoute> },
      { path: "/migration/oqood/tasjil-almawqif-almali", element: <ProtectedRoute><TasjilAlMawqifAlMaliPage /></ProtectedRoute> },
      { path: "/migration/oqood/byanat-almashro3", element: <ProtectedRoute><ByanatAlmashro3OqoodPage /></ProtectedRoute> },
      { path: "/migration/oqood/tasjil-byan-almashro3", element: <ProtectedRoute><TasjilByanAlMashro3Page /></ProtectedRoute> },
      { path: "/migration/siyana/siyana-bayan", element: <ProtectedRoute><SiyanaBayanPage /></ProtectedRoute> },
      { path: "/migration/tawridat/tasjil-almawqif-alhali", element: <ProtectedRoute><TasjilAlMawqifAlHaliPage /></ProtectedRoute> },
      { path: "/migration/tawridat/mutabaat-altaswyat", element: <ProtectedRoute><MutabaatAlTaswyatPage /></ProtectedRoute> },
      { path: "/migration/tawridat/byan-awamar-tawrid", element: <ProtectedRoute><ByanAwamarTawridPage /></ProtectedRoute> },
      { path: "/migration/tawridat/namozhaj-daribat-almabiaat", element: <ProtectedRoute><NamozhajDaribatAlMabiaatPage /></ProtectedRoute> },
      { path: "/migration/tawridat/mutabaat-altaqarir", element: <ProtectedRoute><MutabaatAlTaqarirPage /></ProtectedRoute> },
      { path: "/migration/mashtarawat/mohamat-almodir", element: <ProtectedRoute><MohamatAlModirMashtarawatPage /></ProtectedRoute> },
      { path: "/migration/mashtarawat/mohamat-almowazaf", element: <ProtectedRoute><MohamatAlMowazafMashtarawatPage /></ProtectedRoute> },
      { path: "/migration/mashtarawat/byanat-almashro3at", element: <ProtectedRoute><ByanatAlmashro3atPage /></ProtectedRoute> },
      { path: "/migration/mashtarawat/mahdar-ejra2at", element: <ProtectedRoute><MahdarEjra2atPage /></ProtectedRoute> },
      { path: "/migration/mizaniya/byan-alta3aqud", element: <ProtectedRoute><ByanAlTa3aqudPage /></ProtectedRoute> },
      { path: "/migration/mizaniya/tasjil-almakhsamat", element: <ProtectedRoute><TasjilAlMakhsamatPage /></ProtectedRoute> },
      { path: "/migration/hesabat/tasjil-khetabaat-aldaman", element: <ProtectedRoute><TasjilKhetabaatAlDamanPage /></ProtectedRoute> },
      { path: "/migration/hesabat/mutabaat-dukhol-khurooj-almustakhlasat", element: <ProtectedRoute><MutabaatDukholWaKhuroojAlMustakhlasatPage /></ProtectedRoute> },
      { path: "/migration/hesabat/altaqarir", element: <ProtectedRoute><AlTaqarirPage /></ProtectedRoute> },
      {
        path: "forbidden",
        element: (
          <ProtectedRoute>
            <Forbidden />
          </ProtectedRoute>
        ),
      },
      {
        path: "*",
        element: (
          <ProtectedRoute>
            <NotFound />
          </ProtectedRoute>
        ),
      },
    ],
  },
]);

const queryClient = new QueryClient();

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <Provider store={store}>
        <FieldPermissionsProvider>
          <Toaster position="bottom-right" />
          <RouterProvider router={router} />
          <ReactQueryDevtools initialIsOpen={false} />
        </FieldPermissionsProvider>
      </Provider>
    </QueryClientProvider>
  );
}
