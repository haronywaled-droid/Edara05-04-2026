import express from "express";
import { protect } from "../../../middleware/auth.middleware.js";
import {
  getOfficeTasks,
  createOfficeTask,
  assignEmployee,
  assignAllEmployees,
  updateOfficeTask,
  getManagerTasks,
  getAssignedTasks,
  getOfficeEmployees,
  createTaskAssignment,
  getOfficeTaskById,
  deleteOfficeTask,
} from "../controllers/officeTask.controller.js";

const router = express.Router();

router.get("/", protect, getOfficeTasks);
router.get("/manager", protect, getManagerTasks);
router.get("/assigned", protect, getAssignedTasks);
router.get("/employees", protect, getOfficeEmployees);
router.post("/", protect, createOfficeTask);
router.post("/task-assignments", protect, createTaskAssignment);
router.patch("/:id/assign", protect, assignEmployee);
router.patch("/:id/assign-all", protect, assignAllEmployees);
router.get("/:id", protect, getOfficeTaskById);
router.patch("/:id", protect, updateOfficeTask);
router.delete("/:id", protect, deleteOfficeTask);

export default router;
