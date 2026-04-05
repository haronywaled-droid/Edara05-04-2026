import mongoose from "mongoose";

const projectSchema = new mongoose.Schema({
    projectCode: {
        type: String,
        required: true,
        unique: true
    },
    financialYear: {
        type: String,
        required: true
    },
    projectType: {
        type: String,
        required: true
    },
    projectTypeCode: {
        type: String
    },
    projectName: {
        type: String,
        required: true
    },
    officeScope: {
        type: String,
        trim: true,
        default: null
    },
    moduleScope: {
        type: String,
        trim: true,
        default: null
    },
    isActive: {
        type: Boolean,
        default: true,
        index: true
    },
    contractingMethod: {
        type: String
    },
    publicationMethod: {
        type: String
    },
    issueDate: {
        type: Date
    },
    siteExitDate: {
        type: Date
    },
    cartArrivalDate: {
        type: Date
    },
    actualStartDate: {
        type: Date
    },
    actualEndDate: {
        type: Date
    },
    ownerEntity: {
        type: String
    },
    estimatedCost: {
        type: Number
    },
    costPercentage: {
        type: Number
    },
    treasuryCode: {
        type: String
    },
    branchMemoNumber: {
        type: Number
    },
    premiumRate: {
        type: Number
    },
    responsibleBranch: {
        type: String
    },
    company: {
        type: String
    },
    responsibleEmployee: {
        type: String
    },
    responsibleEmployeeId: {
        type: Number
    },
    openingDate: {
        type: Date
    },
    actualOpeningDate: {
        type: Date
    },
    publicationDate: {
        type: Date
    },
    mainProject: {
        type: String
    },
    mainProjectCode: {
        type: String
    },
    conditions: [{
        order: String,
        value: String,
        desc: String,
        serial: String,
        name: String,
        code: String
    }],
    workItems: [{
        total: String,
        value: String,
        quantity: String,
        unit: String,
        code: String,
        desc: String,
        serial: String
    }],
    candidateCompanies: [String],
    registeredCompanies: [{
        recordNameNumber: String,
        recordNumber: String,
        companyName: String,
        registrationNumber: String
    }],
    // Additional fields for enhanced functionality
    branchName: {
        type: String
    },
    branchCode: {
        type: String
    },
    projectNumber: {
        type: String
    },
    currentDate: {
        type: Date
    },
    // Committee Members
    committeeMembers: [{
        name: {
            type: String
        },
        position: {
            type: String
        },
        approved: {
            type: Boolean,
            default: false
        },
        paymentMethod: {
            type: String
        },
        approvalModel: {
            type: String
        }
    }]
}, { timestamps: true });

projectSchema.index({ projectCode: 1 }, { unique: true });
projectSchema.index({ projectName: 1 });
projectSchema.index({ officeScope: 1, moduleScope: 1, createdAt: -1 });
projectSchema.index({ financialYear: 1, projectType: 1 });
projectSchema.index({
    projectCode: "text",
    projectName: "text"
});

export default mongoose.model("Project", projectSchema);
