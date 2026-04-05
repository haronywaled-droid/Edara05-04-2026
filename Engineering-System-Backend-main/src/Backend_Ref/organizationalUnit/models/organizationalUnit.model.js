import mongoose from "mongoose";

const organizationalUnitSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true
    },
    type: {
        type: String,
        enum: [
            "MAIN_UNIT",
            "SUB_UNIT",
            "DEPARTMENT",
        ],
        required: true
    },
    parent: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "OrganizationalUnit",
        default: null
    },
    path: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: "OrganizationalUnit",
        default: null
    }],
}, { timestamps: true });

// Check if model already exists before creating
const OrganizationalUnit = mongoose.models.OrganizationalUnit || 
    mongoose.model("OrganizationalUnit", organizationalUnitSchema);

export default OrganizationalUnit;