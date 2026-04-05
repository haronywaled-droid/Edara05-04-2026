import { AppError } from "../../../utils/AppError.js";
import { catchAsync } from "../../../utils/catchAsync.js";
import extractAdvanceModel from "../models/extractAdvance.model.js";

export const resolveExtractAdvanceStepPermission = catchAsync(async (req, res, next) => {
  const extractAdvance = await extractAdvanceModel.findById(req.params.id);
  if (!extractAdvance || extractAdvance.isDeleted) {
    return next(new AppError("Extract advance not found", 404));
  }

  const permissionByStatus = {
    REVIEW: "extractAdvances:step:REVIEW",
    TECHNICAL: "extractAdvances:step:TECHNICAL",
    GENERAL: "extractAdvances:step:GENERAL",
    SENT: "extractAdvances:step:SENT",
  };

  const requiredPermission = permissionByStatus[extractAdvance.status];
  if (!requiredPermission) {
    return next(new AppError("Invalid extract advance status", 400));
  }

  req.requiredPermission = requiredPermission;
  req.extractAdvance = extractAdvance;
  next();
});
