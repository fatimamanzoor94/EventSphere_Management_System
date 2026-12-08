const mongoose = require("mongoose");

const User = require("../models/User");
const Expo = require("../models/Expo");
const Booth = require("../models/Booth");
const ExpoApplication = require("../models/ExpoApplication");
const BoothReservation = require("../models/BoothReservation");
const ExpoRegistration = require("../models/ExpoRegistration");
const Session = require("../models/Session");
const ActivityLog = require("../models/ActivityLog");
const SupportTicket = require("../models/SupportTicket");
const { logActivity } = require("../utils/activity");
const { createNotification } = require("../utils/notify");

const isValidId = (id) => mongoose.Types.ObjectId.isValid(String(id || ""));

const publicUser = (user) => {
    if (!user) return null;
    const copy = typeof user.toObject === "function" ? user.toObject() : { ...user };
    delete copy.password;
    delete copy.passwordResetToken;
    delete copy.passwordResetExpires;
    delete copy.emailVerificationToken;
    return copy;
};

// ============================================
// ADMIN DASHBOARD
// ============================================

const getDashboard = async (req, res, next) => {
    try {
        const [
            totalUsers,
            usersByRole,
            totalExpos,
            publishedExpos,
            totalBooths,
            pendingApplications,
            pendingReservations,
            totalRegistrations,
            totalSessions,
            openTickets,
            recentUsers,
            recentActivity
        ] = await Promise.all([
            User.countDocuments({}),
            User.aggregate([
                { $group: { _id: "$role", count: { $sum: 1 } } },
                { $sort: { _id: 1 } }
            ]),
            Expo.countDocuments({}),
            Expo.countDocuments({ isPublished: true }),
            Booth.countDocuments({}),
            ExpoApplication.countDocuments({ status: "Pending" }),
            BoothReservation.countDocuments({ status: "Pending" }),
            ExpoRegistration.countDocuments({ status: "Registered" }),
            Session.countDocuments({}),
            SupportTicket.countDocuments({ status: { $in: ["Open", "In Progress"] } }),
            User.find({})
                .select("fullName email role createdAt isActive")
                .sort({ createdAt: -1 })
                .limit(5),
            ActivityLog.find({})
                .populate("actor", "fullName role")
                .sort({ createdAt: -1 })
                .limit(10)
        ]);

        return res.status(200).json({
            success: true,
            dashboard: {
                totalUsers,
                usersByRole: usersByRole.map((item) => ({
                    role: item._id,
                    count: item.count
                })),
                totalExpos,
                publishedExpos,
                totalBooths,
                pendingApplications,
                pendingReservations,
                totalRegistrations,
                totalSessions,
                openTickets,
                recentUsers: recentUsers.map(publicUser),
                recentActivity
            }
        });
    } catch (error) {
        next(error);
    }
};

// ============================================
// USER MANAGEMENT
// ============================================

const getUsers = async (req, res, next) => {
    try {
        const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
        const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);
        const skip = (page - 1) * limit;

        const filter = {};

        if (req.query.role) {
            filter.role = String(req.query.role);
        }

        if (req.query.isActive === "true" || req.query.isActive === "false") {
            filter.isActive = req.query.isActive === "true";
        }

        if (req.query.search) {
            const escaped = String(req.query.search).replace(
                /[.*+?^${}()|[\]\\]/g,
                "\\$&"
            );
            const regex = new RegExp(escaped, "i");
            filter.$or = [{ fullName: regex }, { email: regex }];
        }

        const [users, total] = await Promise.all([
            User.find(filter)
                .select("-password -passwordResetToken -emailVerificationToken")
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit),
            User.countDocuments(filter)
        ]);

        return res.status(200).json({
            success: true,
            total,
            pagination: {
                currentPage: page,
                limit,
                totalPages: Math.ceil(total / limit),
                hasNextPage: page * limit < total,
                hasPreviousPage: page > 1
            },
            users
        });
    } catch (error) {
        next(error);
    }
};

const getUserById = async (req, res, next) => {
    try {
        if (!isValidId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid user ID."
            });
        }

        const user = await User.findById(req.params.id).select(
            "-password -passwordResetToken -emailVerificationToken"
        );

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found."
            });
        }

        const [expos, applications, reservations, registrations] = await Promise.all([
            Expo.countDocuments({ organizer: user._id }),
            ExpoApplication.countDocuments({ exhibitor: user._id }),
            BoothReservation.countDocuments({ exhibitor: user._id }),
            ExpoRegistration.countDocuments({ attendee: user._id })
        ]);

        return res.status(200).json({
            success: true,
            user,
            activity: { expos, applications, reservations, registrations }
        });
    } catch (error) {
        next(error);
    }
};

const updateUser = async (req, res, next) => {
    try {
        if (!isValidId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid user ID."
            });
        }

        if (String(req.params.id) === String(req.user._id)) {
            return res.status(400).json({
                success: false,
                message: "You cannot change your own account status or role."
            });
        }

        const updates = {};

        if (typeof req.body.isActive === "boolean") {
            updates.isActive = req.body.isActive;
        }

        if (req.body.role) {
            if (!["Admin", "Organizer", "Exhibitor", "Attendee"].includes(req.body.role)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid role."
                });
            }
            updates.role = req.body.role;
        }

        if (Object.keys(updates).length === 0) {
            return res.status(400).json({
                success: false,
                message: "No valid updates were provided."
            });
        }

        const user = await User.findByIdAndUpdate(
            req.params.id,
            { $set: updates },
            { new: true, runValidators: true }
        ).select("-password -passwordResetToken -emailVerificationToken");

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found."
            });
        }

        if (updates.isActive === false) {
            user.tokenVersion = (user.tokenVersion ?? 0) + 1;
            await user.save({ validateBeforeSave: false });

            await createNotification({
                recipient: user._id,
                type: "System",
                title: "Account deactivated",
                message: "Your EventSphere account has been deactivated. Please contact support.",
                data: {}
            });
        }

        await logActivity(req, {
            action: "USER_UPDATED",
            entityType: "User",
            entityId: user._id,
            description: `Admin updated user: ${Object.keys(updates).join(", ")}`
        });

        return res.status(200).json({
            success: true,
            message: "User updated.",
            user
        });
    } catch (error) {
        next(error);
    }
};

