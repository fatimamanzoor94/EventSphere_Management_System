const mongoose = require("mongoose");
const validator = require("validator");

const Feedback = require("../models/Feedback");
const SupportTicket = require("../models/SupportTicket");
const User = require("../models/User");
const { createNotification } = require("../utils/notify");
const { logActivity } = require("../utils/activity");
const { createTicketWithRetry } = require("../utils/ticketNumber");

const isValidId = (id) => mongoose.Types.ObjectId.isValid(String(id || ""));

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

const getAllFeedback = async (req, res, next) => {
    try {
        const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
        const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);
        const skip = (page - 1) * limit;

        const filter = {};

        if (req.query.status) {
            filter.status = String(req.query.status).slice(0, 40);
        }

        if (req.query.rating) {
            filter.rating = Number(req.query.rating);
        }

        let [feedback, total, summary] = await Promise.all([
            Feedback.find(filter)
                .populate("user", "fullName role email")
                .populate("expo", "title")
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit),
            Feedback.countDocuments(filter),
            Feedback.aggregate([
                {
                    $group: {
                        _id: null,
                        averageRating: { $avg: "$rating" },
                        totalReviews: { $sum: 1 }
                    }
                }
            ])
        ]);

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
            summary: summary[0] || { averageRating: 0, totalReviews: 0 },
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

const reviewFeedback = async (req, res, next) => {
    try {
        if (!isValidId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid feedback ID."
            });
        }

        if (!["New", "Reviewed", "Archived"].includes(req.body.status)) {
            return res.status(400).json({
                success: false,
                message: "Status must be New, Reviewed or Archived."
            });
        }

        const feedback = await Feedback.findByIdAndUpdate(
            req.params.id,
            {
                $set: {
                    status: req.body.status,
                    response: String(req.body.response || "").slice(0, 2000),
                    reviewedBy: req.user._id
                }
            },
            { new: true, runValidators: true }
        );

        if (!feedback) {
            return res.status(404).json({
                success: false,
                message: "Feedback not found."
            });
        }

        await logActivity(req, {
            action: "FEEDBACK_REVIEWED",
            entityType: "Feedback",
            entityId: feedback._id,
            description: `Feedback marked ${feedback.status}`
        });

        return res.status(200).json({
            success: true,
            message: "Feedback updated.",
            feedback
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
    reviewFeedback,
    createTicket,
    getMyTickets,
    getAllTickets,
    getTicketById,
    addTicketResponse,
    updateTicketStatus
};
