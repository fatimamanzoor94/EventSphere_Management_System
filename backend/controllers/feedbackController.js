const mongoose = require("mongoose");
const validator = require("validator");

const Feedback = require("../models/Feedback");
const SupportTicket = require("../models/SupportTicket");
const User = require("../models/User");
const { createNotification } = require("../utils/notify");
const { logActivity } = require("../utils/activity");
const { createTicketWithRetry } = require("../utils/ticketNumber");
const {
    formatCsvDateTime,
    resolveExportFormat,
    sendCsv
} = require("../utils/csv");
const {
    addSheet,
    createWorkbook,
    sendWorkbook
} = require("../utils/excel");

const isValidId = (id) => mongoose.Types.ObjectId.isValid(String(id || ""));
const FEEDBACK_STATUSES = ["New", "Reviewed", "Archived"];

const parseDate = (value, endOfDay = false) => {
    if (value === undefined || value === null || value === "") return undefined;
    const raw = String(value).trim();
    const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (match) {
        const year = Number(match[1]);
        const month = Number(match[2]);
        const day = Number(match[3]);
        const date = new Date(year, month - 1, day);
        if (
            Number.isNaN(date.getTime()) ||
            date.getFullYear() !== year ||
            date.getMonth() !== month - 1 ||
            date.getDate() !== day
        ) {
            return null;
        }
        if (endOfDay) date.setHours(23, 59, 59, 999);
        else date.setHours(0, 0, 0, 0);
        return date;
    }
    const date = new Date(raw);
    if (Number.isNaN(date.getTime())) return null;
    return date;
};

const escapeRegex = (value = "") => String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// ============================================
// FEEDBACK (public or authenticated)
// ============================================

const createFeedback = async (req, res, next) => {
    try {
        const rating = Number(req.body.rating);
        const comment = typeof req.body.comment === "string" ? req.body.comment.trim() : "";

        if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
            return res.status(400).json({
                success: false,
                message: "Rating must be an integer between 1 and 5."
            });
        }

        if (!comment) {
            return res.status(400).json({
                success: false,
                message: "A comment is required."
            });
        }

        const isAnonymous =
            req.body.isAnonymous === true || req.body.isAnonymous === "true";

        let name = "";
        let email = "";

        if (req.user) {
            // Authenticated identity always wins; client-sent values are ignored.
            name = String(req.user.fullName || "").trim().slice(0, 120);
            email = String(req.user.email || "").trim().toLowerCase().slice(0, 254);
        } else if (!isAnonymous) {
            const submittedName =
                typeof req.body.name === "string" ? req.body.name.trim() : "";
            const submittedEmail =
                typeof req.body.email === "string"
                    ? req.body.email.trim().toLowerCase()
                    : "";

            if (submittedName.length < 2) {
                return res.status(400).json({
                    success: false,
                    message: "Full name must be at least 2 characters long."
                });
            }

            if (!submittedEmail || !validator.isEmail(submittedEmail)) {
                return res.status(400).json({
                    success: false,
                    message: "Please provide a valid email address."
                });
            }

            name = submittedName.slice(0, 120);
            email = submittedEmail.slice(0, 254);
        }

        let expoId = null;

        if (req.body.expo) {
            if (!isValidId(req.body.expo)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid Expo ID."
                });
            }
            expoId = req.body.expo;
        }

        const feedback = await Feedback.create({
            user: req.user?._id || null,
            expo: expoId,
            role: req.user?.role || "Guest",
            name,
            email,
            isAnonymous,
            rating,
            comment: comment.slice(0, 2000)
        });

        const admins = await User.find({ role: "Admin", isActive: true }).select("_id");

        await Promise.all(
            admins.map((admin) =>
                createNotification({
                    recipient: admin._id,
                    type: "System",
                    title: "New feedback received",
                    message: `${feedback.role} submitted a ${rating}-star review.`,
                    data: { feedbackId: feedback._id }
                })
            )
        );

        return res.status(201).json({
            success: true,
            message: "Thank you for your feedback.",
            feedback
        });
    } catch (error) {
        next(error);
    }
};

// ============================================
// ADMIN FEEDBACK MANAGEMENT
// ============================================

