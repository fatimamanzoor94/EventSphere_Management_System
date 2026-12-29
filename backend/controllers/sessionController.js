const Session = require("../models/Session");
const Speaker = require("../models/Speaker");
const Expo = require("../models/Expo");
const SessionRegistration = require("../models/SessionRegistration");
const SessionBookmark = require("../models/SessionBookmark");
const { createNotification } = require("../utils/notify");
const { emitToRoom } = require("../utils/socket");
const mongoose = require("mongoose");

// ============================================
// HELPER: VALIDATE OBJECT ID
// ============================================

const isValidObjectId = (id) => {
    return mongoose.Types.ObjectId.isValid(id);
};

const emitSessionChanged = (expoId, sessionId, action) => {
    try {
        emitToRoom(`expo:${expoId}`, "session:changed", { expoId, sessionId, action });
    } catch (error) {
        console.error("Session real-time emit failed:", error.message);
    }
};

const comparableValue = (value) =>
    value === undefined || value === null ? "" : String(value);

const comparableDate = (value) => {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "" : date.getTime();
};

const startOfUtcDay = (date) =>
    new Date(
        Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate())
    );

const endOfUtcDay = (date) =>
    new Date(
        Date.UTC(
            date.getUTCFullYear(),
            date.getUTCMonth(),
            date.getUTCDate(),
            23,
            59,
            59,
            999
        )
    );

/* A session must start on or after the expo's first day and finish by the
 * end of the expo's last day. Both days are inclusive. */
const validateSessionWindow = (startTime, endTime, expo) => {
    if (!expo?.startDate || !expo?.endDate) return null;

    const expoStart = startOfUtcDay(new Date(expo.startDate));
    const expoEnd = endOfUtcDay(new Date(expo.endDate));
    const start = new Date(startTime);
    const end = new Date(endTime);

    if (
        Number.isNaN(expoStart.getTime()) ||
        Number.isNaN(expoEnd.getTime()) ||
        Number.isNaN(start.getTime()) ||
        Number.isNaN(end.getTime())
    ) {
        return "Invalid expo or session dates.";
    }

    if (start < expoStart || end > expoEnd) {
        const from = expoStart.toISOString().slice(0, 10);
        const to = expoEnd.toISOString().slice(0, 10);
        return `Session must be scheduled within the expo dates (${from} to ${to}).`;
    }

    return null;
};

const SESSION_CHANGE_LABELS = {
    title: "title",
    startTime: "start time",
    endTime: "end time",
    location: "location",
    speaker: "speaker",
    status: "status"
};

// Fire-and-forget: notifications are best-effort and never delay the request.
const notifySessionChange = async (session, changedFields) => {
    if (!changedFields.length) return;

    try {
        const [registrations, bookmarks] = await Promise.all([
            SessionRegistration.find({
                session: session._id,
                status: "Registered"
            }).select("attendee"),
            SessionBookmark.find({ session: session._id }).select("attendee")
        ]);

        const recipients = [
            ...new Set([
                ...registrations.map((item) => String(item.attendee)),
                ...bookmarks.map((item) => String(item.attendee))
            ])
        ];

        if (!recipients.length) return;

        const isCancelled =
            changedFields.includes("status") && session.status === "Cancelled";
        const summary = changedFields
            .map((field) => SESSION_CHANGE_LABELS[field] || field)
            .join(", ");
        const notification = {
            type: "ScheduleChange",
            title: isCancelled ? "Session cancelled" : "Session schedule updated",
            message: isCancelled
                ? `The session "${session.title}" has been cancelled.`
                : `The session "${session.title}" changed: ${summary}.`,
            data: {
                expoId: String(session.expo),
                sessionId: String(session._id),
                action: isCancelled ? "Cancelled" : "Updated",
                changes: changedFields
            }
        };

        const batchSize = 50;
        for (let index = 0; index < recipients.length; index += batchSize) {
            await Promise.all(
                recipients
                    .slice(index, index + batchSize)
                    .map((recipient) => createNotification({ recipient, ...notification }))
            );
        }
    } catch (error) {
        console.error("Session change notification failed:", error.message);
    }
};