// ============================================
// EXPO MODERATION
// ============================================

const getAllExpos = async (req, res, next) => {
    try {
        const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
        const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);
        const skip = (page - 1) * limit;

        const filter = {};

        if (req.query.status) {
            filter.status = String(req.query.status);
        }

        if (req.query.search) {
            const escaped = String(req.query.search).replace(
                /[.*+?^${}()|[\]\\]/g,
                "\\$&"
            );
            filter.title = new RegExp(escaped, "i");
        }

        const [expos, total] = await Promise.all([
            Expo.find(filter)
                .populate("organizer", "fullName email")
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit),
            Expo.countDocuments(filter)
        ]);

        return res.status(200).json({
            success: true,
            total,
            pagination: {
                currentPage: page,
                limit,
                totalPages: Math.ceil(total / limit)
            },
            expos
        });
    } catch (error) {
        next(error);
    }
};

const updateExpoStatus = async (req, res, next) => {
    try {
        if (!isValidId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid Expo ID."
            });
        }

        const { status, isPublished } = req.body;

        if (status && !["Draft", "Published", "Cancelled", "Completed"].includes(status)) {
            return res.status(400).json({
                success: false,
                message: "Invalid Expo status."
            });
        }

        const updates = {};

        if (status) {
            updates.status = status;
            updates.isPublished = status === "Published";
        }

        if (typeof isPublished === "boolean" && !status) {
            updates.isPublished = isPublished;
        }

        const expo = await Expo.findByIdAndUpdate(
            req.params.id,
            { $set: updates },
            { new: true, runValidators: true }
        ).populate("organizer", "fullName email");

        if (!expo) {
            return res.status(404).json({
                success: false,
                message: "Expo not found."
            });
        }

        if (expo.organizer) {
            await createNotification({
                recipient: expo.organizer._id,
                type: "ScheduleChange",
                title: "Expo status changed",
                message: `An administrator changed "${expo.title}" to ${expo.status}.`,
                data: { expoId: expo._id }
            });
        }

        await logActivity(req, {
            action: "EXPO_STATUS_UPDATED",
            entityType: "Expo",
            entityId: expo._id,
            description: `Expo status changed to ${expo.status}`
        });

        return res.status(200).json({
            success: true,
            message: "Expo status updated.",
            expo
        });
    } catch (error) {
        next(error);
    }
};

// ============================================
// ACTIVITY AND REPORTS
// ============================================

const getActivityLogs = async (req, res, next) => {
    try {
        const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
        const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 50, 1), 200);
        const skip = (page - 1) * limit;

        const filter = {};

        if (req.query.action) {
            filter.action = String(req.query.action).slice(0, 100);
        }

        const [logs, total] = await Promise.all([
            ActivityLog.find(filter)
                .populate("actor", "fullName role email")
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit),
            ActivityLog.countDocuments(filter)
        ]);

        return res.status(200).json({
            success: true,
            total,
            pagination: {
                currentPage: page,
                limit,
                totalPages: Math.ceil(total / limit)
            },
            logs
        });
    } catch (error) {
        next(error);
    }
};

const getReport = async (req, res, next) => {
    try {
        const [
            usersByRole,
            exposByStatus,
            applicationsByStatus,
            reservationsByStatus,
            boothRevenue
        ] = await Promise.all([
            User.aggregate([{ $group: { _id: "$role", count: { $sum: 1 } } }]),
            Expo.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
            ExpoApplication.aggregate([
                { $group: { _id: "$status", count: { $sum: 1 } } }
            ]),
            BoothReservation.aggregate([
                { $group: { _id: "$status", count: { $sum: 1 } } }
            ]),
            BoothReservation.aggregate([
                { $match: { status: "Approved" } },
                {
                    $lookup: {
                        from: "booths",
                        localField: "booth",
                        foreignField: "_id",
                        as: "booth"
                    }
                },
                { $unwind: "$booth" },
                { $group: { _id: null, total: { $sum: "$booth.price" } } }
            ])
        ]);

        const asObject = (rows) =>
            rows.reduce((acc, row) => {
                acc[row._id] = row.count;
                return acc;
            }, {});

        return res.status(200).json({
            success: true,
            report: {
                generatedAt: new Date(),
                usersByRole: asObject(usersByRole),
                exposByStatus: asObject(exposByStatus),
                applicationsByStatus: asObject(applicationsByStatus),
                reservationsByStatus: asObject(reservationsByStatus),
                boothRevenue: boothRevenue[0]?.total || 0
            }
        });
    } catch (error) {
        next(error);
    }
};

module.exports = {
    getDashboard,
    getUsers,
    getUserById,
    updateUser,
    getAllExpos,
    updateExpoStatus,
    getActivityLogs,
    getReport
};
