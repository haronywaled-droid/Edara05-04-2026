import express from 'express';
import {
    createIncomingLetter,
    getAllIncomingLetters,
    getIncomingLetterById,
    updateIncomingLetter,
    deleteIncomingLetter,
    exportIncomingLettersToExcel,
} from "../controllers/incomingLetterController.js";
import { upload } from '../../../middleware/upload.js';

const router = express.Router();

router.get('/export', exportIncomingLettersToExcel);

router.route("/")
    .post(upload.array('attachments'), createIncomingLetter)
    .get(getAllIncomingLetters);

router.route("/:id")
    .get(getIncomingLetterById)
    .put(upload.array('attachments'), updateIncomingLetter)
    .delete(deleteIncomingLetter);

export default router;