// ============================================
// HELPER: CHECK EXPO OWNERSHIP
// ============================================

const checkExpoAccess = async (expoId, user) => {
    if (!isValidObjectId(expoId)) {
        return null;
    }

    if (user.role === "Admin") {
        return await Expo.findById(expoId);
    }

    return await Expo.findOne({
        _id: expoId,
        organizer: user._id
    });
};


// ============================================
// HELPER: VALIDATE SPEAKER
// ============================================

const checkSpeaker = async (speakerId, expoId) => {
    if (!isValidObjectId(speakerId)) {
        return null;
    }

    return await Speaker.findOne({
        _id: speakerId,
        expo: expoId,
        status: "Active"
    });
};


// ============================================
// 1. CREATE SESSION
// ============================================

const createSession = async (req, res) => {
    try {
        const {
            expo,
            title,
            description,
            topic,
            speaker,
            location,
            startTime,
            endTime,
            capacity
        } = req.body;

        // Only these fields are truly required.
        // description, topic, speaker, location and capacity are optional.
        if (!expo || !title || !startTime || !endTime) {
            return res.status(400).json({
                success: false,
                message: "Please provide all required Session details."
            });
        }

        if (!isValidObjectId(expo)) {
            return res.status(400).json({
                success: false,
                message: "Invalid Expo ID."
            });
        }

        const existingExpo = await checkExpoAccess(expo, req.user);

        if (!existingExpo) {
            return res.status(404).json({
                success: false,
                message: "Expo not found or you do not have permission."
            });
        }

        // Speaker is optional. Validate it only when one is selected.
        if (speaker) {
            const existingSpeaker = await checkSpeaker(speaker, expo);

            if (!existingSpeaker) {
                return res.status(400).json({
                    success: false,
                    message: "Speaker not found, inactive, or does not belong to this Expo."
                });
            }
        }

        const start = new Date(startTime);
        const end = new Date(endTime);

        if (
            Number.isNaN(start.getTime()) ||
            Number.isNaN(end.getTime()) ||
            end <= start
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid session timing. End time must be after start time."
            });
        }

        const windowError = validateSessionWindow(start, end, existingExpo);
        if (windowError) {
            return res.status(400).json({
                success: false,
                message: windowError
            });
        }

        const session = await Session.create({
            expo,
            title,
            description,
            topic: topic || title, // fallback to title when topic is empty
            speaker: speaker || undefined,
            location,
            startTime: start,
            endTime: end,
            capacity:
                capacity === undefined || capacity === ""
                    ? undefined
                    : Number(capacity)
        });

        emitSessionChanged(expo, session._id, "created");

        return res.status(201).json({
            success: true,
            message: "Session created successfully.",
            session
        });

    } catch (error) {
        console.error("Create Session Error:", error.message);

        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
};


// ============================================
// 2. GET ALL SESSIONS BY EXPO
// ============================================

const getSessionsByExpo = async (req, res, next) => {
    try {
        const { expoId } = req.params;

        if (!isValidObjectId(expoId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid Expo ID."
            });
        }

        const expo = await Expo.findById(expoId).select("organizer status isPublished");

        if (!expo) {
            return res.status(404).json({
                success: false,
                message: "Expo not found."
            });
        }

        // Public callers only see scheduled sessions of published expos.
        // Owners/Admin can preview everything.
        const canManage =
            req.user &&
            (req.user.role === "Admin" ||
                String(expo.organizer) === String(req.user._id));
        const isPublic = expo.status === "Published" && expo.isPublished === true;

        if (!isPublic && !canManage) {
            return res.status(404).json({
                success: false,
                message: "Expo not found."
            });
        }

        const filter = { expo: expoId };

        if (!canManage) {
            filter.status = "Scheduled";
        }

        const sessions = await Session.find(filter)
            .populate("speaker", "fullName designation organization profileImage")
            .sort({ startTime: 1 })
            .lean();

        const sessionIds = sessions.map((session) => session._id);
        const counts = sessionIds.length
            ? await SessionRegistration.aggregate([
                {
                    $match: {
                        session: { $in: sessionIds },
                        status: { $in: ["Registered", "Attended"] }
                    }
                },
                { $group: { _id: "$session", count: { $sum: 1 } } }
            ])
            : [];
        const countMap = new Map(counts.map((item) => [String(item._id), item.count]));

        const enrichedSessions = sessions.map((session) => {
            const registeredCount = countMap.get(String(session._id)) || 0;
            const capacity = Number.isFinite(Number(session.capacity))
                ? Number(session.capacity)
                : null;
            return {
                ...session,
                registeredCount,
                remainingSeats: capacity === null ? null : Math.max(capacity - registeredCount, 0)
            };
        });

        return res.status(200).json({
            success: true,
            message: "Sessions fetched successfully.",
            totalSessions: enrichedSessions.length,
            sessions: enrichedSessions
        });
    } catch (error) {
        next(error);
    }
};


