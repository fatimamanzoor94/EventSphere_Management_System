const mongoose = require("mongoose");

const Expo = require("../models/Expo");
const Booth = require("../models/Booth");
const BoothReservation = require("../models/BoothReservation");
const BoothVisit = require("../models/BoothVisit");
const ExpoApplication = require("../models/ExpoApplication");
const ExpoRegistration = require("../models/ExpoRegistration");
const Session = require("../models/Session");
const SessionRegistration = require("../models/SessionRegistration");
const SessionBookmark = require("../models/SessionBookmark");
const ExhibitorProfile = require("../models/ExhibitorProfile");
const User = require("../models/User");
const Feedback = require("../models/Feedback");
const Message = require("../models/Message");
const ActivityLog = require("../models/ActivityLog");

const toObjectId = (id) => new mongoose.Types.ObjectId(String(id));

const emptyBoothTraffic = () => ({
    totalViews: 0,
    uniqueViewers: 0,
    topBooths: [],
    viewsByDay: []
});

const getBoothTraffic = async (match) => {
    const [totalViews, viewerHashes, topBooths, viewsByDay] = await Promise.all([
        BoothVisit.countDocuments(match),
        BoothVisit.distinct("viewerHash", match),
        BoothVisit.aggregate([
            { $match: match },
            { $group: { _id: "$booth", views: { $sum: 1 } } },
            { $sort: { views: -1, _id: 1 } },
            { $limit: 5 },
            {
                $lookup: {
                    from: "booths",
                    localField: "_id",
                    foreignField: "_id",
                    as: "booth"
                }
            },
            { $unwind: "$booth" },
            {
                $project: {
                    _id: 0,
                    boothId: "$booth._id",
                    boothNumber: "$booth.boothNumber",
                    boothName: "$booth.boothName",
                    views: 1
                }
            }
        ]),
        BoothVisit.aggregate([
            { $match: match },
            {
                $group: {
                    _id: {
                        year: { $year: "$viewedAt" },
                        month: { $month: "$viewedAt" },
                        day: { $dayOfMonth: "$viewedAt" }
                    },
                    count: { $sum: 1 }
                }
            },
            { $sort: { "_id.year": 1, "_id.month": 1, "_id.day": 1 } }
        ])
    ]);

    return {
        totalViews,
        uniqueViewers: viewerHashes.length,
        topBooths,
        viewsByDay: viewsByDay.map((item) => ({
            date: `${item._id.year}-${String(item._id.month).padStart(2, "0")}-${String(item._id.day).padStart(2, "0")}`,
            count: item.count
        }))
    };
};

// ============================================
// ORGANIZER ANALYTICS (own expos only)
// ============================================

const getOrganizerAnalytics = async (req, res, next) => {
    try {
        const organizerId = toObjectId(req.user._id);

        const expos = await Expo.find({ organizer: organizerId }).select("_id");
        const expoIds = expos.map((expo) => expo._id);

        if (expoIds.length === 0) {
            return res.status(200).json({
                success: true,
                analytics: {
                    totalExpos: 0,
                    publishedExpos: 0,
                    totalBooths: 0,
                    availableBooths: 0,
                    totalApplications: 0,
                    pendingApplications: 0,
                    totalRegistrations: 0,
                    approvedReservations: 0,
                    boothOccupancyRate: 0,
                    totalSessions: 0,
                    popularSessions: [],
                    registrationsByMonth: [],
                    boothTraffic: emptyBoothTraffic()
                }
            });
        }

        const [
            publishedExpos,
            totalBooths,
            availableBooths,
            applicationStats,
            totalRegistrations,
            approvedReservations,
            totalSessions,
            popularSessions,
            registrationsByMonth,
            boothTraffic
        ] = await Promise.all([
            Expo.countDocuments({ organizer: organizerId, isPublished: true }),
            Booth.countDocuments({ expo: { $in: expoIds } }),
            Booth.countDocuments({
                expo: { $in: expoIds },
                status: "Available",
                assignedExhibitor: null
            }),
            ExpoApplication.aggregate([
                { $match: { expo: { $in: expoIds } } },
                {
                    $group: {
                        _id: "$status",
                        count: { $sum: 1 }
                    }
                }
            ]),
            ExpoRegistration.countDocuments({
                expo: { $in: expoIds },
                status: { $in: ["Registered", "Attended"] }
            }),
            BoothReservation.countDocuments({
                expo: { $in: expoIds },
                status: "Approved"
            }),
            Session.countDocuments({ expo: { $in: expoIds } }),
            SessionRegistration.aggregate([
                {
                    $match: {
                        expo: { $in: expoIds },
                        status: { $in: ["Registered", "Attended"] }
                    }
                },
                {
                    $group: {
                        _id: "$session",
                        registrations: { $sum: 1 }
                    }
                },
                { $sort: { registrations: -1 } },
                { $limit: 5 },
                {
                    $lookup: {
                        from: "sessions",
                        localField: "_id",
                        foreignField: "_id",
                        as: "session"
                    }
                },
                { $unwind: "$session" },
                {
                    $project: {
                        _id: 0,
                        sessionId: "$session._id",
                        title: "$session.title",
                        startTime: "$session.startTime",
                        capacity: "$session.capacity",
                        registrations: 1
                    }
                }
            ]),
            SessionRegistration.aggregate([
                {
                    $match: {
                        expo: { $in: expoIds },
                        status: { $in: ["Registered", "Attended"] }
                    }
                },
                {
                    $group: {
                        _id: {
                            year: { $year: "$registeredAt" },
                            month: { $month: "$registeredAt" }
                        },
                        count: { $sum: 1 }
                    }
                },
                { $sort: { "_id.year": 1, "_id.month": 1 } }
            ]),
            getBoothTraffic({ expo: { $in: expoIds } })
        ]);

        const applicationByStatus = {
            Pending: 0,
            Approved: 0,
            Rejected: 0
        };
        applicationStats.forEach((item) => {
            applicationByStatus[item._id] = item.count;
        });

        return res.status(200).json({
            success: true,
            analytics: {
                totalExpos: expoIds.length,
                publishedExpos,
                totalBooths,
                availableBooths,
                totalApplications: applicationStats.reduce(
                    (sum, item) => sum + item.count,
                    0
                ),
                pendingApplications: applicationByStatus.Pending,
                totalRegistrations,
                approvedReservations,
                boothOccupancyRate:
                    totalBooths === 0
                        ? 0
                        : Number(((approvedReservations / totalBooths) * 100).toFixed(1)),
                totalSessions,
                popularSessions,
                registrationsByMonth: registrationsByMonth.map((item) => ({
                    month: `${item._id.year}-${String(item._id.month).padStart(2, "0")}`,
                    count: item.count
                })),
                boothTraffic
            }
        });
    } catch (error) {
        next(error);
    }
};

