const crypto = require("node:crypto");
const mongoose = require("mongoose");

const Expo = require("../models/Expo");
const Hall = require("../models/Hall");
const Booth = require("../models/Booth");
const FloorPlan = require("../models/FloorPlan");
const Speaker = require("../models/Speaker");
const Session = require("../models/Session");
const User = require("../models/User");
const ExhibitorProfile = require("../models/ExhibitorProfile");
const ExpoApplication = require("../models/ExpoApplication");
const ExpoRegistration = require("../models/ExpoRegistration");
const SessionRegistration = require("../models/SessionRegistration");
const BoothReservation = require("../models/BoothReservation");
const Feedback = require("../models/Feedback");
const BoothVisit = require("../models/BoothVisit");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");
const { BOOKED_DIRECTORY_STATUSES } = require("../utils/venueRules");

const isValidId = (id) => mongoose.Types.ObjectId.isValid(String(id || ""));

const PUBLISHED = { status: "Published", isPublished: true };

// ============================================
// PLATFORM STATISTICS (real MongoDB data)
// ============================================

const getPlatformStats = async (req, res, next) => {
    try {
        const [
            publishedExpos,
            upcomingExpos,
            totalExhibitors,
            totalSpeakers,
            totalSessions,
            totalBooths,
            availableBooths,
            totalAttendees,
            expoRegistrations,
            sessionRegistrations,
            approvedApplications,
            feedbackSummary
        ] = await Promise.all([
            Expo.countDocuments(PUBLISHED),
            Expo.countDocuments({
                ...PUBLISHED,
                startDate: { $gte: new Date() }
            }),
            ExhibitorProfile.countDocuments({}),
            Speaker.countDocuments({ status: "Active" }),
            Session.countDocuments({ status: "Scheduled" }),
            Booth.countDocuments({}),
            Booth.countDocuments({ status: "Available", assignedExhibitor: null }),
            User.countDocuments({ role: "Attendee", isActive: true }),
            ExpoRegistration.countDocuments({ status: "Registered" }),
            SessionRegistration.countDocuments({ status: "Registered" }),
            ExpoApplication.countDocuments({ status: "Approved" }),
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

        return res.status(200).json({
            success: true,
            stats: {
                publishedExpos,
                upcomingExpos,
                totalExhibitors,
                totalSpeakers,
                totalSessions,
                totalBooths,
                availableBooths,
                totalAttendees,
                expoRegistrations,
                sessionRegistrations,
                approvedApplications,
                averageRating: Number(
                    (feedbackSummary[0]?.averageRating || 0).toFixed(1)
                ),
                totalReviews: feedbackSummary[0]?.totalReviews || 0
            }
        });
    } catch (error) {
        next(error);
    }
};

// ============================================
// FEATURED AND UPCOMING EXPOS
// ============================================

const getFeaturedExpos = async (req, res, next) => {
    try {
        const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 6, 1), 20);

        let expos = await Expo.find({ ...PUBLISHED, featured: true })
            .populate("organizer", "fullName")
            .sort({ startDate: 1 })
            .limit(limit);

        // Fall back to the nearest published expos when nothing is featured.
        if (expos.length === 0) {
            expos = await Expo.find(PUBLISHED)
                .populate("organizer", "fullName")
                .sort({ startDate: 1 })
                .limit(limit);
        }

        return res.status(200).json({
            success: true,
            count: expos.length,
            expos
        });
    } catch (error) {
        next(error);
    }
};

const getUpcomingExpos = async (req, res, next) => {
    try {
        const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 6, 1), 20);

        const expos = await Expo.find({
            ...PUBLISHED,
            startDate: { $gte: new Date() }
        })
            .populate("organizer", "fullName")
            .sort({ startDate: 1 })
            .limit(limit);

        return res.status(200).json({
            success: true,
            count: expos.length,
            expos
        });
    } catch (error) {
        next(error);
    }
};

// ============================================
// PUBLIC EXPO DETAIL
// ============================================

