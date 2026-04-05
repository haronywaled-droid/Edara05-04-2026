import mongoose from "mongoose";
import mongoosePaginate from "mongoose-paginate-v2";
import { PROJECT_SOURCE_LINK_OPTIONS } from "../constants/projectSourceLinkOptions.js";

const coordinateSchema = new mongoose.Schema({
    e: { type: Number, required: true },
    n: { type: Number, required: true },
}, { _id: false });

const contractPermissionSchema = new mongoose.Schema({
    value: {
        type: Number,
        required: true,
        min: 0
    },
    date: {
        type: Date,
        default: Date.now
    },
    file: {
        type: String
    },
    createdAt: {
        type: Date,
        default: Date.now
    },
    createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User"
    }
});
const financialAllocationSchema = new mongoose.Schema({
    value: {
        type: Number,
        required: true,
        min: 0
    },
    date: {
        type: Date,
        default: Date.now
    },
    file: {
        type: String
    },
    createdAt: {
        type: Date,
        default: Date.now
    },
    createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User"
    }
});
const estimatedCostSchema = new mongoose.Schema({
    value: {
        type: Number,
        required: true,
        min: 0
    },
    date: {
        type: Date,
        default: Date.now
    },
    file: {
        type: String
    },
    createdAt: {
        type: Date,
        default: Date.now
    },
    createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User"
    }
});


const projectSourceLinkSchema = new mongoose.Schema({
    source: {
        type: String,
        required: true,
        enum: PROJECT_SOURCE_LINK_OPTIONS
    },
    date: {
        type: Date,
        required: true
    },
    file: {
        type: String,
        required: true
    },
    createdAt: {
        type: Date,
        default: Date.now
    },
    createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User"
    }
});

const deliveryModuleSchema = new mongoose.Schema({
    delivered: {
        type: Boolean,
        default: false
    },
    date: {
        type: Date,
        default: null
    },
    file: {
        type: String,
        default: null
    }
}, { _id: false });
const withdrawalPermissionSchema = new mongoose.Schema({
    value: {
        type: Number,
        required: true,
        min: 0
    },
    date: {
        type: Date,
        default: Date.now
    },
    file: {
        type: String
    },
    createdAt: {
        type: Date,
        default: Date.now
    },
    createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User"
    }
});

const projectSchema = new mongoose.Schema(
    {
        /* =======================
        Relations
        ======================= */
        // الوحدة المنفذة
        // ! يمكن اضافة اكثر من وحدة
        organizationalUnit: [{
            type: mongoose.Schema.Types.ObjectId,
            ref: "OrganizationalUnit"
        }],

        /* 
        ----------------------
           المعلومات الاساسية
        -----------------------
        */
        // اسم المشروع
        name: {
            type: String,
            required: true,
            trim: true,
            index: true,
        },
        // جهة التعاقد
        contractingParty: {
            type: String,
            enum: ["CIVILIAN", "MILITARY", "BUDGET"],
            required: true,
        },
        status: {
            type: String,
            enum: ["STUDY", "ONGOING", "FINISHED"],
            default: "STUDY"
        },
        /* 
        ----------------------
        المعلومات الخاصة بالمشروع
        -----------------------
        */
        // كود المشروع
        code: {
            type: String,
            required: true,
            unique: true,
            uppercase: true,
            trim: true,
        },
        // ملف الميزانية الشبكية
        networkBudgetFile: {
            type: String,
            default: null
        },
        // ملف استلام الموقع
        siteHandoverFile: {
            type: String,
            default: null
        },
        // تاريخ بدء المشروع
        startDate: {
            type: Date,
            required: true
        },
        // مكان المشروع
        location: {
            type: String,
            required: true
        },
        // خط العرض / خط الطول   (احداثي الارض)
        coordinates: {
            type: [coordinateSchema],
            required: true,
            validate: [arr => arr.length >= 3, 'Polygon يجب أن يحتوي على 3 نقاط على الأقل']
        },
        // مساحة الارض
        landArea: {
            type: Number,
            required: true
        },
        // سماحات التعاقد
        contractPermissions: [contractPermissionSchema],
        // سماحات الصرف
        withdrawalPermissions: [withdrawalPermissionSchema],

        financialAllocations: [financialAllocationSchema],
        estimatedCosts: [estimatedCostSchema],
        sourceLinks: [projectSourceLinkSchema],
        // ملف العرض
        presentationFile: {
            type: String
        },
        // ملف التصوير الجوي
        aerialPhotographyFile: {
            type: String
        },
        // التسليم الابتدائي
        initialDelivery: {
            type: deliveryModuleSchema,
            default: () => ({})
        },
        // التسليم النهائي
        finalDelivery: {
            type: deliveryModuleSchema,
            default: () => ({})
        },
        /* 
            ----------------------
            خاص بجهة الموازنة
            -----------------------
        */
        //    العام المالي
        fiscalYear: {
            type: String,
            required: function () {
                if (this.isBulkImport) return false;
                return this.contractingParty === "BUDGET";
            }
        },
        /* 
    ----------------------
    خاص بجهة الموازنة , القوات المسلحة
    -----------------------
        */
        //    التكلفة التقديرية
        estimatedCost: {
            value: {
                type: Number,
                required: function () {
                    if (this.isBulkImport) return false;
                    return ["MILITARY", "BUDGET"].includes(this.contractingParty);
                }
            },
            file: {
                type: String,
                required: function () {
                    if (this.isBulkImport) return false;
                    return ["MILITARY", "BUDGET"].includes(this.contractingParty);
                }
            }
        },
        // ملف تصديق الامانة
        securityApprovalFile: {
            type: String,
            required: function () {
                if (this.isBulkImport) return false;
                return this.contractingParty === "MILITARY" || this.contractingParty === "BUDGET";
            }
        },

        /* 
            ----------------------
            خاص بجهة المدنية فقط 
            -----------------------
                */

        // الجهة المالكة
        ownerEntity: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "OwnerEntity",
            required: function () {
                if (this.isBulkImport) return false;
                return this.contractingParty === "CIVILIAN";
            }
        },
        /* 
        ----------------------
       معلومات خاصه بالنظام 
        -----------------------
        */
        createdBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },
        isDeleted: {
            type: Boolean,
            default: false
        },
        isBulkImport: {
            type: Boolean,
            default: false,
            select: false
        },
        currentValue: {
            type: Number,
            default: 0
        }
    },
    {
        timestamps: true,
        toJSON: { virtuals: true },
        toObject: { virtuals: true }
    }
);

