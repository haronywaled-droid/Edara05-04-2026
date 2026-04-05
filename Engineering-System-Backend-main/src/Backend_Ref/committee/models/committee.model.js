import mongoose from "mongoose";
import mongoosePaginate from "mongoose-paginate-v2";

const CommitteeSchema = new mongoose.Schema({
    /* =======================
    Basic Info
    ======================= */
    رقم_اللجنة: {
        type: String,
        required: true,
        unique: true,
    },
    تاريخ_التشكيل: {
        type: Date,
        required: true,
    },
    حالة: {
        type: String,
        enum: ['معتمدة', 'جاري', 'مكتملة', 'ملغية'],
        default: 'معتمدة',
    },

    /* =======================
    Relations
    ======================= */
    contract: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Contract",
        required: false, // Allow null for general committees
        index: true,
    },

    /* =======================
    Additional Info
    ======================= */
    members: [{
        type: String,
    }],
    notes: {
        type: String,
    },

    isDeleted: {
        type: Boolean,
        default: false,
    },
}, {
    timestamps: true,
});

CommitteeSchema.plugin(mongoosePaginate);

export default mongoose.model('Committee', CommitteeSchema);