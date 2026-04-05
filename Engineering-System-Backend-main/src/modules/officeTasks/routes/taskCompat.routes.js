import express from "express";
import { protect } from "../../../middleware/auth.middleware.js";
import {
  createTaskAssignment,
  getAssignedTasks,
  getManagerTasks,
  getOfficeEmployees,
} from "../controllers/officeTask.controller.js";

const router = express.Router();

router.get("/tasks", protect, getManagerTasks);
router.get("/tasks/assigned", protect, getAssignedTasks);
router.get("/employees", protect, getOfficeEmployees);
router.post("/task-assignments", protect, createTaskAssignment);

export default router;
