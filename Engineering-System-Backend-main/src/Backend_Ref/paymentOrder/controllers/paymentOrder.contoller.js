import { AppError } from "../../../utils/AppError.js";
import { catchAsync } from "../../../utils/catchAsync.js";
import ProtocolModel from "../../protocol/models/Protocol.model.js";
import ProjectModel from "../../project/models/Project.model.js";
import paymentOrderModel from "../models/paymentOrder.model.js";

export const createPaymentOrder = catchAsync(async (req, res, next) => {
    try {
        const curentUser = req.user;
        const protocolId = req.body.protocol;
        const protocol = await ProtocolModel.findById(protocolId);
        if (!protocol || protocol.isDeleted) return next(new AppError("لا يوجد بروتوكل", 404));

        const data = { ...req.body };
        console.log(req.body);
        console.log(req.files);
        if (req.files?.file?.[0]) {
            const file = req.files.file[0];
            data.file = file.relativePath;
        }

        const paymentOrder = await paymentOrderModel.create({
            ...data,
            createdBy: curentUser._id
        });
        res.json({ success: true, data: paymentOrder });
    } catch (error) {
        return next(new AppError(error.message, 500));
    }
});

export const updatePaymentOrder = catchAsync(async (req, res, next) => {
    try {
        console.log(req.body);
        const { id } = req.params;
        const updates = { ...req.body };
        if (req.files?.file?.[0]) {
            const file = req.files.file[0];
            updates.file = file.relativePath;
        }
        const updated = await paymentOrderModel.findByIdAndUpdate(id, updates, { new: true, runValidators: true });
        res.json({ success: true, data: updated });
    } catch (error) {
        return next(new AppError(error.message, 500));
    }
});

export const hardDeletePaymentOrder = catchAsync(async (req, res, next) => {
    try {
        const { id } = req.params;
        const deleted = await paymentOrderModel.findByIdAndDelete(id);
        res.json({ success: true, data: deleted });
    } catch (error) {
        return next(new AppError(error.message, 500));
    }
});

export const getPaymentOrders = catchAsync(async (req, res, next) => {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const search = req.query.search || "";
    const sortBy = req.query.sortBy || "createdAt";
    const sortOrder = req.query.sortOrder || "desc";

    const query = { isDeleted: false };

    // Add search functionality
    if (search) {
        query.$or = [
            { number: { $regex: search, $options: 'i' } },
        ];
    }

    if (req.organizationalUnitFilter) {
        query.organizationalUnit = req.organizationalUnitFilter;
    }

    const options = {
        page,
        limit,
        sort: { [sortBy]: sortOrder === "desc" ? -1 : 1 },
        populate: [
            { path: 'protocol', select: 'protocolNumber project', populate: { path: 'project', select: 'name' } },
            { path: 'createdBy', select: 'fullNameArabic' }
        ]
    };

    const paymentOrders = await paymentOrderModel.paginate(query, options);

    res.status(200).json({
        success: true,
        data: paymentOrders.docs,
        total: paymentOrders.totalDocs,
        limit: paymentOrders.limit,
        page: paymentOrders.page,
        totalPages: paymentOrders.totalPages,
    });
});
