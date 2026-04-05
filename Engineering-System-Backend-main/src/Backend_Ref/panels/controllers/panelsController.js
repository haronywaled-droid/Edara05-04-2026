import Panel from '../models/panelsModel.js';
// Helper: find a file by fieldname in the multer array
const findFile = (files, fieldname) => {
  return files?.find((f) => f.fieldname === fieldname);
};

/**
 * Reuse the standard multer upload location used across the rest of the app.
 * Files already land in `/uploads/<timestamp>-<originalName>` via middleware,
 * so panels should persist that same public path instead of moving them into
 * a panels-specific subdirectory.
 */
const getUploadedFileInfo = (file) => {
  if (!file) return null;

  const relativePath = file.relativePath || `uploads/${file.filename}`;

  return {
    fileName: file.originalname,
    fileUrl: `/${relativePath.replaceAll('\\', '/')}`,
  };
};

// ------------------- CREATE PANEL (v1) -------------------
export const createPanel = async (req, res) => {
  try {
    console.log('--- CREATE PANEL ---');
    console.log('req.body:', req.body);
    console.log('req.files:', req.files);

    const { project, itemsCount, items } = req.body;

    // Validate required fields
    if (!project || !itemsCount || !items) {
      return res.status(400).json({ status: 'fail', message: 'Missing required fields' });
    }

    // Parse items (sent as JSON string)
    let parsedItems;
    try {
      parsedItems = JSON.parse(items);
    } catch (e) {
      return res.status(400).json({ status: 'fail', message: 'Invalid items format' });
    }

    if (!Array.isArray(parsedItems)) {
      return res.status(400).json({ status: 'fail', message: 'Items must be an array' });
    }

    // Step 1: Create panel without v1 data
    const newPanel = await Panel.create({
      project,
      itemsCount,
      v1: [], // will update after file metadata is mapped
      createdBy: req.user?._id,
    });

    // Step 2: Build v1 data and map uploaded files
    const v1Data = parsedItems.map((item, itemIndex) => {
      const itemFiles = [];

      for (let fileIndex = 0; fileIndex < (item.count || 1); fileIndex++) {
        const scanKey = `scan-${itemIndex}-${fileIndex}`;
        const zipKey = `zip-${itemIndex}-${fileIndex}`;

        const scanFile = findFile(req.files, scanKey);
        const zipFile = findFile(req.files, zipKey);

        const scanInfo = scanFile ? getUploadedFileInfo(scanFile) : null;
        const zipInfo = zipFile ? getUploadedFileInfo(zipFile) : null;

        itemFiles.push({ scan: scanInfo, zip: zipInfo });
      }

      return {
        title: item.title,
        count: item.count,
        files: itemFiles,
      };
    });

    // Step 3: Update panel with actual v1 data
    newPanel.v1 = v1Data;
    await newPanel.save();

    // Populate project field for response
    await newPanel.populate('project', 'name');

    res.status(201).json({ status: 'success', data: newPanel });
  } catch (error) {
    console.error('Panel creation error:', error);
    res.status(400).json({ status: 'fail', message: error.message });
  }
};

// ------------------- GET ALL PANELS -------------------
export const getAllPanels = async (req, res) => {
  try {
    const panels = await Panel.find({ isDeleted: false })
      .populate('project', 'name')
      .sort({ createdAt: -1 });

    res.status(200).json({ status: 'success', results: panels.length, data: panels });
  } catch (error) {
    console.error('Get all panels error:', error);
    res.status(500).json({ status: 'error', message: error.message });
  }
};

// ------------------- GET PANEL BY ID -------------------
export const getPanelById = async (req, res) => {
  try {
    const panel = await Panel.findById(req.params.id).populate('project', 'name');

    if (!panel || panel.isDeleted) {
      return res.status(404).json({ status: 'fail', message: 'Panel not found' });
    }

    res.status(200).json({ status: 'success', data: panel });
  } catch (error) {
    console.error('Get panel by ID error:', error);
    res.status(500).json({ status: 'error', message: error.message });
  }
};

// ------------------- UPDATE PANEL (add v2) -------------------
export const updatePanel = async (req, res) => {
  try {
    console.log('--- UPDATE PANEL ---');
    console.log('req.params:', req.params);
    console.log('req.body:', req.body);
    console.log('req.files:', req.files);

    const { id } = req.params;
    const { project, itemsCount, items } = req.body;

    const panel = await Panel.findById(id);
    if (!panel) {
      return res.status(404).json({ status: 'fail', message: 'Panel not found' });
    }

    const updates = {};
    if (project) updates.project = project;
    if (itemsCount) updates.itemsCount = itemsCount;

    // Process v2 items if provided
    if (items) {
      let parsedItems;
      try {
        parsedItems = JSON.parse(items);
      } catch (e) {
        return res.status(400).json({ status: 'fail', message: 'Invalid items format' });
      }

      if (Array.isArray(parsedItems)) {
        const v2Data = parsedItems.map((item, itemIndex) => {
          const itemFiles = [];

          for (let fileIndex = 0; fileIndex < (item.count || 1); fileIndex++) {
            const scanKey = `scan-${itemIndex}-${fileIndex}`;
            const zipKey = `zip-${itemIndex}-${fileIndex}`;

            const scanFile = findFile(req.files, scanKey);
            const zipFile = findFile(req.files, zipKey);

            const scanInfo = scanFile ? getUploadedFileInfo(scanFile) : null;
            const zipInfo = zipFile ? getUploadedFileInfo(zipFile) : null;

            itemFiles.push({ scan: scanInfo, zip: zipInfo });
          }

          return {
            title: item.title,
            count: item.count,
            files: itemFiles,
          };
        });

        // Append to existing v2 or create new array
        updates.v2 = panel.v2 ? [...panel.v2, ...v2Data] : v2Data;
      }
    }

    const updatedPanel = await Panel.findByIdAndUpdate(id, updates, {
      new: true,
      runValidators: true,
    }).populate('project', 'name');

    res.status(200).json({ status: 'success', data: updatedPanel });
  } catch (error) {
    console.error('Panel update error:', error);
    res.status(400).json({ status: 'fail', message: error.message });
  }
};

// ------------------- DELETE PANEL (soft delete) -------------------
export const deletePanel = async (req, res) => {
  try {
    const panel = await Panel.findByIdAndUpdate(
      req.params.id,
      { isDeleted: true },
      { new: true }
    );

    if (!panel) {
      return res.status(404).json({ status: 'fail', message: 'Panel not found' });
    }

    res.status(200).json({ status: 'success', data: null });
  } catch (error) {
    console.error('Delete panel error:', error);
    res.status(500).json({ status: 'error', message: error.message });
  }
};