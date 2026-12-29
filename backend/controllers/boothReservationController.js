
const mongoose = require("mongoose");

const BoothReservation = require("../models/BoothReservation");
const Booth = require("../models/Booth");
const Expo = require("../models/Expo");
const ExpoApplication = require("../models/ExpoApplication");
const ExhibitorProfile = require("../models/ExhibitorProfile");
const { createNotification } = require("../utils/notify");
const { logActivity } = require("../utils/activity");
const { emitToRoom } = require("../utils/socket");
const { AVAILABLE_STATUSES } = require("../utils/venueRules");

const emitBoothChanged = (expoId, boothId, status) => {
    try {
        emitToRoom(`expo:${expoId}`, "booth:changed", { expoId, boothId, status });
    } catch (error) {
        console.error("Booth real-time emit failed:", error.message);
    }
};

// ============================================
// 1. CREATE BOOTH RESERVATION (EXHIBITOR)
// ============================================

const createReservation = async (req, res, next) => {
    try {
        const { boothId } = req.params;
        const { message } = req.body;

        // Validate Booth ID
        if (!mongoose.Types.ObjectId.isValid(boothId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid Booth ID."
            });
        }

        // Check exhibitor profile
        const profile = await ExhibitorProfile.findOne({
            user: req.user._id
        });

        if (!profile) {
            return res.status(400).json({
                success: false,
                message: "Please create your exhibitor profile first."
            });
        }

        // Find Booth
        const booth = await Booth.findById(boothId);

        if (!booth) {
            return res.status(404).json({
                success: false,
                message: "Booth not found."
            });
        }

        // Check Expo
        const expo = await Expo.findOne({
            _id: booth.expo,
            status: "Published",
            isPublished: true
        });

        if (!expo) {
            return res.status(400).json({
                success: false,
                message: "This Expo is not currently accepting reservations."
            });
        }

        // Check whether exhibitor's Expo application is approved
        const application = await ExpoApplication.findOne({
            expo: booth.expo,
            exhibitor: req.user._id,
            status: "Approved"
        });

        if (!application) {
            return res.status(403).json({
                success: false,
                message: "Your Expo application must be approved before requesting a booth."
            });
        }

        // Check Booth availability
        if (!AVAILABLE_STATUSES.includes(booth.status)) {
            return res.status(400).json({
                success: false,
                message: "This Booth is not available."
            });
        }

        // Check existing active reservation
        const existingReservation = await BoothReservation.findOne({
            booth: boothId,
            exhibitor: req.user._id,
            status: { $in: ["Pending", "Approved"] }
        });

        if (existingReservation) {
            return res.status(400).json({
                success: false,
                message: "You already have an active reservation for this Booth."
            });
        }

        // Create reservation request
        const reservation = await BoothReservation.create({
            expo: booth.expo,
            booth: booth._id,
            exhibitor: req.user._id,
            message: message || "",
            status: "Pending"
        });

        return res.status(201).json({
            success: true,
            message: "Booth reservation request submitted successfully.",
            reservation
        });

    } catch (error) {
        next(error);
    }
};


// ============================================
// 2. GET MY RESERVATIONS (EXHIBITOR)
// ============================================

const getMyReservations = async (req, res, next) => {
    try {
        const reservations = await BoothReservation.find({
            exhibitor: req.user._id
        })
            .populate("expo", "title category city startDate endDate")
            .populate("booth", "boothNumber boothName price size location status")
            .populate("reviewedBy", "fullName email")
            .sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            count: reservations.length,
            reservations
        });

    } catch (error) {
        next(error);
    }
};


// ============================================
// 3. GET EXPO RESERVATIONS (ORGANIZER)
// ============================================

const getExpoReservations = async (req, res, next) => {
    try {
        const { expoId } = req.params;

        // Validate Expo ID
        if (!mongoose.Types.ObjectId.isValid(expoId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid Expo ID."
            });
        }

        // Check Expo ownership
        const expo = await Expo.findOne({
            _id: expoId,
            organizer: req.user._id
        });

        if (!expo) {
            return res.status(404).json({
                success: false,
                message: "Expo not found or access denied."
            });
        }

        // Get all reservations of this Expo
        const reservations = await BoothReservation.find({
            expo: expoId
        })
            .populate("exhibitor", "fullName email")
            .populate("booth", "boothNumber boothName price size location status")
            .populate("reviewedBy", "fullName email")
            .populate("expo", "title")
            .sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            expo: {
                id: expo._id,
                title: expo.title
            },
            count: reservations.length,
            reservations
        });

    } catch (error) {
        next(error);
    }
};


// ============================================
// 4. REVIEW RESERVATION (ORGANIZER)
// ============================================