const getExpoDetail = async (req, res, next) => {
    try {
        if (!isValidId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid Expo ID."
            });
        }

        const expo = await Expo.findOne({ _id: req.params.id, ...PUBLISHED })
            .populate("organizer", "fullName");

        if (!expo) {
            return res.status(404).json({
                success: false,
                message: "Expo not found."
            });
        }

        const [halls, booths, speakers, sessions, exhibitorCount, registrationCount] =
            await Promise.all([
                Hall.countDocuments({ expo: expo._id, status: "Active" }),
                Booth.countDocuments({ expo: expo._id }),
                Speaker.countDocuments({ expo: expo._id, status: "Active" }),
                Session.countDocuments({ expo: expo._id, status: "Scheduled" }),
                ExpoApplication.countDocuments({
                    expo: expo._id,
                    status: "Approved"
                }),
                ExpoRegistration.countDocuments({
                    expo: expo._id,
                    status: "Registered"
                })
            ]);

        return res.status(200).json({
            success: true,
            expo,
            summary: {
                halls,
                booths,
                speakers,
                sessions,
                exhibitors: exhibitorCount,
                registrations: registrationCount
            }
        });
    } catch (error) {
        next(error);
    }
};

// ============================================
// PUBLIC EXHIBITOR DIRECTORY
// ============================================

const getExhibitorDirectory = async (req, res, next) => {
    try {
        const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
        const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 12, 1), 100);
        const skip = (page - 1) * limit;

        const approvedExpoIds = await ExpoApplication.find({
            status: "Approved"
        }).distinct("expo");

        const publishedApprovedExpoIds = await Expo.find({
            _id: { $in: approvedExpoIds },
            ...PUBLISHED
        }).distinct("_id");

        const filter = {
            user: { $exists: true }
        };

        if (req.query.expoId) {
            if (!isValidId(req.query.expoId)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid Expo ID."
                });
            }
            const approvedUsers = await ExpoApplication.find({
                expo: req.query.expoId,
                status: "Approved"
            }).distinct("exhibitor");
            filter.user = { $in: approvedUsers };
        } else {
            const approvedUsers = await ExpoApplication.find({
                expo: { $in: publishedApprovedExpoIds },
                status: "Approved"
            }).distinct("exhibitor");
            filter.user = { $in: approvedUsers };
        }

        if (req.query.category) {
            filter.industry = new RegExp(
                String(req.query.category).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
                "i"
            );
        }

        if (req.query.search) {
            const escaped = String(req.query.search).replace(
                /[.*+?^${}()|[\]\\]/g,
                "\\$&"
            );
            const regex = new RegExp(escaped, "i");
            filter.$or = [
                { companyName: regex },
                { description: regex },
                { productsServices: regex },
                { keywords: regex }
            ];
        }

        const [profiles, total] = await Promise.all([
            ExhibitorProfile.find(filter)
                .populate("user", "fullName role")
                .sort({ companyName: 1 })
                .skip(skip)
                .limit(limit),
            ExhibitorProfile.countDocuments(filter)
        ]);

        const enriched = await Promise.all(
            profiles.map(async (profile) => {
                const booth = await Booth.findOne({
                    assignedExhibitor: profile.user,
                    status: { $in: BOOKED_DIRECTORY_STATUSES }
                })
                    .select("boothNumber boothName hall location position price status")
                    .populate("hall", "hallName hallCode");

                return {
                    ...profile.toObject(),
                    booth: booth || null
                };
            })
        );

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
            exhibitors: enriched
        });
    } catch (error) {
        next(error);
    }
};

