import express from 'express';
import {
    createOutgoingLetter,
    getAllOutgoingLetters,
    getOutgoingLetterById,
    updateOutgoingLetter,
    deleteOutgoingLetter,
    exportOutgoingLettersToExcel,
} from '../controllers/outgoingLetterController.js';
import { upload } from '../../../middleware/upload.js';

const router = express.Router();

router.get('/export', exportOutgoingLettersToExcel);

router.route('/')
    .post(upload.fields([{ name: 'filePDF' }, { name: 'fileWord' }]), createOutgoingLetter)
    .get(getAllOutgoingLetters);

router.route('/:id')
    .get(getOutgoingLetterById)
    .put(upload.fields([{ name: 'filePDF' }, { name: 'fileWord' }]), updateOutgoingLetter)
    .delete(deleteOutgoingLetter);

export default router;