// ============================================
// EXHIBITOR ANALYTICS
// ============================================

const getExhibitorAnalytics = async (req, res, next) => {
    try {
        const userId = toObjectId(req.user._id);

        const [profile, applications, reservations, messagesCount, assignedBooths, assignedBoothDocs] =
            await Promise.all([
                ExhibitorProfile.findOne({ user: userId }).select("companyName logo"),
                ExpoApplication.aggregate([
                    { $match: { exhibitor: userId } },
                    {
                        $group: {
                            _id: "$status",
                            count: { $sum: 1 }
                        }
                    }
                ]),
                BoothReservation.aggregate([
                    { $match: { exhibitor: userId } },
                    {
                        $group: {
                            _id: "$status",
                            count: { $sum: 1 }
                        }
                    }
                ]),
                Message.countDocuments({ sender: userId }),
                Booth.countDocuments({
                    assignedExhibitor: userId,
                    status: { $in: ["Reserved", "Assigned", "Occupied"] }
                }),
                Booth.find({ assignedExhibitor: userId }).select("_id")
            ]);

        const assignedBoothIds = assignedBoothDocs.map((booth) => booth._id);
        const boothTraffic = assignedBoothIds.length
            ? await getBoothTraffic({ booth: { $in: assignedBoothIds } })
            : emptyBoothTraffic();

        const applicationByStatus = { Pending: 0, Approved: 0, Rejected: 0 };
        applications.forEach((item) => {
            applicationByStatus[item._id] = item.count;
        });

        const reservationByStatus = {
            Pending: 0,
            Approved: 0,
            Rejected: 0,
            Cancelled: 0
        };
        reservations.forEach((item) => {
            reservationByStatus[item._id] = item.count;
        });

        const fields = profile
            ? ["companyName", "description", "industry", "productsServices", "logo", "contactNumber"]
                .filter((field) => profile[field] && String(profile[field]).length > 0).length
            : 0;

        return res.status(200).json({
            success: true,
            analytics: {
                hasProfile: Boolean(profile),
                companyName: profile?.companyName || "",
                profileCompleteness: Math.round((fields / 6) * 100),
                applications: applicationByStatus,
                reservations: reservationByStatus,
                assignedBooths,
                messagesSent: messagesCount,
                boothTraffic
            }
        });
    } catch (error) {
        next(error);
    }
};

// ============================================
// ATTENDEE ANALYTICS
// ============================================

const getAttendeeAnalytics = async (req, res, next) => {
    try {
        const userId = toObjectId(req.user._id);

        const [
            expoRegistrations,
            sessionRegistrations,
            bookmarks,
            attendedSessions,
            upcomingSessions
        ] = await Promise.all([
            ExpoRegistration.countDocuments({
                attendee: userId,
                status: { $in: ["Registered", "Attended"] }
            }),
            SessionRegistration.countDocuments({
                attendee: userId,
                status: { $in: ["Registered", "Attended"] }
            }),
            SessionBookmark.countDocuments({ attendee: userId }),
            SessionRegistration.countDocuments({
                attendee: userId,
                status: "Attended"
            }),
            SessionRegistration.find({
                attendee: userId,
                status: "Registered"
            })
                .populate({
                    path: "session",
                    select: "title startTime endTime location topic",
                    match: { startTime: { $gte: new Date() } }
                })
                .populate("expo", "title venue city")
                .sort({ registeredAt: -1 })
                .limit(10)
        ]);

        const upcoming = upcomingSessions
            .filter((item) => item.session)
            .map((item) => ({
                id: item.session._id,
                title: item.session.title,
                startTime: item.session.startTime,
                endTime: item.session.endTime,
                location: item.session.location,
                expo: item.expo
            }));

        return res.status(200).json({
            success: true,
            analytics: {
                expoRegistrations,
                sessionRegistrations,
                bookmarks,
                attendedSessions,
                upcomingSessions: upcoming
            }
        });
    } catch (error) {
        next(error);
    }
};