// ============================================
// GET ALL SESSIONS FOR THE ORGANIZER'S EXPOS
// Used by the Organizer "All expos" mode. Ownership is enforced.
// ============================================

const getOrganizerSessions = async (req, res, next) => {
    try {
        const expos = await Expo.find({ organizer: req.user._id }).select("_id");
        const expoIds = expos.map((expo) => expo._id);

        const sessions = await Session.find({ expo: { $in: expoIds } })
            .populate("expo", "title startDate endDate")
            .populate("speaker", "fullName designation organization profileImage")
            .sort({ startTime: 1 })
            .lean();

        const sessionIds = sessions.map((session) => session._id);
        const counts = sessionIds.length
            ? await SessionRegistration.aggregate([
                {
                    $match: {
                        session: { $in: sessionIds },
                        status: { $in: ["Registered", "Attended"] }
                    }
                },
                { $group: { _id: "$session", count: { $sum: 1 } } }
            ])
            : [];
        const countMap = new Map(counts.map((item) => [String(item._id), item.count]));

        const enrichedSessions = sessions.map((session) => {
            const registeredCount = countMap.get(String(session._id)) || 0;
            const capacity = Number.isFinite(Number(session.capacity))
                ? Number(session.capacity)
                : null;
            return {
                ...session,
                registeredCount,
                remainingSeats: capacity === null ? null : Math.max(capacity - registeredCount, 0)
            };
        });

        return res.status(200).json({
            success: true,
            message: "Sessions fetched successfully.",
            totalSessions: enrichedSessions.length,
            sessions: enrichedSessions
        });
    } catch (error) {
        next(error);
    }
};


// ============================================
// 3. GET SINGLE SESSION
// ============================================

const getSessionById = async (req, res, next) => {
    try {
        const { id } = req.params;

        if (!isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid Session ID."
            });
        }

        // Speaker email is intentionally excluded from public responses.
        const session = await Session.findById(id)
            .populate("expo", "title venue city organizer status isPublished")
            .populate("speaker", "fullName designation organization profileImage expertise");

        if (!session) {
            return res.status(404).json({
                success: false,
                message: "Session not found."
            });
        }

        const canManage =
            req.user &&
            (req.user.role === "Admin" ||
                String(session.expo?.organizer) === String(req.user._id));
        const isPublic =
            session.expo?.status === "Published" &&
            session.expo?.isPublished === true;

        if (!isPublic && !canManage) {
            return res.status(404).json({
                success: false,
                message: "Session not found."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Session details fetched successfully.",
            session
        });
    } catch (error) {
        next(error);
    }
};


// ============================================
// 4. UPDATE SESSION
// ============================================

