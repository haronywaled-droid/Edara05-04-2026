import express from "express";
import { protect } from "../../../middleware/auth.middleware.js";
import {
  createOfficeRecord,
  deleteOfficeRecord,
  getOfficeRecordById,
  listOfficeRecords,
  updateOfficeRecord,
  upsertByPageProject,
} from "../controllers/officeRecord.controller.js";

const router = express.Router();

router.use(protect);

router.route("/")
  .get(listOfficeRecords)
  .post(createOfficeRecord);

router.post("/upsert-by-page-project", upsertByPageProject);

router.route("/:id")
  .get(getOfficeRecordById)
  .patch(updateOfficeRecord)
  .delete(deleteOfficeRecord);

export default router;
