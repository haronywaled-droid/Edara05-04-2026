
import { AppError } from "../../../utils/AppError.js";
import { catchAsync } from "../../../utils/catchAsync.js";
import ProjectFinancialTransferModel from "../models/projectFinancialTransfer.model.js";
import ProjectModel from "../../project/models/project.model.js";
import { deleteFiles } from "../../../utils/deleteFiles.js";

// Create ProjectFinancialTransfer
export const createProjectFinancialTransfer = catchAsync(async (req, res, next) => {
  const { from_project, to_project, amount_of_transaction } = req.body;
  const transfer_file = req.file ? req.file.filename : null;

  if (!from_project || !to_project || !amount_of_transaction) {
    return next(new AppError("Please provide from_project, to_project, and amount_of_transaction", 400));
  }

  if (from_project === to_project) {
    return next(new AppError("Cannot transfer money to the same project", 400));
  }

  // Validate that transfer amount doesn't exceed the source project's current value
  const fromProject = await ProjectModel.findById(from_project);
  if (!fromProject) {
    return next(new AppError("Source project not found", 404));
  }

  const transferAmount = Number(amount_of_transaction);
  if (transferAmount <= 0) {
    return next(new AppError("Transfer amount must be greater than zero", 400));
  }

  if (transferAmount > fromProject.currentValue) {
    return next(new AppError(`Transfer amount (${transferAmount}) exceeds the available balance of the source project (${fromProject.currentValue})`, 400));
  }

  const transfer = await ProjectFinancialTransferModel.create({
    from_project,
    to_project,
    amount_of_transaction: transferAmount,
    transfer_file,
  });

  // Update project current values
  await ProjectModel.findByIdAndUpdate(from_project, { $inc: { currentValue: -transferAmount } });
  await ProjectModel.findByIdAndUpdate(to_project, { $inc: { currentValue: transferAmount } });

  res.status(201).json({ success: true, data: transfer });
});

// Get all ProjectFinancialTransfers
export const getAllProjectFinancialTransfers = catchAsync(async (req, res, next) => {
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 10;
  const query = { };

  const options = {
    page,
    limit,
    sort: { createdAt: -1 },
    populate: [
        { path: 'from_project', select: 'name' },
        { path: 'to_project', select: 'name' },
    ],
    lean: true,
  };

  const transfers = await ProjectFinancialTransferModel.paginate(query, options);

  res.status(200).json({
    success: true,
    data: transfers.docs,
    total: transfers.totalDocs,
    limit: transfers.limit,
    page: transfers.page,
    totalPages: transfers.totalPages,
  });
});

// Confirm ProjectFinancialTransfer
export const confirmProjectFinancialTransfer = catchAsync(async (req, res, next) => {
    const { id } = req.params;

    const transfer = await ProjectFinancialTransferModel.findById(id);

    if (!transfer) {
        return next(new AppError("Transfer not found", 404));
    }

    if (transfer.confirmed) {
        return next(new AppError("Transfer already confirmed", 400));
    }

    transfer.confirmed = true;
    transfer.date_of_confirmation = Date.now();
    await transfer.save();

    res.status(200).json({ success: true, data: transfer });
});
