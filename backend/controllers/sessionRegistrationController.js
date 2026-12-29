const mongoose = require("mongoose");

const SessionRegistration = require("../models/SessionRegistration");
const Session = require("../models/Session");
const Expo = require("../models/Expo");
const ExpoRegistration = require("../models/ExpoRegistration");
const Reminder = require("../models/Reminder");
const { createNotification } = require("../utils/notify");
const { logActivity } = require("../utils/activity");

const isValidId = (id) => mongoose.Types.ObjectId.isValid(String(id || ""));

// Serialize capacity checks per session within this Node process.
const sessionLocks = new Map();
const withSessionLock = async (sessionId, task) => {
    const previous = sessionLocks.get(sessionId) || Promise.resolve();
    let release;
    const current = new Promise((resolve) => {
        release = resolve;
    });
    sessionLocks.set(sessionId, current);
    await previous;
    try {
        return await task();
    } finally {
        release();
        if (sessionLocks.get(sessionId) === current) {
            sessionLocks.delete(sessionId);
        }
    }
};

// =====================================
// SHARED CANCELLATION HELPERS
// =====================================

/**
 * Mark one session registration as cancelled. Seats are derived from active
 * registrations, so changing the status restores the seat immediately.
 * The caller can pass a MongoDB transaction session for atomic cascades.
 */
const cancelSessionRegistrationRecord = async (
    registration,
    { mongoSession = null, allowStarted = false } = {}
) => {
    let sessionQuery = Session.findById(registration.session).select(
        "startTime title"
    );

    if (mongoSession) {
        sessionQuery = sessionQuery.session(mongoSession);
    }

    const session = await sessionQuery;

    if (
        !allowStarted &&
        session &&
        new Date(session.startTime).getTime() <= Date.now()
    ) {
        return {
            error: {
                status: 400,
                message: "A session that has started cannot be cancelled."
            }
        };
    }

    registration.status = "Cancelled";

    if (mongoSession) {
        await registration.save({ session: mongoSession });
    } else {
        await registration.save();
    }

    return { registration, session };
};

const notifySessionRegistrationCancelled = async ({
    req,
    attendeeId,
    registration,
    session
}) => {
    await createNotification({
        recipient: attendeeId,
        type: "SessionRegistration",
        title: "Session registration cancelled",
        message: `Session registration cancelled for "${session?.title || "Session"}".`,
        data: {
            sessionId: registration.session,
            expoId: registration.expo,
            registrationId: registration._id
        }
    });

    await logActivity(req, {
        action: "SESSION_REGISTRATION_CANCELLED",
        entityType: "SessionRegistration",
        entityId: registration._id,
        description: "Attendee cancelled a session registration"
    });
};

// =====================================
// REGISTER FOR A SESSION
// =====================================

