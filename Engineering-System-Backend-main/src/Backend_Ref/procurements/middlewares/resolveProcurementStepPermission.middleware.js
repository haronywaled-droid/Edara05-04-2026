import { AppError } from "../../../utils/AppError.js";
import { catchAsync } from "../../../utils/catchAsync.js";
import procurementModel from "../models/procurement.model.js";

export const resolveProcurementStepPermission = catchAsync(async (req, res, next) => {
  const procurement = await procurementModel.findById(req.params.id);
  if (!procurement || procurement.isDeleted) {
    return next(new AppError("Procurement not found", 404));
  }

  const permissionByStatus = {
    REVIEW: "procurement:step:REVIEW",
    TECHNICAL: "procurement:step:TECHNICAL",
    GENERAL: "procurement:step:GENERAL",
    SENT: "procurement:step:SENT",
  };

  const requiredPermission = permissionByStatus[procurement.status];
  if (!requiredPermission) {
    return next(new AppError("Invalid procurement status", 400));
  }

  req.requiredPermission = requiredPermission;
  req.procurement = procurement;
  next();
});
