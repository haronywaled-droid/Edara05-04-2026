import express from "express";
import {
    getCommitteesOptions,
    createCommittee,
    getCommittees,
    getCommittee,
    updateCommittee,
    deleteCommittee
} from "../controllers/committee.controller.js";
import { protect, restrictTo } from "../../../middleware/auth.middleware.js";

const router = express.Router();

// All routes require authentication
router.use(protect);

// Get committees options (with optional contract filter)
router.get('/options', getCommitteesOptions);

// CRUD operations
router
    .route('/')
    .get(getCommittees)
    .post(restrictTo('SUPER_ADMIN', 'ADMIN'), createCommittee);

router
    .route('/:id')
    .get(getCommittee)
    .patch(restrictTo('SUPER_ADMIN', 'ADMIN'), updateCommittee)
    .delete(restrictTo('SUPER_ADMIN', 'ADMIN'), deleteCommittee);

export default router;