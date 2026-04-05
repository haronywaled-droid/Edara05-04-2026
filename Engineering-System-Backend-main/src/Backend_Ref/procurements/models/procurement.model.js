import mongoose from "mongoose";
import mongoosePaginate from "mongoose-paginate-v2";

const ProcurementSchema = new mongoose.Schema({
    /* =======================
    Basic Info
    ======================= */
    procurementType: {
        type: String,
        required: true
    },
    mainprocurementType: {
        type: String,
        required: true
    },
    name: {
        type: String,
        required: true
    },
    quantity: {
        type: Number,
        required: true,
        min: 0
    },
    category: {
        type: String,
        required: true
    },
    value: {
        type: Number,
        required: true,
        min: 0
    },

    /* =======================
    Relations
    ======================= */
    company: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Company",
        required: true
    },
    project: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Project",
        required: true
    },
    organizationalUnit: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: "OrganizationalUnit"
    }],
    createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    },
    createdAt: {
        type: Date,
        default: Date.now
    },

    /* =======================
    Workflow Status
    ======================= */
    status: {
        type: String,
        enum: [
            "REVIEW",
            "TECHNICAL",
            "GENERAL",
            "SENT",
        ],
        default: "REVIEW"
    },

    /* =======================
    Change Logs
    ======================= */
    changeLogs: [{
        changedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },
        fromStage: String,
        toStage: String,
        notes: [String],
        attachments: {
            attachment: String
        },
        createdAt: {
            type: Date,
            default: Date.now
        }
    }],

    /* =======================
    File Attachments
    ======================= */
    quantityApprovalFile: {
        type: String,
        default: null
    },
    procurementRequestPdf: {
        type: String,
        default: null
    },
    procurementRequestExcel: {
        type: String,
        default: null
    },

    /* =======================
    Additional Fields
    ======================= */
    mainUnit: {
        type: String,
        default: null
    },
    subUnit: {
        type: String,
        default: null
    },

    /* =======================
    Disbursement Tracking
    ======================= */
    disbursedQuantity: {
        type: Number,
        default: 0,
        min: [0, 'الكمية المنصرفة لا يمكن أن تكون سالبة']
    },

    variationOrders: [{
        type: {
            type: String,
            enum: ['increase', 'decrease'],
            required: true
        },
        previousValue: {
            type: Number,
            required: true
        },
        newValue: {
            type: Number,
            required: true
        },
        difference: {
            type: Number,
            required: true
        },
        memoNumber: String,
        memoDate: Date,
        notes: String,
        file: String,
        createdBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User'
        },
        createdAt: {
            type: Date,
            default: Date.now
        }
    }],

    /* =======================
    System
    ======================= */
    isDeleted: {
        type: Boolean,
        default: false
    },
}, {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
});

// Virtual: الكمية المتبقية
ProcurementSchema.virtual('remainingQuantity').get(function () {
    return this.quantity - (this.disbursedQuantity || 0);
});

ProcurementSchema.plugin(mongoosePaginate);
export default mongoose.models.Procurement || mongoose.model('Procurement', ProcurementSchema);
