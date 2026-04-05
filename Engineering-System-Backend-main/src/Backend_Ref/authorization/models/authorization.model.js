import mongoose from "mongoose";
import mongoosePaginate from "mongoose-paginate-v2";

const AuthorizationSchema = new mongoose.Schema(
    {
        /* =======================
        Organizational Unit References
        ======================= */
        mainUnit: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "OrganizationalUnit",
            required: [true, "الوحدة الرئيسية مطلوبة"],
        },
        subUnit: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "OrganizationalUnit",
            required: [true, "الوحدة الفرعية مطلوبة"],
        },

        /* =======================
        Supply Order (Optional)
        ======================= */
        supplyOrderNumber: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Procurement",
            default: null,
        },

        /* =======================
        Project Reference
        ======================= */
        project: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Project",
            required: [true, "المشروع مطلوب"],
        },

        /* =======================
        Authorization Details
        ======================= */
        authorizationNumber: {
            type: String,
            required: [true, "رقم التفويض مطلوب"],
            unique: true,
            trim: true,
        },
         dQuantity: {
            type: Number,
            required: [true, "كمية التفويض مطلوبة"],
            min: [0, "كمية التفويض لا يمكن أن تكون سالبة"],
        },
        disbursedQuantity: {
            type: Number,
            default: 0,
            min: [0, "الكمية المنصرفة لا يمكن أن تكون سالبة"],
        },
         dValue: {
            type: Number,
            default: 0,
            min: [0, "قيمة التفويض لا يمكن أن تكون سالبة"],
        },
        disbursedValue: {
            type: Number,
            default: 0,
            min: [0, "القيمة المنصرفة لا يمكن أن تكون سالبة"],
        },
        factoryName: {
            type: String,
            required: [true, "اسم المصنع مطلوب"],
            trim: true,
        },

        /* =======================
        Status
        ======================= */
        // موقف التفويض
        status: {
            type: String,
            enum: ["جارية", "منتهية", "ملغاة"],
            default: "جارية",
        },

        /* =======================
        Transport Company
        ======================= */
        transportCompany: {
            type: String,
            trim: true,
            default: null,
        },

        /* =======================
        Responsible Officer (Optional)
        ======================= */
        responsibleOfficer: {
            type: [String],
            default: [],
        },

        /* =======================
        Material Type (from خامات sheet)
        ======================= */
        materialType: {
            type: String,
            enum: ["حديد", "اسمنت", "طوب", "سيراميك", "خرسانة", "اخشاب", "صحي", "متنوع"],
            required: [true, "نوع الخام مطلوب"],
        },

        /* =======================
        Soft Delete
        ======================= */
        isDeleted: {
            type: Boolean,
            default: false,
        },
        deletedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null,
        },
        deletedAt: {
            type: Date,
            default: null,
        },

        /* =======================
        Audit
        ======================= */
        createdBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },
        updateHistory: [
            {
                updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
                updatedAt: { type: Date, default: Date.now },
                changes: [
                    {
                        action: {
                            type: String,
                            enum: ["اضافة", "تعديل", "حذف"],
                            default: "تعديل",
                        },
                        field: { type: String },
                        oldValue: mongoose.Schema.Types.Mixed,
                        newValue: mongoose.Schema.Types.Mixed,
                    },
                ],
            },
        ],
    },
    { timestamps: true }
);

// Virtual: remaining quantity
AuthorizationSchema.virtual("remainingQuantity").get(function () {
    return this. dQuantity - this.disbursedQuantity;
});

// Virtual: remaining value
AuthorizationSchema.virtual("remainingValue").get(function () {
    return this. dValue - this.disbursedValue;
});

// Auto-update status when disbursedQuantity equals or exceeds  dQuantity
AuthorizationSchema.pre("save", function (next) {
    if (this.disbursedQuantity >= this. dQuantity && this.status === "جارية") {
        this.status = "منتهية";
    }
    next();
});

AuthorizationSchema.set("toJSON", { virtuals: true });
AuthorizationSchema.set("toObject", { virtuals: true });

AuthorizationSchema.plugin(mongoosePaginate);

export default mongoose.models.Authorization ||
    mongoose.model("Authorization", AuthorizationSchema);
