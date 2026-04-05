import mongoose from "mongoose";

const MaterialTypeSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        unique: true,
        trim: true
    },
    category: {
        type: String,
        enum: ['حديد', 'اسمنت', 'طوب', 'سيراميك', 'خرسانة', 'اخشاب', 'صحي', 'متنوع', 'custom'],
        default: 'custom'
    },
    isCustom: {
        type: Boolean,
        default: true
    },
    isDeleted: {
        type: Boolean,
        default: false
    },
    createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User"
    }
}, {
    timestamps: true
});

MaterialTypeSchema.index({ name: 1, isDeleted: 1 });

export default mongoose.model('MaterialType', MaterialTypeSchema);