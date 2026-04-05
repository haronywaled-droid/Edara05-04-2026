
import express from "express";
import { protect } from "../../../middleware/auth.middleware.js";
import { upload } from "../../../middleware/upload.js";
import {
  createProjectFinancialTransfer,
  getAllProjectFinancialTransfers,
  confirmProjectFinancialTransfer,
} from "../controllers/projectFinancialTransfer.controller.js";

const router = express.Router();

router.route("/").post(protect, upload.single("transfer_file"), createProjectFinancialTransfer);
router.route("/").get(protect, getAllProjectFinancialTransfers);
router.route("/confirm/:id").patch(protect, confirmProjectFinancialTransfer);

export default router;
