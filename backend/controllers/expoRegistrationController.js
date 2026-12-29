const mongoose = require("mongoose");

const Expo = require("../models/Expo");
const ExpoRegistration = require("../models/ExpoRegistration");
const SessionRegistration = require("../models/SessionRegistration");
const {
    cancelSessionRegistrationRecord,
    notifySessionRegistrationCancelled
} = require("./sessionRegistrationController");
const { createNotification } = require("../utils/notify");
const { logActivity } = require("../utils/activity");

const isValidId = (id) => mongoose.Types.ObjectId.isValid(String(id || ""));

const createHttpError = (statusCode, message) => {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
};

const isTransactionUnsupported = (error) => {
    const message = String(error?.message || "");

    return (
        error?.code === 20 ||
        /transaction numbers are only allowed/i.test(message) ||
        /does not support transactions/i.test(message) ||
        /transactions are not supported/i.test(message) ||
        /replica set member or mongos/i.test(message)
    );
};

// =====================================
// REGISTER FOR EXPO
// =====================================

const registerForExpo = async (req, res, next) => {
    try {
        const { expoId } = req.params;

        if (!isValidId(expoId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid Expo ID."
            });
        }

        const expo = await Expo.findById(expoId);

        if (!expo) {
            return res.status(404).json({
                success: false,
                message: "Expo not found."
            });
        }

        // Match the filters used by public search and other workflows: an
        // expo must be both published and marked as published.
        if (expo.status !== "Published" || expo.isPublished !== true) {
            return res.status(400).json({
                success: false,
                message: "Registration is only available for published Expos."
            });
        }

        if (
            expo.registrationDeadline &&
            new Date(expo.registrationDeadline).getTime() < Date.now()
        ) {
            return res.status(400).json({
                success: false,
                message: "The registration deadline has passed."
            });
        }

        if (
            expo.capacity != null &&
            (await ExpoRegistration.countDocuments({
                expo: expoId,
                status: { $in: ["Registered", "Attended"] }
            })) >= expo.capacity
        ) {
            return res.status(400).json({
                success: false,
                message: "This Expo has reached its registration capacity."
            });
        }

        const existingRegistration = await ExpoRegistration.findOne({
            expo: expoId,
            attendee: req.user._id
        });

        if (
            existingRegistration &&
            existingRegistration.status !== "Cancelled"
        ) {
            return res.status(409).json({
                success: false,
                message: "You are already registered for this Expo."
            });
        }

        let registration;
        let created = true;

        if (existingRegistration) {
            existingRegistration.status = "Registered";
            existingRegistration.registeredAt = new Date();
            await existingRegistration.save();
            registration = existingRegistration;
            created = false;
        } else {
            registration = await ExpoRegistration.create({
                expo: expoId,
                attendee: req.user._id
            });
        }

        await createNotification({
            recipient: req.user._id,
            type: "ExpoRegistration",
            title: "Expo registration confirmed",
            message: `You are registered for ${expo.title}.`,
            data: { expoId, registrationId: registration._id }
        });

        await logActivity(req, {
            action: "EXPO_REGISTERED",
            entityType: "ExpoRegistration",
            entityId: registration._id,
            description: `Attendee registered for expo ${expo.title}`
        });

        return res.status(created ? 201 : 200).json({
            success: true,
            message: created
                ? "Expo registration successful."
                : "Expo registration reactivated.",
            registration
        });
    } catch (error) {
        next(error);
    }
};

// =====================================
// GET MY EXPO REGISTRATIONS
// =====================================