const getExhibitorDetail = async (req, res, next) => {
    try {
        if (!isValidId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid exhibitor ID."
            });
        }

        const profile = await ExhibitorProfile.findById(req.params.id).populate(
            "user",
            "fullName role"
        );

        if (!profile) {
            return res.status(404).json({
                success: false,
                message: "Exhibitor not found."
            });
        }

        const approvedExpos = await ExpoApplication.find({
            exhibitor: profile.user,
            status: "Approved"
        }).distinct("expo");

        const publishedExpos = await Expo.find({
            _id: { $in: approvedExpos },
            ...PUBLISHED
        }).select("title startDate endDate venue city");

        const booths = await Booth.find({
            assignedExhibitor: profile.user,
            expo: { $in: publishedExpos.map((expo) => expo._id) }
        })
            .select("boothNumber boothName hall location position status price")
            .populate("hall", "hallName hallCode");

        return res.status(200).json({
            success: true,
            exhibitor: profile,
            expos: publishedExpos,
            booths
        });
    } catch (error) {
        next(error);
    }
};

// ============================================
// PUBLIC FLOOR PLAN SUPPORT DATA
// ============================================

const getExpoMap = async (req, res, next) => {
    try {
        if (!isValidId(req.params.expoId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid Expo ID."
            });
        }

        const expo = await Expo.findOne({ _id: req.params.expoId, ...PUBLISHED }).select(
            "title"
        );

        if (!expo) {
            return res.status(404).json({
                success: false,
                message: "Expo not found."
            });
        }

        const [halls, booths, floorPlan] = await Promise.all([
            Hall.find({ expo: expo._id, status: "Active" }).select(
                "hallName hallCode layout maxBoothCapacity"
            ),
            Booth.find({ expo: expo._id })
                .select(
                    "boothNumber boothName hall size area price location position layout status assignedExhibitor"
                )
                .populate("assignedExhibitor", "fullName"),
            FloorPlan.findOne({ expo: expo._id, status: "Published" }).select(
                "title description dimensions status zones canvasSettings entrance"
            )
        ]);

        return res.status(200).json({
            success: true,
            expo: { id: expo._id, title: expo.title },
            floorPlan,
            halls,
            booths
        });
    } catch (error) {
        next(error);
    }
};

// ============================================
// BOOTH VIEW TRACKING (privacy-preserving)
// ============================================

const recordBoothView = asyncHandler(async (req, res) => {
    const { boothId } = req.params;

    if (!isValidId(boothId)) {
        throw new AppError("Invalid Booth ID.", 400);
    }

    const booth = await Booth.findById(boothId).select("expo");

    if (!booth) {
        throw new AppError("Booth not found.", 404);
    }

    const expo = await Expo.findOne({ _id: booth.expo, ...PUBLISHED }).select("_id");

    if (!expo) {
        throw new AppError("Expo not found.", 404);
    }

    const viewerKey = req.user
        ? `user:${req.user._id}`
        : `ip:${req.ip || req.socket?.remoteAddress || "unknown"}`;
    const viewerHash = crypto
        .createHash("sha256")
        .update(`${process.env.JWT_SECRET || "eventsphere"}:${viewerKey}`)
        .digest("hex");

    const cutoff = new Date(Date.now() - 30 * 60 * 1000);
    const recentView = await BoothVisit.exists({
        booth: booth._id,
        viewerHash,
        viewedAt: { $gte: cutoff }
    });

    if (!recentView) {
        await BoothVisit.create({
            booth: booth._id,
            expo: expo._id,
            viewerHash,
            viewedAt: new Date()
        });
    }

    return res.status(200).json({ success: true });
});

// ============================================
// RESERVATION COUNTS USED BY ANALYTICS/DASHBOARDS
// ============================================

const getReservationSummary = async (req, res, next) => {
    try {
        const summary = await BoothReservation.aggregate([
            {
                $group: {
                    _id: "$status",
                    count: { $sum: 1 }
                }
            }
        ]);

        const result = {
            Pending: 0,
            Approved: 0,
            Rejected: 0,
            Cancelled: 0
        };

        summary.forEach((item) => {
            result[item._id] = item.count;
        });

        return res.status(200).json({
            success: true,
            summary: result
        });
    } catch (error) {
        next(error);
    }
};

module.exports = {
    getPlatformStats,
    getFeaturedExpos,
    getUpcomingExpos,
    getExpoDetail,
    getExhibitorDirectory,
    getExhibitorDetail,
    getExpoMap,
    recordBoothView,
    getReservationSummary
};