// GET ALL RESERVATIONS FOR THE ORGANIZER'S EXPOS
// Used by the Organizer Reservations panel in "All expos" mode.
// Ownership is enforced: only reservations linked to expos owned by req.user.
const getOrganizerReservations = async (req, res, next) => {
    try {
        const expos = await Expo.find({
            organizer: req.user._id
        }).select("_id");
        const expoIds = expos.map((expo) => expo._id);

        const reservations = await BoothReservation.find({
            expo: { $in: expoIds }
        })
            .populate("exhibitor", "fullName email")
            .populate("booth", "boothNumber boothName price size location status")
            .populate("reviewedBy", "fullName email")
            .populate("expo", "title")
            .sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            count: reservations.length,
            totalReservations: reservations.length,
            reservations
        });
    } catch (error) {
        next(error);
    }
};

const reviewReservation = async (req, res, next) => {
    let session;

    try {
        const { reservationId } = req.params;
        const { status, rejectionReason } = req.body;

        // Validate Reservation ID
        if (!mongoose.Types.ObjectId.isValid(reservationId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid Reservation ID."
            });
        }

        // Validate status
        if (!["Approved", "Rejected"].includes(status)) {
            return res.status(400).json({
                success: false,
                message: "Status must be Approved or Rejected."
            });
        }

        // Rejection reason required
        if (
            status === "Rejected" &&
            (typeof rejectionReason !== "string" || !rejectionReason.trim())
        ) {
            return res.status(400).json({
                success: false,
                message: "Please provide a rejection reason."
            });
        }

        session = await mongoose.startSession();

        let updatedReservation;
        let updatedBooth;
        const reviewStartedAt = new Date();

        await session.withTransaction(async () => {

            // Find reservation inside transaction
            const reservation = await BoothReservation.findById(
                reservationId
            ).session(session);

            if (!reservation) {
                throw Object.assign(
                    new Error("Reservation not found."),
                    { statusCode: 404 }
                );
            }

            // Verify Expo ownership
            const expo = await Expo.findOne({
                _id: reservation.expo,
                organizer: req.user._id
            }).session(session);

            if (!expo) {
                throw Object.assign(
                    new Error("You cannot review reservations for another Organizer's Expo."),
                    { statusCode: 403 }
                );
            }

            // Only Pending reservations can be reviewed
            if (reservation.status !== "Pending") {
                throw Object.assign(
                    new Error("Only Pending reservations can be reviewed."),
                    { statusCode: 400 }
                );
            }

            // ====================================
            // APPROVE RESERVATION
            // ====================================

            if (status === "Approved") {

                // Reserve booth only if it is still available
                updatedBooth = await Booth.findOneAndUpdate(
                    {
                        _id: reservation.booth,
                        expo: reservation.expo,
                        status: { $in: AVAILABLE_STATUSES },
                        assignedExhibitor: null
                    },
                    {
                        $set: {
                            status: "Reserved",
                            assignedExhibitor: reservation.exhibitor
                        }
                    },
                    {
                        new: true,
                        session
                    }
                );

                if (!updatedBooth) {
                    throw Object.assign(
                        new Error("This Booth is no longer available."),
                        { statusCode: 409 }
                    );
                }

                // Approve selected reservation
                updatedReservation =
                    await BoothReservation.findOneAndUpdate(
                        {
                            _id: reservationId,
                            status: "Pending"
                        },
                        {
                            $set: {
                                status: "Approved",
                                reviewedBy: req.user._id,
                                reviewedAt: new Date(),
                                rejectionReason: ""
                            }
                        },
                        {
                            new: true,
                            runValidators: true,
                            session
                        }
                    );

                if (!updatedReservation) {
                    throw Object.assign(
                        new Error("Reservation status changed. Please refresh."),
                        { statusCode: 409 }
                    );
                }

                // Automatically reject other pending requests
                // for this booth
                await BoothReservation.updateMany(
                    {
                        booth: reservation.booth,
                        _id: { $ne: reservation._id },
                        status: "Pending"
                    },
                    {
                        $set: {
                            status: "Rejected",
                            reviewedBy: req.user._id,
                            reviewedAt: new Date(),
                            rejectionReason: "This Booth has been assigned to another exhibitor."
                        }
                    },
                    { session }
                );
            }

            // ====================================
            // REJECT RESERVATION
            // ====================================

            else {
                updatedReservation =
                    await BoothReservation.findOneAndUpdate(
                        {
                            _id: reservationId,
                            status: "Pending"
                        },
                        {
                            $set: {
                                status: "Rejected",
                                reviewedBy: req.user._id,
                                reviewedAt: new Date(),
                                rejectionReason: rejectionReason.trim()
                            }
                        },
                        {
                            new: true,
                            runValidators: true,
                            session
                        }
                    );

                if (!updatedReservation) {
                    throw Object.assign(
                        new Error("Reservation status changed. Please refresh."),
                        { statusCode: 409 }
                    );
                }
            }
        });

        // Notify the reviewed exhibitor and anyone auto-rejected. Best-effort:
        // notification failures must not undo a completed reservation review.
        try {
            await createNotification({
                recipient: updatedReservation.exhibitor,
                type: status === "Approved" ? "ReservationApproved" : "ReservationRejected",
                title: `Booth reservation ${status.toLowerCase()}`,
                message:
                    status === "Approved"
                        ? "Your booth reservation was approved."
                        : `Your booth reservation was rejected. ${updatedReservation.rejectionReason || ""}`.trim(),
                data: {
                    expoId: updatedReservation.expo,
                    boothId: updatedReservation.booth,
                    reservationId: updatedReservation._id
                }
            });

            if (status === "Approved") {
                const autoRejected = await BoothReservation.find({
                    booth: updatedReservation.booth,
                    status: "Rejected",
                    reviewedAt: { $gte: reviewStartedAt }
                }).select("exhibitor");

                await Promise.all(
                    autoRejected
                        .filter((item) =>
                            String(item.exhibitor) !==
                            String(updatedReservation.exhibitor)
                        )
                        .map((item) =>
                            createNotification({
                                recipient: item.exhibitor,
                                type: "ReservationRejected",
                                title: "Booth reservation updated",
                                message:
                                    "This booth has been assigned to another exhibitor.",
                                data: {
                                    expoId: updatedReservation.expo,
                                    boothId: updatedReservation.booth
                                }
                            })
                        )
                );
            }
        } catch (notificationError) {
            console.error("Reservation notification failed:", notificationError.message);
        }

        await logActivity(req, {
            action: "RESERVATION_REVIEWED",
            entityType: "BoothReservation",
            entityId: updatedReservation._id,
            description: `Reservation ${status.toLowerCase()}`
        });

        emitBoothChanged(
            updatedReservation.expo,
            updatedReservation.booth,
            status === "Approved"
                ? updatedBooth?.status || "Reserved"
                : "Available"
        );

        return res.status(200).json({
            success: true,
            message: status === "Approved"
                ? "Booth reservation approved successfully. Other pending requests for this booth have been rejected."
                : "Booth reservation rejected successfully.",
            reservation: updatedReservation,
            ...(status === "Approved" && { booth: updatedBooth })
        });

    } catch (error) {
        if (error.statusCode) {
            return res.status(error.statusCode).json({
                success: false,
                message: error.message
            });
        }

        next(error);

    } finally {
        if (session) {
            await session.endSession();
        }
    }
};


