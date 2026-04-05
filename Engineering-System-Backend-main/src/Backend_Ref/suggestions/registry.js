import companyModel from "../company/models/company.model.js";
import contractModel from "../contract/models/contract.model.js";
import materialTransactionModel from "../materials/models/materialTransaction.model.js";
import userModel from "../User/models/user.model.js";
import projectModel from "../project/models/project.model.js";
import procurementsModel from "../procurements/models/procurement.model.js";
import incomingLetterModel from "../incomingLetter/models/incomingLetterModel.js";
import outgoingLetterModel from "../outgoingLetter/models/outgoingLetterModel.js";
import authorizationModel from "../authorization/models/authorization.model.js";
import billOfQuantitieModel from "../billOfQuantitie/models/billOfQuantitie.model.js";
import extractAdvanceModel from "../extractAdvances/models/extractAdvance.model.js";
import authenticationRequestModel from "../authenticationRequest/models/authenticationRequest.model.js";
import panelModel from "../panels/models/panelsModel.js";

export const SUGGESTION_REGISTRY = {
    // Companies
    "companies": {
        model: companyModel,
        globalFields: ["companyName", "companyCode", "commercialRegister"],
        defaultSelect: ["companyName", "companyCode"],
        fieldLabels: {
            companyName: "اسم الشركة",
            companyCode: "كود الشركة",
            commercialRegister: "السجل التجاري"
        },
        allowedColumns: {
            companyName: "string",
            companyCode: "string",
            companyActivity: "string",
            companyBrand: "string",
            companyCategory: "string",
            commercialRegister: "string",
            securityApprovalNumber: "string",
            securityFileNumber: "string",
            ownerName: "string",
            ownerNID: "string",
            representativeName: "string",
            address: "string",
            email: "string",
            legalForm: "enum",
            fiscalYear: "string",
            fax: "string",
            securityApprovalDate: "date"
        }
    },

    // Contracts
    "contracts": {
        model: contractModel,
        globalFields: ["contractNumber", "contractName"],
        defaultSelect: ["contractNumber", "contractName"],
        fieldLabels: {
            contractNumber: "رقم العقد",
            contractName: "اسم العقد"
        },
        allowedColumns: {
            contractNumber: "string",
            contractName: "string",
            projectName: "string",
            companyName: "string",
            securityApprovalCode: "string",
            committeeNumber: "string",
            status: "enum",
            contractDate: "date",
            contractValue: "number"
        }
    },

    // Material Transactions
    "material-transactions": {
        model: materialTransactionModel,
        globalFields: ["materialType", "policyNumber", "internalTransferPermitNumber"],
        defaultSelect: ["materialType", "policyNumber"],
        fieldLabels: {
            materialType: "نوع الخامة",
            policyNumber: "رقم السياسة",
            internalTransferPermitNumber: "رقم إذن التحويل"
        },
        allowedColumns: {
            materialType: "string",
            transactionType: "enum",
            status: "enum",
            policyNumber: "string",
            internalTransferPermitNumber: "string",
            miscellaneousType: "enum",
            transactionDate: "date",
            quantity: "number"
        }
    },

    // Users
    "users": {
        model: userModel,
        globalFields: ["fullNameArabic", "email", "phoneNumber"],
        defaultSelect: ["fullNameArabic", "email"],
        fieldLabels: {
            fullNameArabic: "الاسم بالعربية",
            email: "البريد الإلكتروني",
            phoneNumber: "رقم الهاتف"
        },
        allowedColumns: {
            fullNameArabic: "string",
            fullNameEnglish: "string",
            email: "string",
            phoneNumber: "string",
            militaryNumber: "string",
            rank: "string",
            role: "enum"
        }
    },

    // Projects
    "projects": {
        model: projectModel,
        globalFields: ["name", "code", "location"],
        defaultSelect: ["name", "code"],
        fieldLabels: {
            name: "اسم المشروع",
            code: "كود المشروع",
            location: "موقع المشروع"
        },
        allowedColumns: {
            name: "string",
            code: "string",
            location: "string",
            contractingParty: "enum",
            status: "enum",
            startDate: "date",
            landArea: "number"
        }
    },

    // Procurements
    "procurements": {
        model: procurementsModel,
        globalFields: ["name", "approvalCode", "procurementType"],
        defaultSelect: ["name", "approvalCode"],
        fieldLabels: {
            name: "اسم المشتريات",
            approvalCode: "كود الموافقة",
            procurementType: "نوع المشتريات"
        },
        allowedColumns: {
            name: "string",
            approvalCode: "string",
            procurementType: "enum",
            category: "string",
            status: "enum",
            committeeNumber: "string",
            contractNumber: "string"
        }
    },

    // Incoming Letters
    "incoming-letters": {
        model: incomingLetterModel,
        globalFields: ["registrationNumber", "registrationType", "subject"],
        defaultSelect: ["registrationNumber", "registrationType"],
        fieldLabels: {
            registrationNumber: "رقم القيد",
            registrationType: "نوع المكاتبة",
            subject: "الموضوع"
        },
        allowedColumns: {
            registrationNumber: "string",
            registrationType: "enum",
            subject: "string",
            registrationDate: "date"
        }
    },

    // Outgoing Letters
    "outgoing-letters": {
        model: outgoingLetterModel,
        globalFields: ["registrationNumber", "subject"],
        defaultSelect: ["registrationNumber", "subject"],
        fieldLabels: {
            registrationNumber: "رقم القيد",
            subject: "الموضوع"
        },
        allowedColumns: {
            registrationNumber: "string",
            subject: "string",
            registrationDate: "date"
        }
    },

    // Authorizations
    "authorizations": {
        model: authorizationModel,
        globalFields: ["authorizationNumber", "supplyOrderNumber"],
        defaultSelect: ["authorizationNumber", "supplyOrderNumber"],
        fieldLabels: {
            authorizationNumber: "رقم التفويض",
            supplyOrderNumber: "رقم أمر التوريد"
        },
        allowedColumns: {
            authorizationNumber: "string",
            supplyOrderNumber: "string",
            factoryName: "string",
            status: "enum",
            transportCompany: "string",
            materialType: "string"
        }
    },

    // Bill of Quantities
    "bill-of-quantities": {
        model: billOfQuantitieModel,
        globalFields: ["name", "committeeNumber", "contractNumber"],
        defaultSelect: ["name", "committeeNumber"],
        fieldLabels: {
            name: "اسم المقايسة",
            committeeNumber: "رقم اللجنة",
            contractNumber: "رقم العقد"
        },
        allowedColumns: {
            name: "string",
            committeeNumber: "string",
            contractNumber: "string",
            status: "enum"
        }
    },

    // Extract Advances
    "extract-advances": {
        model: extractAdvanceModel,
        globalFields: ["contractNumber", "contractName", "paymentNumber"],
        defaultSelect: ["contractNumber", "contractName"],
        fieldLabels: {
            contractNumber: "رقم العقد",
            contractName: "اسم العقد",
            paymentNumber: "رقم الدفعة"
        },
        allowedColumns: {
            contractNumber: "string",
            contractName: "string",
            projectName: "string",
            companyName: "string",
            paymentNumber: "string",
            extractType: "enum",
            committeeNumber: "string",
            securityApprovalCode: "string"
        }
    },

    // Authentication Requests
    "authentication-requests": {
        model: authenticationRequestModel,
        globalFields: ["itemName"],
        defaultSelect: ["itemName"],
        fieldLabels: {
            itemName: "اسم العنصر"
        },
        allowedColumns: {
            itemName: "string",
            status: "enum",
            stage: "number"
        }
    },

    // Panels
    "panels": {
        model: panelModel,
        globalFields: ["itemsCount"],
        defaultSelect: ["itemsCount"],
        fieldLabels: {
            itemsCount: "عدد العناصر"
        },
        allowedColumns: {
            itemsCount: "number",
            status: "enum"
        }
    }
};