const resolveFeedbackListQuery = (req, res, { withPagination = true } = {}) => {
    const page = withPagination ? Math.max(parseInt(req.query.page, 10) || 1, 1) : 1;
    const limit = withPagination
        ? Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100)
        : 100;
    const skip = withPagination ? (page - 1) * limit : 0;

    const filter = {};

    if (req.query.status) {
        const status = String(req.query.status);
        if (!FEEDBACK_STATUSES.includes(status)) {
            res.status(400).json({ success: false, message: "Invalid status filter." });
            return null;
        }
        filter.status = status;
    }

    if (req.query.rating !== undefined && req.query.rating !== "") {
        const rating = Number(req.query.rating);
        if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
            res.status(400).json({ success: false, message: "Invalid rating filter." });
            return null;
        }
        filter.rating = rating;
    }

    if (req.query.expoId) {
        const expoId = String(req.query.expoId);
        if (!isValidId(expoId)) {
            res.status(400).json({ success: false, message: "Invalid expo filter." });
            return null;
        }
        filter.expo = expoId;
    }

    const from = parseDate(req.query.from, false);
    const to = parseDate(req.query.to, true);
    if (req.query.from && !from) {
        res.status(400).json({ success: false, message: "Invalid from date." });
        return null;
    }
    if (req.query.to && !to) {
        res.status(400).json({ success: false, message: "Invalid to date." });
        return null;
    }
    if (from && to && from > to) {
        res.status(400).json({ success: false, message: "From date must be before to date." });
        return null;
    }
    if (from || to) {
        filter.createdAt = {};
        if (from) filter.createdAt.$gte = from;
        if (to) filter.createdAt.$lte = to;
    }

    if (req.query.search) {
        const term = String(req.query.search).trim().slice(0, 100);
        if (term) {
            filter.comment = new RegExp(escapeRegex(term), "i");
        }
    }

    return { page, limit, skip, filter };
};

const getAllFeedback = async (req, res, next) => {
    try {
        const resolved = resolveFeedbackListQuery(req, res, { withPagination: true });
        if (!resolved) return;

        const { page, limit, skip, filter } = resolved;

        let [feedback, total, aggregateResult] = await Promise.all([
            Feedback.find(filter)
                .populate("user", "fullName role email")
                .populate("expo", "title")
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit),
            Feedback.countDocuments(filter),
            Feedback.aggregate([
                {
                    $facet: {
                        overall: [
                            {
                                $group: {
                                    _id: null,
                                    averageRating: { $avg: "$rating" },
                                    totalReviews: { $sum: 1 }
                                }
                            }
                        ],
                        byStatus: [{ $group: { _id: "$status", count: { $sum: 1 } } }],
                        byRating: [{ $group: { _id: "$rating", count: { $sum: 1 } } }]
                    }
                }
            ])
        ]);

        const facet = aggregateResult?.[0] || {};
        const overall =
            facet.overall?.[0] ||
            (facet.averageRating !== undefined || facet.totalReviews !== undefined
                ? facet
                : { averageRating: 0, totalReviews: 0 });

        const statusCounts = { New: 0, Reviewed: 0, Archived: 0 };
        for (const row of Array.isArray(facet.byStatus) ? facet.byStatus : []) {
            if (row && Object.prototype.hasOwnProperty.call(statusCounts, row._id)) {
                statusCounts[row._id] = Number(row.count) || 0;
            }
        }

        const ratingCounts = new Map(
            (Array.isArray(facet.byRating) ? facet.byRating : []).map((row) => [
                Number(row._id),
                Number(row.count) || 0
            ])
        );
        const distribution = [1, 2, 3, 4, 5].map((rating) => ({
            rating,
            count: ratingCounts.get(rating) || 0
        }));

        const summary = {
            averageRating: Number(overall.averageRating) || 0,
            totalReviews: Number(overall.totalReviews) || 0,
            new: statusCounts.New,
            reviewed: statusCounts.Reviewed,
            archived: statusCounts.Archived,
            newCount: statusCounts.New,
            reviewedCount: statusCounts.Reviewed,
            archivedCount: statusCounts.Archived,
            statusCounts,
            counts: statusCounts,
            distribution
        };

        feedback = feedback.map((entry) => {
            const item = entry.toObject();
            const anonymous = Boolean(item.isAnonymous);
            const linkedName = item.user?.fullName || "";
            const linkedEmail = item.user?.email || "";

            item.displayName = anonymous
                ? "Anonymous"
                : linkedName || item.name || "Anonymous";
            item.displayEmail = anonymous
                ? ""
                : linkedEmail || item.email || "";

            if (anonymous) {
                item.name = "";
                item.email = "";
                if (item.user?._id) {
                    // Keep the internal account link without exposing identity.
                    item.user = { _id: item.user._id };
                }
            }

            return item;
        });

        return res.status(200).json({
            success: true,
            total,
            summary,
            counts: statusCounts,
            distribution,
            pagination: {
                currentPage: page,
                limit,
                totalPages: Math.ceil(total / limit)
            },
            feedback
        });
    } catch (error) {
        next(error);
    }
};