const registerSession = async (req, res, next) => {
    try {
        const { sessionId } = req.params;
        const attendeeId = req.user._id;
        const force = req.body?.force === true;

        if (!isValidId(sessionId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid Session ID."
            });
        }

        const outcome = await withSessionLock(
            String(sessionId),
            async () => {
                const session = await Session.findById(sessionId);

                if (!session) {
                    return { error: { status: 404, message: "Session not found." } };
                }

                if (session.status === "Cancelled") {
                    return {
                        error: {
                            status: 400,
                            message: "Registration is not available for a cancelled session."
                        }
                    };
                }

                if (session.status !== "Scheduled") {
                    return {
                        error: {
                            status: 400,
                            message: "Registration is not available for this session."
                        }
                    };
                }

                const expo = await Expo.findById(session.expo);

                if (
                    !expo ||
                    expo.status !== "Published" ||
                    expo.isPublished !== true
                ) {
                    return {
                        error: {
                            status: 404,
                            message: "This session is not available."
                        }
                    };
                }

                const expoRegistration = await ExpoRegistration.findOne({
                    expo: session.expo,
                    attendee: attendeeId,
                    status: { $in: ["Registered", "Attended"] }
                });

                if (!expoRegistration) {
                    return {
                        error: {
                            status: 403,
                            code: "EXPO_REGISTRATION_REQUIRED",
                            message: "Please register for this expo before joining its sessions."
                        }
                    };
                }

                if (
                    expo.registrationDeadline &&
                    new Date(expo.registrationDeadline).getTime() < Date.now()
                ) {
                    return {
                        error: {
                            status: 400,
                            message: "The registration deadline has passed."
                        }
                    };
                }

                if (new Date(session.startTime).getTime() <= Date.now()) {
                    return {
                        error: {
                            status: 400,
                            message: "This session has already started."
                        }
                    };
                }

                let existing = await SessionRegistration.findOne({
                    session: sessionId,
                    attendee: attendeeId
                });

                if (existing && existing.status !== "Cancelled") {
                    return {
                        error: {
                            status: 409,
                            message: "You are already registered for this session."
                        }
                    };
                }

                const booked = await SessionRegistration.countDocuments({
                    session: sessionId,
                    status: { $in: ["Registered", "Attended"] }
                });

                const capacity = Number.isFinite(Number(session.capacity))
                    ? Number(session.capacity)
                    : null;

                if (capacity !== null && booked >= capacity) {
                    return {
                        error: {
                            status: 400,
                            code: "SESSION_FULL",
                            message: "This session is fully booked."
                        }
                    };
                }

                if (!force) {
                    const activeRegistrations = await SessionRegistration.find({
                        attendee: attendeeId,
                        status: { $in: ["Registered", "Attended"] },
                        session: { $ne: session._id }
                    })
                        .populate("session", "title startTime endTime status")
                        .lean();

                    const overlap = activeRegistrations.find((item) => {
                        const other = item.session;
                        if (!other?.startTime || !other?.endTime) return false;
                        if (other.status === "Cancelled") return false;
                        const startA = new Date(session.startTime).getTime();
                        const endA = new Date(session.endTime).getTime();
                        const startB = new Date(other.startTime).getTime();
                        const endB = new Date(other.endTime).getTime();
                        return startA < endB && endA > startB;
                    });

                    if (overlap?.session) {
                        return {
                            error: {
                                status: 409,
                                code: "CONFLICT_OVERLAP",
                                message: "This session overlaps with another registered session.",
                                overlap: {
                                    sessionId: overlap.session._id,
                                    title: overlap.session.title,
                                    startTime: overlap.session.startTime,
                                    endTime: overlap.session.endTime
                                }
                            }
                        };
                    }
                }

                if (existing) {
                    existing.status = "Registered";
                    existing.registeredAt = new Date();
                    await existing.save();
                    return {
                        registration: existing,
                        created: false,
                        sessionStart: session.startTime,
                        sessionTitle: session.title
                    };
                }

                const createdRegistration = await SessionRegistration.create({
                    session: sessionId,
                    expo: session.expo,
                    attendee: attendeeId
                });
                return {
                    registration: createdRegistration,
                    created: true,
                    sessionStart: session.startTime,
                    sessionTitle: session.title
                };
            }
        );

        if (outcome.error) {
            return res.status(outcome.error.status).json({
                success: false,
                message: outcome.error.message,
                code: outcome.error.code,
                overlap: outcome.error.overlap
            });
        }

        const { registration, created, sessionStart } = outcome;

        // Schedule a duplicate-safe reminder for this session.
        try {
            await Reminder.updateOne(
                { session: sessionId, attendee: attendeeId },
                {
                    $setOnInsert: {
                        expo: registration.expo,
                        scheduledFor: new Date(
                            new Date(sessionStart).getTime() - 60 * 60 * 1000
                        ),
                        status: "Pending"
                    }
                },
                { upsert: true }
            );
        } catch (reminderError) {
            console.error("Reminder scheduling failed:", reminderError.message);
        }

        await createNotification({
            recipient: attendeeId,
            type: "SessionRegistration",
            title: "Session registered",
            message: `Registered for session "${outcome.sessionTitle || "Session"}".`,
            data: {
                sessionId,
                expoId: registration.expo,
                registrationId: registration._id
            }
        });

        await logActivity(req, {
            action: "SESSION_REGISTERED",
            entityType: "SessionRegistration",
            entityId: registration._id,
            description: "Attendee registered for a session"
        });

        return res.status(created ? 201 : 200).json({
            success: true,
            message: created
                ? "Session registration successful."
                : "Session registration reactivated.",
            registration
        });
    } catch (error) {
        next(error);
    }
};

// =====================================
// GET MY SESSION REGISTRATIONS
// =====================================

const getMyRegistrations = async (req, res, next) => {
    try {
        const registrations = await SessionRegistration.find({
            attendee: req.user._id,
            status: { $in: ["Registered", "Attended"] }
        })
            .populate("session")
            .populate("expo", "title venue city")
            .sort({ registeredAt: -1 });

        return res.status(200).json({
            success: true,
            totalRegistrations: registrations.length,
            registrations
        });
    } catch (error) {
        next(error);
    }
};

// =====================================
// CANCEL SESSION REGISTRATION
// =====================================

const cancelRegistration = async (req, res, next) => {
    try {
        const { registrationId } = req.params;

        if (!isValidId(registrationId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid Registration ID."
            });
        }

        const registration = await SessionRegistration.findOne({
            _id: registrationId,
            attendee: req.user._id
        });

        if (!registration) {
            return res.status(404).json({
                success: false,
                message: "Registration not found."
            });
        }

        if (registration.status !== "Registered") {
            return res.status(400).json({
                success: false,
                message: "Only active registrations can be cancelled."
            });
        }

        const outcome = await cancelSessionRegistrationRecord(registration);

        if (outcome.error) {
            return res.status(outcome.error.status).json({
                success: false,
                message: outcome.error.message
            });
        }

        await notifySessionRegistrationCancelled({
            req,
            attendeeId: req.user._id,
            registration: outcome.registration,
            session: outcome.session
        });

        return res.status(200).json({
            success: true,
            message: "Session registration cancelled successfully.",
            registration: outcome.registration
        });
    } catch (error) {
        next(error);
    }
};

const cancelRegistrationBySession = async (req, res, next) => {
    try {
        const { sessionId } = req.params;

        if (!isValidId(sessionId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid Session ID."
            });
        }

        const registration = await SessionRegistration.findOne({
            session: sessionId,
            attendee: req.user._id,
            status: { $in: ["Registered", "Attended"] }
        });

        if (!registration) {
            return res.status(404).json({
                success: false,
                message: "Registration not found."
            });
        }

        req.params.registrationId = String(registration._id);
        return cancelRegistration(req, res, next);
    } catch (error) {
        next(error);
    }
};

module.exports = {
    registerSession,
    getMyRegistrations,
    cancelRegistration,
    cancelRegistrationBySession,
    cancelSessionRegistrationRecord,
    notifySessionRegistrationCancelled
};
