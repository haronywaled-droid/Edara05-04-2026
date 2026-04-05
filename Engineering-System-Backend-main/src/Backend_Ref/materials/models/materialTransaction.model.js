import mongoose from "mongoose";
import mongoosePaginate from "mongoose-paginate-v2";

const MaterialTransactionSchema = new mongoose.Schema(
  {
    /* =======================
    Transaction Type
    ======================= */
    transactionType: {
      type: String,
      enum: ["تسكين علي الشركات", "تحويل داخلي", "تحويل خارجي", "تسكين علي العقود"],
      required: true,
    },

    /* =======================
    Relations
    ======================= */
    company: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Company",
    },
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Project",
      required: false, // will be auto-derived from company if not provided
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    /* =======================
    Material Details
    ======================= */
    materialType: {
      type: String,
      enum: ["حديد", "اسمنت", "طوب", "سيراميك", "خرسانة", "اخشاب", "صحي", "متنوع"],
      required: true,
    },
    quantity: {
      type: Number,
      min: 0,
      default: 0,
    },
    unit: {
      type: String,
      required: true,
    },
    value: {
      type: Number,
      min: 0,
      default: 0,
    },

    /* =======================
    Authorizations
    ======================= */
     dQuantity: {
      type: Number,
      min: 0,
    },
     dValue: {
      type: Number,
      min: 0,
    },

    /* =======================
    Conditional Fields by Material Type
    ======================= */
    category: {
      type: Number,
      min: 0,
      default: 0,
    },
    indicativeCategory: {
      type: Number,
      min: 0,
    },
    indicativeValue: {
      type: Number,
      min: 0,
    },
    supplyNumber: {
      type: String,
    },
    packaging: {
      type: String, // 'معبا' or 'مسحوق' for cement
    },
    miscellaneousType: {
      type: String,
    },

    /* =======================
    Additional Transaction Fields
    ======================= */
    // For تسكين علي الشركات
    authorizationNumber: {
      type: String,
    },
    assignmentNumber: {
      type: String,
    },
    approvalCode: {
      type: String,
    },
    policyNumber: {
      type: String,
    },
    policyDate: {
      type: Date,
    },
    receivingOfficer: {
      type: String,
    },
    totalPolicyQuantity: {
      type: Number,
    },
    companyRecipient: {
      type: String,
    },

    // For تحويل داخلي
    internalTransferPermitNumber: {
      type: String,
    },
    transferDate: {
      type: Date,
    },
    recipientName: {
      type: String,
    },
    costCenter: {
      type: String,
    },

    /* =======================
    For تحويل خارجي
    ======================= */
    fromProjectOrUnit: {
      type: String,
    },
    transferType: {
      type: String,
    },
    transferResponse: {
      type: String,
    },
    sourceProject: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Project",
    },
    transferQuantity: {
      type: Number,
      min: 0,
      default: 0,
    },
    destinationProject: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Project",
    },
    destinationSubUnit: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "OrganizationalUnit",
    },
    // الوحدات الرئيسية والفرعية للمصدر والهدف
    sourceMainUnit: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "OrganizationalUnit",
    },
    sourceSubUnit: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "OrganizationalUnit",
    },
    destinationMainUnit: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "OrganizationalUnit",
    },
    // مرجع التفويض (للحديد)
    authorization: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Authorization",
    },
    // مرجع أمر التوريد (اختياري)
    procurementOrder: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Procurement",
    },
    // حقول خاصة بالحديد
    diameter: {
      type: String,
    },
    // حقول خاصة بالاسمنت (بالإضافة إلى packaging أعلاه)
    cementType: {
      type: String,
    },
    cementGrade: {
      type: String,
    },

    /* =======================
    Specific Material Sub-types
    ======================= */
    brickType: {
      type: String,
    },
    ceramicType: {
      type: String,
    },
    concreteGrade: {
      type: String,
    },
    woodType: {
      type: String,
    },
    sanitaryType: {
      type: String,
    },

    /* =======================
    Contract Allocations (for تسكين علي العقود)
    ======================= */
    contractAllocations: [
      {
        contract: {
          type: mongoose.Schema.Types.ObjectId,
          required: true,
          refPath: "contractAllocations.contractModel",
        },
        contractModel: {
          type: String,
          required: true,
          enum: ["Contract", "BillOfQuantities"],
        },
        allocatedQuantity: {
          type: Number,
          min: 0,
          default: 0,
        },
        allocatedValue: {
          type: Number,
          min: 0,
          default: 0,
        },
      },
    ],

    // For cement packed (معبا): distribute policy across companies
    companyAllocations: [
      {
        company: { type: mongoose.Schema.Types.ObjectId, ref: "Company" },
        quantity: { type: Number, min: 0, default: 0 },
        recipient: { type: String },
        receivingOfficer: { type: String },
        diameter: { type: String },
        authorizationNumber: { type: String },
        cementType: { type: String },
        cementGrade: { type: String },
        totalValuePerCompany: { type: Number },
        companyReceiptFile: { type: String },
      },
    ],

    /* =======================
    Transfer Details (for transfers)
    ======================= */
    fromCompany: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Company",
    },
    toCompany: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Company",
    },
    transferReason: {
      type: String,
    },
    toProjectName: {
      type: String,
    },

    /* =======================
    Files and Notes
    ======================= */
    policyFile: String,
    files: [String],
    notes: String,

    /* =======================
    Status
    ======================= */
    status: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
    },

    /* =======================
    System
    ======================= */
    isDeleted: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

// Pre-save validation
MaterialTransactionSchema.pre("save", function (next) {
  // Validate authorizations
  if (this. dQuantity && this.quantity > this. dQuantity) {
    return next(new Error("Quantity exceeds  d quantity"));
  }
  if (this. dValue && this.value > this. dValue) {
    return next(new Error("Value exceeds  d value"));
  }

  // For contract allocations, ensure total allocated equals quantity
  if (this.transactionType === "تسكين علي العقود") {
    const totalAllocated = this.contractAllocations.reduce(
      (sum, alloc) => sum + alloc.allocatedQuantity,
      0
    );
    if (totalAllocated !== this.quantity) {
      return next(new Error("Total allocated quantity must equal transaction quantity"));
    }
    const totalValue = this.contractAllocations.reduce(
      (sum, alloc) => sum + alloc.allocatedValue,
      0
    );
    if (totalValue !== this.value) {
      return next(new Error("Total allocated value must equal transaction value"));
    }
  }

  // For cement packed distribution, ensure company allocations sum to quantity
  if (this.materialType === "اسمنت" && this.packaging === "معبا") {
    const totalCompanyQty = (this.companyAllocations || []).reduce(
      (sum, alloc) => sum + (alloc.quantity || 0),
      0
    );
    if (totalCompanyQty !== this.quantity) {
      return next(new Error("Total company allocated quantity must equal transaction quantity"));
    }
  }

  next();
});

MaterialTransactionSchema.plugin(mongoosePaginate);
export default mongoose.model("MaterialTransaction", MaterialTransactionSchema);