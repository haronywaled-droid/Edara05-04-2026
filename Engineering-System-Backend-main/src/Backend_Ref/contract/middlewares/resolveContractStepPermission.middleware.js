import { AppError } from "../../../utils/AppError.js";
import { catchAsync } from "../../../utils/catchAsync.js";
import contractModel from "../models/contract.model.js";

export const resolveContractStepPermission = catchAsync(async (req, res, next) => {
  const contract = await contractModel.findById(req.params.id);
  if (!contract || contract.isDeleted) {
    return next(new AppError("Contract not found", 404));
  }

  const permissionByStatus = {
    REVIEW: "contracts:step:REVIEW",
    TECHNICAL: "contracts:step:TECHNICAL",
    GENERAL: "contracts:step:GENERAL",
    SENT: "contracts:step:SENT",
  };

  const requiredPermission = permissionByStatus[contract.status];
  if (!requiredPermission) {
    return next(new AppError("Invalid contract status", 400));
  }

  req.requiredPermission = requiredPermission;
  req.contractEntity = contract;
  next();
});