// ============================================
// ADMIN ANALYTICS (platform-wide, real data)
// ============================================

const getAdminAnalytics = async (req, res, next) => {
    try {
        const [
            usersByRole,
            exposByStatus,
            totalBooths,
            registrationsByMonth,
            topExpos,
            topSessions,
            feedbackSummary,
            revenue,
            recentActivity,
            boothTraffic
        ] = await Promise.all([
            User.aggregate([
                { $group: { _id: "$role", count: { $sum: 1 } } },
                { $sort: { _id: 1 } }
            ]),
            Expo.aggregate([
                { $group: { _id: "$status", count: { $sum: 1 } } }
            ]),
            Booth.countDocuments({}),
            ExpoRegistration.aggregate([
                {
                    $group: {
                        _id: {
                            year: { $year: "$registeredAt" },
                            month: { $month: "$registeredAt" }
                        },
                        count: { $sum: 1 }
                    }
                },
                { $sort: { "_id.year": 1, "_id.month": 1 } }
            ]),
            ExpoRegistration.aggregate([
                {
                    $group: {
                        _id: "$expo",
                        registrations: { $sum: 1 }
                    }
                },
                { $sort: { registrations: -1 } },
                { $limit: 5 },
                {
                    $lookup: {
                        from: "expos",
                        localField: "_id",
                        foreignField: "_id",
                        as: "expo"
                    }
                },
                { $unwind: "$expo" },
                {
                    $project: {
                        _id: 0,
                        expoId: "$expo._id",
                        title: "$expo.title",
                        city: "$expo.city",
                        registrations: 1
                    }
                }
            ]),
            SessionRegistration.aggregate([
                {
                    $group: {
                        _id: "$session",
                        registrations: { $sum: 1 }
                    }
                },
                { $sort: { registrations: -1 } },
                { $limit: 5 },
                {
                    $lookup: {
                        from: "sessions",
                        localField: "_id",
                        foreignField: "_id",
                        as: "session"
                    }
                },
                { $unwind: "$session" },
                {
                    $project: {
                        _id: 0,
                        sessionId: "$session._id",
                        title: "$session.title",
                        registrations: 1
                    }
                }
            ]),
            Feedback.aggregate([
                {
                    $group: {
                        _id: null,
                        averageRating: { $avg: "$rating" },
                        totalReviews: { $sum: 1 }
                    }
                }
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
                {
                    $group: {
                        _id: null,
                        total: { $sum: "$booth.price" },
                        count: { $sum: 1 }
                    }
                }
            ]),
            ActivityLog.find({})
                .populate("actor", "fullName role")
                .sort({ createdAt: -1 })
                .limit(10),
            getBoothTraffic({})
        ]);

        return res.status(200).json({
            success: true,
            analytics: {
                usersByRole: usersByRole.map((item) => ({
                    role: item._id,
                    count: item.count
                })),
                exposByStatus: exposByStatus.map((item) => ({
                    status: item._id,
                    count: item.count
                })),
                totalBooths,
                registrationsByMonth: registrationsByMonth.map((item) => ({
                    month: `${item._id.year}-${String(item._id.month).padStart(2, "0")}`,
                    count: item.count
                })),
                topExpos,
                topSessions,
                averageRating: Number(
                    (feedbackSummary[0]?.averageRating || 0).toFixed(1)
                ),
                totalReviews: feedbackSummary[0]?.totalReviews || 0,
                boothRevenue: revenue[0]?.total || 0,
                approvedBooths: revenue[0]?.count || 0,
                recentActivity,
                boothTraffic
            }
        });
    } catch (error) {
        next(error);
    }
};

// ============================================
// ROLE-AWARE ENTRY POINT
// ============================================

const getMyAnalytics = async (req, res, next) => {
    try {
        if (req.user.role === "Admin") {
            return getAdminAnalytics(req, res, next);
        }
        if (req.user.role === "Organizer") {
            return getOrganizerAnalytics(req, res, next);
        }
        if (req.user.role === "Exhibitor") {
            return getExhibitorAnalytics(req, res, next);
        }
        return getAttendeeAnalytics(req, res, next);
    } catch (error) {
        next(error);
    }
};

module.exports = {
    getMyAnalytics,
    getOrganizerAnalytics,
    getExhibitorAnalytics,
    getAttendeeAnalytics,
    getAdminAnalytics
};
