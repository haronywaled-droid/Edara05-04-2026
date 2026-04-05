import { AppError } from "../../../utils/AppError.js";
import { catchAsync } from "../../../utils/catchAsync.js";
import AuthenticationRequest from "../models/authenticationRequest.model.js";

export const resolveAuthenticationStepPermission = catchAsync(async (req, res, next) => {
  const request = await AuthenticationRequest.findById(req.params.id);
  if (!request) {
    return next(new AppError("Authentication request not found", 404));
  }

  const permissionByStatus = {
    REVIEW: "authenticationRequest:step:REVIEW",
    TECHNICAL: "authenticationRequest:step:TECHNICAL",
    GENERAL: "authenticationRequest:step:GENERAL",
    SENT: "authenticationRequest:step:SENT"
  };

  const requiredPermission = permissionByStatus[request.status];
  if (!requiredPermission) {
    return next(new AppError("Invalid request status", 400));
  }

  req.requiredPermission = requiredPermission;
  req.request = request;
  next();
});