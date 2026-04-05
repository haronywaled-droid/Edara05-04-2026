import express from "express";
import rateLimit from "express-rate-limit";
import { getColumnSuggestions, getFilteredTableData } from "./controller.js";

const router = express.Router();

const suggestionRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) => {
    res.set("Retry-After", "2");
    res.status(429).json({ message: "Too many requests, please wait a moment" });
  },
});

router.get("/table/:columnName/suggestions", suggestionRateLimiter, getColumnSuggestions);
router.get("/table", getFilteredTableData);

export default router;
