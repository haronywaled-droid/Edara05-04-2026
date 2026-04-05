import mongoose from "mongoose";
import mongoosePaginate from "mongoose-paginate-v2";

const fileSchema = new mongoose.Schema({
    fileName: { type: String, required: true },
    fileUrl: { type: String, required: true },
    uploadedAt: { type: Date, default: Date.now }
}, { _id: false });

export default fileSchema;