const FEEDBACK_EXPORT_HEADERS = [
    "Submitted",
    "User",
    "Email",
    "Role",
    "Expo",
    "Rating",
    "Comment",
    "Status",
    "Response"
];

const feedbackExportColumns = () => [
    {
        header: "Submitted",
        value: (row) => row.createdAt || null,
        format: "datetime",
        minWidth: 22,
        maxWidth: 26
    },
    { header: "User", value: (row) => row.displayName, minWidth: 18, maxWidth: 30 },
    { header: "Email", value: (row) => row.displayEmail || "—", minWidth: 24, maxWidth: 36 },
    { header: "Role", value: (row) => row.role, minWidth: 10, maxWidth: 14 },
    { header: "Expo", value: (row) => row.expoTitle, minWidth: 20, maxWidth: 36 },
    { header: "Rating", value: (row) => row.rating, format: "integer", minWidth: 9, maxWidth: 10 },
    {
        header: "Comment",
        value: (row) => row.comment,
        wrap: true,
        minWidth: 40,
        maxWidth: 64
    },
    { header: "Status", value: (row) => row.status, minWidth: 10, maxWidth: 14 },
    {
        header: "Response",
        value: (row) => row.response,
        wrap: true,
        minWidth: 28,
        maxWidth: 52
    }
];

const mapFeedbackForExport = (entry) => {
    const item = typeof entry.toObject === "function" ? entry.toObject() : entry;
    const anonymous = Boolean(item.isAnonymous);
    const linkedUser = item.user && typeof item.user === "object" ? item.user : null;
    const linkedName = linkedUser?.fullName || "";
    const linkedEmail = linkedUser?.email || "";
    const linkedRole = linkedUser?.role || "";
    const linkedExpo = item.expo && typeof item.expo === "object" ? item.expo : null;

    return {
        createdAt: item.createdAt || null,
        displayName: anonymous ? "Anonymous" : linkedName || item.name || "Anonymous",
        displayEmail: anonymous ? "" : linkedEmail || item.email || "",
        role: linkedRole || item.role || "Guest",
        expoTitle: linkedExpo?.title || "General feedback",
        rating: Number(item.rating) || 0,
        comment: item.comment || "",
        status: item.status || "New",
        response: item.response || ""
    };
};

const exportFeedback = async (req, res, next) => {
    try {
        const format = resolveExportFormat(req.query.format);
        if (!format) {
            return res.status(400).json({
                success: false,
                message: "Invalid export format. Use xlsx or csv."
            });
        }

        const resolved = resolveFeedbackListQuery(req, res, { withPagination: false });
        if (!resolved) return;

        const items = await Feedback.find(resolved.filter)
            .populate("user", "fullName role email")
            .populate("expo", "title")
            .sort({ createdAt: -1 })
            .lean();

        const rows = items.map(mapFeedbackForExport);
        const stamp = new Date().toISOString().slice(0, 10);
        const filenameBase = `feedback-export-${stamp}`;

        if (format === "csv") {
            const csvRows = rows.map((row) => [
                formatCsvDateTime(row.createdAt, "—"),
                row.displayName,
                row.displayEmail || "—",
                row.role,
                row.expoTitle,
                row.rating,
                row.comment || "—",
                row.status,
                row.response || "—"
            ]);
            return sendCsv(res, filenameBase, FEEDBACK_EXPORT_HEADERS, csvRows);
        }

        const workbook = createWorkbook();
        addSheet(workbook, {
            name: "Feedback",
            title: "EventSphere Feedback Export",
            columns: feedbackExportColumns(),
            rows,
            emptyText: "No feedback matches the current filters."
        });
        return await sendWorkbook(res, workbook, filenameBase);
    } catch (error) {
        next(error);
    }
};