projectSchema.index({ name: 1 });
projectSchema.index({ code: 1 });
projectSchema.index({ location: 1 });
projectSchema.index({ contractingParty: 1 });
projectSchema.index({ status: 1 });

projectSchema.virtual("protocols", {
    ref: "Protocol",
    localField: "_id",
    foreignField: "project",
});

projectSchema.virtual("contracts", {
    ref: "Contract",
    localField: "_id",
    foreignField: "project",
});


// Middleware لحساب currentValue قبل الحفظ
projectSchema.pre('save', function(next) {
    if (this.estimatedCosts && this.estimatedCosts.length > 0) {
        this.currentValue = this.estimatedCosts.reduce((sum, cost) => sum + cost.value, 0);
    } else {
        this.currentValue = 0;
    }
    next();
});

// Middleware للتحديث عند إضافة estimatedCost جديدة
projectSchema.pre('findOneAndUpdate', async function(next) {
    const update = this.getUpdate();
    
    // التحقق من وجود estimatedCosts في التحديث
    if (update.$push && update.$push.estimatedCosts) {
        const projectId = this.getQuery()._id;
        const Project = this.model;
        
        // جلب المشروع الحالي
        const project = await Project.findById(projectId);
        
        if (project) {
            // حساب مجموع القيم التقديرية الحالية + القيمة الجديدة
            const currentTotal = project.estimatedCosts.reduce((sum, cost) => sum + cost.value, 0);
            const newCost = update.$push.estimatedCosts;
            const newTotal = currentTotal + (newCost.value || 0);
            
            // تحديث currentValue
            update.$set = update.$set || {};
            update.$set.currentValue = newTotal;
        }
    }
    
    // التحقق من وجود estimatedCosts في التحديث المباشر
    if (update.estimatedCosts) {
        const newTotal = update.estimatedCosts.reduce((sum, cost) => sum + (cost.value || 0), 0);
        update.$set = update.$set || {};
        update.$set.currentValue = newTotal;
    }
    
    next();
});

// Middleware للـ updateOne
projectSchema.pre('updateOne', async function(next) {
    const update = this.getUpdate();
    
    if (update.$push && update.$push.estimatedCosts) {
        const projectId = this.getQuery()._id;
        const Project = this.model;
        
        const project = await Project.findById(projectId);
        
        if (project) {
            const currentTotal = project.estimatedCosts.reduce((sum, cost) => sum + cost.value, 0);
            const newCost = update.$push.estimatedCosts;
            const newTotal = currentTotal + (newCost.value || 0);
            
            update.$set = update.$set || {};
            update.$set.currentValue = newTotal;
        }
    }
    
    if (update.estimatedCosts) {
        const newTotal = update.estimatedCosts.reduce((sum, cost) => sum + (cost.value || 0), 0);
        update.$set = update.$set || {};
        update.$set.currentValue = newTotal;
    }
    
    next();
});

// Middleware للـ updateMany (إذا كان ضرورياً)
projectSchema.pre('updateMany', async function(next) {
    const update = this.getUpdate();
    
    if (update.$push && update.$push.estimatedCosts) {
        // updateMany يصعب حسابه لأنه يؤثر على عدة مشاريع
        // يمكنك تخطيه أو تنفيذ منطق آخر حسب الحاجة
        console.warn('updateMany with $push on estimatedCosts may not update currentValue correctly');
    }
    
    next();
});

projectSchema.plugin(mongoosePaginate);
/* =======================
   Indexes
======================= */
projectSchema.index({ name: "text", code: "text", location: "text" });
projectSchema.index({ contractingParty: 1 });
projectSchema.index({ isDeleted: 1 });
projectSchema.index({ contractingParty: 1, isDeleted: 1 });


export default mongoose.models.Project || mongoose.model("Project", projectSchema);