// ============================================
// 5. CANCEL RESERVATION (EXHIBITOR)
// ============================================

const cancelReservation = async (req, res, next) => {
    let session;

    try {
        const { reservationId } = req.params;

        // Validate Reservation ID
        if (!mongoose.Types.ObjectId.isValid(reservationId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid Reservation ID."
            });
        }

        session = await mongoose.startSession();

        let cancelledReservation;

        await session.withTransaction(async () => {

            // Find exhibitor's own reservation
            const reservation = await BoothReservation.findOne({
                _id: reservationId,
                exhibitor: req.user._id
            }).session(session);

            if (!reservation) {
                throw Object.assign(
                    new Error("Reservation not found."),
                    { statusCode: 404 }
                );
            }

            // Only Pending or Approved reservations can be cancelled
            if (!["Pending", "Approved"].includes(reservation.status)) {
                throw Object.assign(
                    new Error("This reservation cannot be cancelled."),
                    { statusCode: 400 }
                );
            }

            const previousStatus = reservation.status;

            // Update reservation status first
            cancelledReservation =
                await BoothReservation.findOneAndUpdate(
                    {
                        _id: reservationId,
                        exhibitor: req.user._id,
                        status: previousStatus
                    },
                    {
                        $set: {
                            status: "Cancelled"
                        }
                    },
                    {
                        new: true,
                        runValidators: true,
                        session
                    }
                );

            if (!cancelledReservation) {
                throw Object.assign(
                    new Error("Reservation status changed. Please refresh."),
                    { statusCode: 409 }
                );
            }

            // If approved, release the Booth
            if (previousStatus === "Approved") {

                const releasedBooth = await Booth.findOneAndUpdate(
                    {
                        _id: reservation.booth,
                        status: { $in: ["Reserved", "Booked"] },
                        assignedExhibitor: req.user._id
                    },
                    {
                        $set: {
                            status: "Available",
                            assignedExhibitor: null
                        }
                    },
                    {
                        new: true,
                        session
                    }
                );

                if (!releasedBooth) {
                    throw Object.assign(
                        new Error("Unable to release the Booth. Please contact the Organizer."),
                        { statusCode: 409 }
                    );
                }
            }
        });

        emitBoothChanged(
            cancelledReservation.expo,
            cancelledReservation.booth,
            "Available"
        );

        return res.status(200).json({
            success: true,
            message: "Booth reservation cancelled successfully.",
            reservation: cancelledReservation
        });

    } catch (error) {
        if (error.statusCode) {
            return res.status(error.statusCode).json({
                success: false,
                message: error.message
            });
        }

        next(error);

    } finally {
        if (session) {
            await session.endSession();
        }
    }
};


// ============================================
// EXPORT CONTROLLER FUNCTIONS
// ============================================

module.exports = {
    createReservation,
    getMyReservations,
    getExpoReservations,
    getOrganizerReservations,
    reviewReservation,
    cancelReservation
};
