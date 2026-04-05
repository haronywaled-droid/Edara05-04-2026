import mongoose from "mongoose";
import mongoosePaginate from "mongoose-paginate-v2";

const projectFinancialTransferSchema = new mongoose.Schema({
  from_project: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Project',
    required: true,
  },
  to_project: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Project',
    required: true,
  },
  date_of_transaction: {
    type: Date,
    default: Date.now,
  },
  date_of_confirmation: {
    type: Date,
  },
  amount_of_transaction: {
    type: Number,
    required: true,
  },
  transfer_file: {
    type: String,
    required: false,
  },
  confirmed: {
    type: Boolean,
    default: false,
  },
});

projectFinancialTransferSchema.plugin(mongoosePaginate);
export default mongoose.models.ProjectFinancialTransfer || mongoose.model("ProjectFinancialTransfer", projectFinancialTransferSchema);