const updateSession = async (req, res) => {
    try {
        const { id } = req.params;

        if (!isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid Session ID."
            });
        }

        const session = await Session.findById(id);

        if (!session) {
            return res.status(404).json({
                success: false,
                message: "Session not found."
            });
        }

        const beforeChange = {
            title: comparableValue(session.title),
            startTime: comparableDate(session.startTime),
            endTime: comparableDate(session.endTime),
            location: comparableValue(session.location),
            speaker: comparableValue(session.speaker),
            status: comparableValue(session.status)
        };

        const existingExpo = await checkExpoAccess(
            session.expo.toString(),
            req.user
        );

        if (!existingExpo) {
            return res.status(403).json({
                success: false,
                message: "You do not have permission to update this Session."
            });
        }

        const allowedFields = [
            "title",
            "description",
            "topic",
            "location",
            "startTime",
            "endTime",
            "capacity",
            "status"
        ];

        for (const field of allowedFields) {
            if (req.body[field] !== undefined) {
                session[field] = req.body[field];
            }
        }

        // Validate newly assigned speaker (empty value clears the speaker)
        if (req.body.speaker !== undefined) {
            if (!req.body.speaker) {
                session.speaker = undefined;
            } else {
                const existingSpeaker = await checkSpeaker(
                    req.body.speaker,
                    session.expo.toString()
                );

                if (!existingSpeaker) {
                    return res.status(400).json({
                        success: false,
                        message: "Speaker not found, inactive, or does not belong to this Expo."
                    });
                }

                session.speaker = req.body.speaker;
            }
        }

        // Validate session timing
        if (
            !session.startTime ||
            !session.endTime ||
            new Date(session.endTime) <= new Date(session.startTime)
        ) {
            return res.status(400).json({
                success: false,
                message: "Session end time must be after start time."
            });
        }

        const windowError = validateSessionWindow(
            session.startTime,
            session.endTime,
            existingExpo
        );
        if (windowError) {
            return res.status(400).json({
                success: false,
                message: windowError
            });
        }

        // Capacity cannot be lowered below the number of active bookings.
        if (req.body.capacity !== undefined) {
            const booked = await SessionRegistration.countDocuments({
                session: session._id,
                status: { $in: ["Registered", "Attended"] }
            });

            if (Number(req.body.capacity) < booked) {
                return res.status(400).json({
                    success: false,
                    message: `Capacity cannot be lower than the ${booked} active registration(s).`
                });
            }
        }

        const updatedSession = await session.save();

        const changedFields = [];
        if (beforeChange.title !== comparableValue(updatedSession.title)) changedFields.push("title");
        if (beforeChange.startTime !== comparableDate(updatedSession.startTime)) changedFields.push("startTime");
        if (beforeChange.endTime !== comparableDate(updatedSession.endTime)) changedFields.push("endTime");
        if (beforeChange.location !== comparableValue(updatedSession.location)) changedFields.push("location");
        if (beforeChange.speaker !== comparableValue(updatedSession.speaker)) changedFields.push("speaker");
        if (beforeChange.status !== comparableValue(updatedSession.status)) changedFields.push("status");

        notifySessionChange(updatedSession, changedFields);

        emitSessionChanged(session.expo.toString(), session._id, "updated");

        return res.status(200).json({
            success: true,
            message: "Session updated successfully.",
            session: updatedSession
        });

    } catch (error) {
        console.error("Update Session Error:", error.message);

        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
};


// ============================================
// 5. DELETE SESSION
// ============================================

const deleteSession = async (req, res) => {
    try {
        const { id } = req.params;

        if (!isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid Session ID."
            });
        }

        const session = await Session.findById(id);

        if (!session) {
            return res.status(404).json({
                success: false,
                message: "Session not found."
            });
        }

        const existingExpo = await checkExpoAccess(
            session.expo.toString(),
            req.user
        );

        if (!existingExpo) {
            return res.status(403).json({
                success: false,
                message: "You do not have permission to delete this Session."
            });
        }

        const expoId = session.expo.toString();
        await session.deleteOne();

        emitSessionChanged(expoId, session._id, "deleted");

        return res.status(200).json({
            success: true,
            message: "Session deleted successfully."
        });

    } catch (error) {
        console.error("Delete Session Error:", error.message);

        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
};


// ============================================
// EXPORT FUNCTIONS
// ============================================

module.exports = {
    createSession,
    getSessionsByExpo,
    getOrganizerSessions,
    getSessionById,
    updateSession,
    deleteSession,
    validateSessionWindow
};