const reviewFeedback = async (req, res, next) => {
    try {
        if (!isValidId(req.params.id)) {
            return res.status(400).json({ success: false, message: "Invalid feedback ID." });
        }

        if (!FEEDBACK_STATUSES.includes(req.body.status)) {
            return res.status(400).json({ success: false, message: "Status must be New, Reviewed or Archived." });
        }

        const response = typeof req.body.response === "string" ? req.body.response.trim().slice(0, 2000) : undefined;
        const updates = { status: req.body.status, reviewedBy: req.user._id };
        if (response !== undefined) updates.response = response;

        const feedback = await Feedback.findByIdAndUpdate(
            req.params.id,
            { $set: updates },
            { new: true, runValidators: true }
        );

        if (!feedback) {
            return res.status(404).json({ success: false, message: "Feedback not found." });
        }

        await logActivity(req, {
            action: "FEEDBACK_REVIEWED",
            entityType: "Feedback",
            entityId: feedback._id,
            description: `Feedback marked ${feedback.status}`
        });

        return res.status(200).json({ success: true, message: "Feedback updated.", feedback });
    } catch (error) {
        next(error);
    }
};

const bulkReviewFeedback = async (req, res, next) => {
    try {
        const status = String(req.body?.status || "");
        if (!FEEDBACK_STATUSES.includes(status)) {
            return res.status(400).json({ success: false, message: "Status must be New, Reviewed or Archived." });
        }

        const rawIds = Array.isArray(req.body?.feedbackIds) ? req.body.feedbackIds : [];
        const feedbackIds = [...new Set(rawIds.map((id) => String(id)).filter(Boolean))];
        if (feedbackIds.length === 0) {
            return res.status(400).json({ success: false, message: "Select at least one feedback item." });
        }
        if (feedbackIds.length > 100) {
            return res.status(400).json({ success: false, message: "You can update up to 100 feedback items at a time." });
        }
        const invalidId = feedbackIds.find((id) => !isValidId(id));
        if (invalidId) {
            return res.status(400).json({ success: false, message: "One or more feedback IDs are invalid." });
        }

        const response = typeof req.body?.response === "string" ? req.body.response.trim().slice(0, 2000) : undefined;
        const items = await Feedback.find({ _id: { $in: feedbackIds } }).select("_id status");
        const byId = new Map(items.map((item) => [String(item._id), item]));
        const results = { updated: [], skipped: [], errors: [] };

        for (const id of feedbackIds) {
            const item = byId.get(id);
            if (!item) {
                results.errors.push({ id, message: "Feedback not found." });
                continue;
            }
            if (item.status === status && response === undefined) {
                results.skipped.push({ id, message: `Feedback is already ${status}.` });
                continue;
            }

            item.status = status;
            item.reviewedBy = req.user._id;
            if (response !== undefined) item.response = response;
            await item.save();
            results.updated.push({ id, status: item.status });
        }

        if (results.updated.length > 0) {
            await logActivity(req, {
                action: "FEEDBACK_REVIEWED",
                entityType: "Feedback",
                entityId: "bulk",
                description: `Bulk marked ${results.updated.length} feedback item(s) as ${status}`,
                metadata: { feedbackIds: results.updated.map((x) => x.id), status, responseProvided: response !== undefined }
            });
        }

        return res.status(200).json({
            success: true,
            message: `Updated ${results.updated.length} feedback item(s).`,
            ...results
        });
    } catch (error) {
        next(error);
    }
};

// ============================================
// SUPPORT TICKETS
// ============================================

const createTicket = async (req, res, next) => {
    try {
        const subject = String(req.body.subject || "").trim();
        const description = String(req.body.description || "").trim();

        const ticket = await createTicketWithRetry(SupportTicket, {
            user: req.user._id,
            subject: subject.slice(0, 100),
            description: description.slice(0, 1000),
            category: req.body.category || "Other",
            priority: req.body.priority || "Medium"
        });

        const admins = await User.find({ role: "Admin", isActive: true }).select("_id");

        await Promise.all(
            admins.map((admin) =>
                createNotification({
                    recipient: admin._id,
                    type: "System",
                    title: "New support ticket",
                    message: `${req.user.fullName}: ${ticket.subject}`,
                    data: { ticketId: ticket._id }
                })
            )
        );

        return res.status(201).json({
            success: true,
            message: "Support ticket created.",
            ticket
        });
    } catch (error) {
        console.error("Create support ticket error:", {
            message: error?.message,
            code: error?.code,
            keyPattern: error?.keyPattern,
            keyValue: error?.keyValue
        });
        return res.status(error?.statusCode || 500).json({
            success: false,
            message: "Could not create the ticket. Please try again."
        });
    }
};

