import express from "express";
import { protect } from "../../../middleware/auth.middleware.js";
import {
  listCompanies,
  getCompanyById,
  createCompany,
  updateCompany,
  deleteCompany,
} from "../controllers/company.controller.js";

const router = express.Router();

router.use(protect);

router.route("/")
  .get(listCompanies)
  .post(createCompany);

router.route("/:id")
  .get(getCompanyById)
  .patch(updateCompany)
  .delete(deleteCompany);

export default router;

