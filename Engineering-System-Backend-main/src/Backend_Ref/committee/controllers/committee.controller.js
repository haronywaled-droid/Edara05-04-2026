import mongoose from "mongoose";
import { AppError } from "../../../utils/AppError.js";
import { catchAsync } from "../../../utils/catchAsync.js";
import logger from "../../../utils/logger.js";
import committeeModel from "../models/committee.model.js";

// Get committees options (optionally filtered by contract)
export const getCommitteesOptions = catchAsync(async (req, res, next) => {
    const { contractId, search } = req.query;

    const query = {
        isDeleted: false,
        حالة: { $in: ['معتمدة', 'جاري'] }
    };

    if (contractId) {
        query.contract = contractId;
    }

    // allow filtering by committee number text
    if (search) {
        query.رقم_اللجنة = { $regex: search, $options: 'i' };
    }

    const committees = await committeeModel.find(query)
        .populate('contract', 'contractNumber contractName')
        .sort({ تاريخ_التشكيل: -1 });

    const options = committees.map(committee => ({
        value: committee.رقم_اللجنة,
        label: `${committee.رقم_اللجنة} (${committee.حالة})`,
        data: committee
    }));

    res.json({ success: true, data: options });
});

// Create a committee
export const createCommittee = catchAsync(async (req, res, next) => {
    const data = { ...req.body };

    // Convert contract to ObjectId
    if (data.contract && typeof data.contract === 'string' && mongoose.Types.ObjectId.isValid(data.contract)) {
        data.contract = new mongoose.Types.ObjectId(data.contract);
    }

    const committee = await committeeModel.create(data);
    logger.info(`Committee created: ${committee._id}`);
    res.json({ success: true, data: committee });
});

// Get all committees
export const getCommittees = catchAsync(async (req, res, next) => {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const search = req.query.search || "";

    const query = { isDeleted: false };

    // Add search functionality
    if (search) {
        query.$or = [
            { رقم_اللجنة: { $regex: search, $options: 'i' } },
        ];
    }

    const options = {
        page,
        limit,
        sort: { createdAt: -1 },
        populate: [
            { path: 'contract', select: 'contractNumber contractName' }
        ]
    };

    const committees = await committeeModel.paginate(query, options);

    res.status(200).json({
        success: true,
        data: committees.docs,
        total: committees.totalDocs,
        limit: committees.limit,
        page: committees.page,
        totalPages: committees.totalPages,
    });
});

// Get specific committee
export const getCommittee = catchAsync(async (req, res, next) => {
    const committee = await committeeModel.findById(req.params.id)
        .populate('contract');

    if (!committee) return next(new AppError("Committee not found", 404));

    res.json({ success: true, data: committee });
});

// Update committee
export const updateCommittee = catchAsync(async (req, res, next) => {
    const { id } = req.params;
    const updates = { ...req.body };

    // Convert contract to ObjectId
    if (updates.contract && typeof updates.contract === 'string' && mongoose.Types.ObjectId.isValid(updates.contract)) {
        updates.contract = new mongoose.Types.ObjectId(updates.contract);
    }

    const committee = await committeeModel.findByIdAndUpdate(id, updates, {
        new: true,
        runValidators: true
    });

    if (!committee) return next(new AppError("Committee not found", 404));

    res.json({ success: true, data: committee });
});

// Delete committee (soft delete)
export const deleteCommittee = catchAsync(async (req, res, next) => {
    const { id } = req.params;

    const committee = await committeeModel.findByIdAndUpdate(id, {
        isDeleted: true
    }, { new: true });

    if (!committee) return next(new AppError("Committee not found", 404));

    res.json({ success: true, message: 'Committee deleted successfully' });
});