const getMyTickets = async (req, res, next) => {
    try {
        const tickets = await SupportTicket.find({ user: req.user._id })
            .sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            count: tickets.length,
            tickets
        });
    } catch (error) {
        next(error);
    }
};

const getAllTickets = async (req, res, next) => {
    try {
        const filter = {};

        if (req.query.status) {
            filter.status = String(req.query.status).slice(0, 40);
        }

        const tickets = await SupportTicket.find(filter)
            .populate("user", "fullName email role")
            .populate("assignedTo", "fullName")
            .sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            count: tickets.length,
            tickets
        });
    } catch (error) {
        next(error);
    }
};

const getTicketById = async (req, res, next) => {
    try {
        if (!isValidId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid ticket ID."
            });
        }

        const ticket = await SupportTicket.findById(req.params.id)
            .populate("user", "fullName email role")
            .populate("responses.user", "fullName role");

        if (!ticket) {
            return res.status(404).json({
                success: false,
                message: "Ticket not found."
            });
        }

        const isOwner = String(ticket.user._id) === String(req.user._id);

        if (!isOwner && req.user.role !== "Admin") {
            return res.status(403).json({
                success: false,
                message: "You are not authorized to view this ticket."
            });
        }

        return res.status(200).json({
            success: true,
            ticket
        });
    } catch (error) {
        next(error);
    }
};

const addTicketResponse = async (req, res, next) => {
    try {
        const message = String(req.body.message || "").trim();

        if (!message) {
            return res.status(400).json({
                success: false,
                message: "A response message is required."
            });
        }

        if (!isValidId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid ticket ID."
            });
        }

        const ticket = await SupportTicket.findById(req.params.id);

        if (!ticket) {
            return res.status(404).json({
                success: false,
                message: "Ticket not found."
            });
        }

        const isOwner = String(ticket.user) === String(req.user._id);

        if (!isOwner && req.user.role !== "Admin") {
            return res.status(403).json({
                success: false,
                message: "You are not authorized to respond to this ticket."
            });
        }

        ticket.responses.push({
            user: req.user._id,
            message: message.slice(0, 2000),
            createdAt: new Date()
        });

        if (!isOwner && ticket.status === "Open") {
            ticket.status = "In Progress";
        }

        await ticket.save();

        // Notify the other side of the conversation.
        const recipient = isOwner ? null : ticket.user;

        if (recipient) {
            await createNotification({
                recipient,
                type: "System",
                title: "Support ticket updated",
                message: `An administrator responded to "${ticket.subject}".`,
                data: { ticketId: ticket._id }
            });
        }

        return res.status(200).json({
            success: true,
            message: "Response added.",
            ticket
        });
    } catch (error) {
        next(error);
    }
};

const updateTicketStatus = async (req, res, next) => {
    try {
        if (!["Open", "In Progress", "Resolved", "Closed"].includes(req.body.status)) {
            return res.status(400).json({
                success: false,
                message: "Invalid ticket status."
            });
        }

        const ticket = await SupportTicket.findByIdAndUpdate(
            req.params.id,
            {
                $set: {
                    status: req.body.status,
                    assignedTo: req.body.assignedTo || req.user._id,
                    resolvedAt:
                        ["Resolved", "Closed"].includes(req.body.status)
                            ? new Date()
                            : null
                }
            },
            { new: true, runValidators: true }
        );

        if (!ticket) {
            return res.status(404).json({
                success: false,
                message: "Ticket not found."
            });
        }

        await createNotification({
            recipient: ticket.user,
            type: "System",
            title: "Support ticket status changed",
            message: `Your ticket is now ${ticket.status}.`,
            data: { ticketId: ticket._id }
        });

        return res.status(200).json({
            success: true,
            message: "Ticket status updated.",
            ticket
        });
    } catch (error) {
        next(error);
    }
};

module.exports = {
    createFeedback,
    getAllFeedback,
    exportFeedback,
    reviewFeedback,
    bulkReviewFeedback,
    createTicket,
    getMyTickets,
    getAllTickets,
    getTicketById,
    addTicketResponse,
    updateTicketStatus
};
