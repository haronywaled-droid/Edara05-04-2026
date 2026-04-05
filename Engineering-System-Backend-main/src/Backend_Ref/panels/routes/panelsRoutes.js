import express from 'express';
import * as panelsController from '../controllers/panelsController.js';
import { upload } from '../../../middleware/upload.js';

const router = express.Router();

// Create a new panel
router.post('/', upload.any(), panelsController.createPanel);

// Get all panels
router.get('/', panelsController.getAllPanels);

// Get panel by ID
router.get('/:id', panelsController.getPanelById);

// Update panel by ID
router.put('/:id', upload.any(), panelsController.updatePanel);

export default router;