const getMyExpoRegistrations = async (req, res, next) => {
    try {
        const registrations = await ExpoRegistration.find({
            attendee: req.user._id,
            status: { $in: ["Registered", "Attended"] }
        })
            .populate("expo", "title venue city startDate endDate bannerImage status")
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
// CANCEL EXPO REGISTRATION
// =====================================

/**
 * Cancel the expo registration and every active session registration for the
 * same attendee in that expo. Session rows are cancelled first so a fallback
 * without transactions never leaves active sessions behind a cancelled expo.
 */
const cancelExpoRegistrationAndSessions = async ({
    registrationId,
    attendeeId,
    mongoSession = null
}) => {
    let registrationQuery = ExpoRegistration.findOne({
        _id: registrationId,
        attendee: attendeeId
    });

    if (mongoSession) {
        registrationQuery = registrationQuery.session(mongoSession);
    }

    const registration = await registrationQuery;

    if (!registration) {
        throw createHttpError(404, "Expo registration not found.");
    }

    if (registration.status !== "Registered") {
        throw createHttpError(400, "Only active registrations can be cancelled.");
    }

    let sessionRegistrationQuery = SessionRegistration.find({
        attendee: attendeeId,
        expo: registration.expo,
        status: "Registered"
    });

    if (mongoSession) {
        sessionRegistrationQuery = sessionRegistrationQuery.session(mongoSession);
    }

    const sessionRegistrations = await sessionRegistrationQuery;
    const cancelledRegistrations = [];
    const cancelledSessions = [];

    for (const sessionRegistration of sessionRegistrations) {
        const outcome = await cancelSessionRegistrationRecord(
            sessionRegistration,
            {
                mongoSession,
                allowStarted: true
            }
        );

        if (outcome.error) {
            throw createHttpError(outcome.error.status, outcome.error.message);
        }

        cancelledRegistrations.push(outcome.registration);
        cancelledSessions.push(outcome.session);
    }

    registration.status = "Cancelled";

    if (mongoSession) {
        await registration.save({ session: mongoSession });
    } else {
        await registration.save();
    }

    return {
        registration,
        cancelledRegistrations,
        cancelledSessions
    };
};

const cancelExpoRegistration = async (req, res, next) => {
    try {
        const { registrationId } = req.params;

        if (!isValidId(registrationId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid registration ID."
            });
        }

        let outcome;
        let mongoSession = null;

        try {
            mongoSession = await mongoose.startSession();

            await mongoSession.withTransaction(async () => {
                outcome = await cancelExpoRegistrationAndSessions({
                    registrationId,
                    attendeeId: req.user._id,
                    mongoSession
                });
            });
        } catch (error) {
            if (!isTransactionUnsupported(error)) {
                throw error;
            }

            // Local standalone MongoDB servers do not support transactions.
            // The helper writes session cancellations before the expo record,
            // so an interruption cannot leave active sessions without a parent.
            if (mongoSession) {
                try {
                    await mongoSession.endSession();
                } catch (sessionEndError) {
                    // Fall through and use a clean session for the fallback path.
                }

                mongoSession = null;
            }

            try {
                outcome = await cancelExpoRegistrationAndSessions({
                    registrationId,
                    attendeeId: req.user._id
                });
            } catch (fallbackError) {
                if (fallbackError.statusCode) {
                    throw fallbackError;
                }

                throw createHttpError(
                    500,
                    "Unable to cancel all session registrations. Your expo registration has not been cancelled. Please try again."
                );
            }
        } finally {
            if (mongoSession) {
                await mongoSession.endSession();
            }
        }

        for (let index = 0; index < outcome.cancelledRegistrations.length; index += 1) {
            try {
                await notifySessionRegistrationCancelled({
                    req,
                    attendeeId: req.user._id,
                    registration: outcome.cancelledRegistrations[index],
                    session: outcome.cancelledSessions[index]
                });
            } catch (notificationError) {
                // Cancellation already committed; notifications are best-effort.
                console.error(
                    "Session cancellation notification failed:",
                    notificationError.message
                );
            }
        }

        await logActivity(req, {
            action: "EXPO_REGISTRATION_CANCELLED",
            entityType: "ExpoRegistration",
            entityId: outcome.registration._id,
            description: "Attendee cancelled an expo registration"
        });

        return res.status(200).json({
            success: true,
            message: "Expo registration cancelled successfully.",
            registration: outcome.registration,
            cancelledSessions: outcome.cancelledRegistrations.length
        });
    } catch (error) {
        if (error.statusCode) {
            return res.status(error.statusCode).json({
                success: false,
                message: error.message
            });
        }

        next(error);
    }
};

module.exports = {
    registerForExpo,
    getMyExpoRegistrations,
    cancelExpoRegistration
};
