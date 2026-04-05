import AuthenticationRequest from "../Backend_Ref/authenticationRequest/models/authenticationRequest.model.js";
import Authorization from "../Backend_Ref/authorization/models/authorization.model.js";
import BillOfQuantities from "../Backend_Ref/billOfQuantitie/models/billOfQuantitie.model.js";
import CashFlow from "../Backend_Ref/cashFlow/models/cashFlow.model.js";
import Committee from "../Backend_Ref/committee/models/committee.model.js";
import Company from "../Backend_Ref/company/models/company.model.js";
import Contract from "../Backend_Ref/contract/models/contract.model.js";
import ExtractAdvance from "../Backend_Ref/extractAdvances/models/extractAdvance.model.js";
import IncomingLetter from "../Backend_Ref/incomingLetter/models/incomingLetterModel.js";
import OutgoingLetter from "../Backend_Ref/outgoingLetter/models/outgoingLetterModel.js";
import OwnerEntity from "../Backend_Ref/ownerEntity/models/ownerEntity.model.js";
import PaymentOrder from "../Backend_Ref/paymentOrder/models/paymentOrder.model.js";
import PlanningBudget from "../Backend_Ref/planningBudget/models/planningBudget.model.js";
import Procurement from "../Backend_Ref/procurements/models/procurement.model.js";
import Project from "../Backend_Ref/project/models/Project.model.js";
import ProjectFinancialTransfer from "../Backend_Ref/projectFinancialTransfer/models/projectFinancialTransfer.model.js";
import Protocol from "../Backend_Ref/protocol/models/Protocol.model.js";
import User from "../modules/User/models/user.model.js";
import OrganizationalUnit from "../modules/organizationalUnit/models/organizationalUnit.model.js";
import logger from "../utils/logger.js";

const seedIfEmpty = async (Model, docs) => {
  const count = await Model.countDocuments();
  if (count > 0) return;
  await Model.insertMany(docs);
};

export const seedBackendRefModules = async () => {
  const user = await User.findOne().lean();
  const unit = await OrganizationalUnit.findOne().lean();

  if (!user || !unit) {
    logger.warn("Skipping Backend_Ref seeding: missing user or organizational unit.");
    return;
  }

  await seedIfEmpty(OwnerEntity, [{ name: "جهة مالكة تجريبية" }]);
  const ownerEntity = await OwnerEntity.findOne().lean();

  await seedIfEmpty(Company, [{ name: "شركة تجريبية", alias: "تجريبية" }]);
  const company = await Company.findOne().lean();

  await seedIfEmpty(Project, [{
    name: "مشروع مرجعي",
    code: "REF-PRJ-001",
    contractingParty: "CIVILIAN",
    startDate: new Date("2025-01-01"),
    location: "القاهرة",
    coordinates: [{ e: 30.01, n: 31.01 }, { e: 30.02, n: 31.02 }, { e: 30.03, n: 31.03 }],
    landArea: 1200,
    ownerEntity: ownerEntity._id,
    createdBy: user._id,
    organizationalUnit: [unit._id],
  }]);
  const project = await Project.findOne().lean();

  await seedIfEmpty(AuthenticationRequest, [{ projectName: project._id, itemName: "حديد تسليح", approvedQuantity: 150, organizationalUnit: [unit._id] }]);

  await seedIfEmpty(Authorization, [{
    mainUnit: unit._id,
    subUnit: unit._id,
    project: project._id,
    authorizationNumber: "AUTH-REF-001",
     dQuantity: 100,
     dValue: 100000,
    factoryName: "مصنع تجريبي",
    materialType: "حديد",
    createdBy: user._id,
  }]);

  await seedIfEmpty(BillOfQuantities, [{
    project: project._id,
    company: company._id,
    organizationalUnit: [unit._id],
    name: "مقايسة مرجعية",
    projectDuration: 12,
    area: 1000,
    steelPrice: 25000,
    cementPrice: 4000,
    completionPercentage: 10,
  }]);
  const boq = await BillOfQuantities.findOne().lean();

  await seedIfEmpty(Contract, [{
    project: project._id,
    company: company._id,
    billOfQuantities: boq?._id,
    organizationalUnit: [unit._id],
    contractDate: new Date("2025-02-01"),
    contractName: "عقد مرجعي",
    contractValue: 250000,
  }]);
  const contract = await Contract.findOne().lean();

  await seedIfEmpty(Procurement, [{
    procurementType: "مواد",
    mainprocurementType: "تشييد",
    name: "شراء حديد",
    quantity: 50,
    category: "إنشائي",
    value: 200000,
    company: company._id,
    project: project._id,
    organizationalUnit: [unit._id],
    createdBy: user._id,
  }]);

  await seedIfEmpty(Protocol, [{
    project: project._id,
    name: "بروتوكول مرجعي",
    value: 500000,
    file: "protocols/sample.pdf",
    createdBy: user._id,
  }]);
  const protocol = await Protocol.findOne().lean();

  await seedIfEmpty(CashFlow, [{
    protocol: protocol._id,
    completionPercentage: 25,
    withdrawalPercentage: 10,
    createdBy: user._id,
    notes: "تدفق نقدي مرجعي",
  }]);

  await seedIfEmpty(Committee, [{
    رقم_اللجنة: "COM-REF-001",
    تاريخ_التشكيل: new Date("2025-03-01"),
    contract: contract?._id,
    members: ["عضو 1", "عضو 2"],
  }]);

  await seedIfEmpty(ExtractAdvance, [{
    project: project._id,
    company: company._id,
    contract: contract?._id,
    organizationalUnit: [unit._id],
    previousDisbursed: 0,
    extractType: "جاري",
    paymentNumber: "PAY-001",
    extractValue: 10000,
    materials: [{ materialId: project._id, materialName: "حديد", currentDeductionQuantity: 5 }],
  }]);

  await seedIfEmpty(IncomingLetter, [{ registrationNumber: "IN-001", incomingType: "مكتب فني", description: "مكاتبة واردة مرجعية" }]);
  await seedIfEmpty(OutgoingLetter, [{ registrationNumber: "OUT-001", project: project._id, filePDF: "outgoing/sample.pdf", fileWord: "outgoing/sample.docx", description: "مكاتبة صادرة مرجعية" }]);

  await seedIfEmpty(PaymentOrder, [{ protocol: protocol._id, number: "PO-001", value: 25000, date: new Date("2025-03-02"), file: "payment-order/sample.pdf", createdBy: user._id }]);

  await seedIfEmpty(PlanningBudget, [{
    protocol: protocol._id,
    urgentWorksPercentage: 10,
    incentivesPercentage: 5,
    laborDepreciationPercentage: 15,
    generalSurplusPercentage: 20,
    createdBy: user._id,
  }]);

  await seedIfEmpty(ProjectFinancialTransfer, [{
    from_project: project._id,
    to_project: project._id,
    amount_of_transaction: 25000,
    date_of_confirmation: new Date("2025-03-05"),
    confirmed: true,
  }]);

  logger.info("Backend_Ref seed data is ready.");
};
