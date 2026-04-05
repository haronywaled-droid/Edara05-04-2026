import express from 'express';
import * as bulkImportController from '../controllers/bulkImportController.js';
import { upload } from '../../../middleware/upload.js';

const router = express.Router();

// Download template
router.get('/:model/template', bulkImportController.downloadTemplate);

// Bulk import
router.post('/:model/bulk', upload.single('file'), bulkImportController.bulkImport);

export default router;