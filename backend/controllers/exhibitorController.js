const mongoose = require("mongoose");

const ExhibitorProfile = require("../models/ExhibitorProfile");
const ExpoApplication = require("../models/ExpoApplication");
const Expo = require("../models/Expo");
const { createNotification } = require("../utils/notify");
const { logActivity } = require("../utils/activity");

const isValidId = (id) => mongoose.Types.ObjectId.isValid(String(id || ""));

// =====================================
// CREATE EXHIBITOR PROFILE
// =====================================
const createProfile = async (req, res, next) => {
    try {
        const {
            companyName,
            description,
            industry,
            website,
            contactNumber,
            address,
            productsServices,
            logo,
            keywords,
            boothStaff,
            documents
        } = req.body;

        const existingProfile = await ExhibitorProfile.findOne({
            user: req.user._id
        });

        if (existingProfile) {
            return res.status(400).json({
                success: false,
                message: "Exhibitor profile already exists."
            });
        }

        const profile = await ExhibitorProfile.create({
            user: req.user._id,
            companyName,
            description,
            industry,
            website,
            contactNumber,
            address,
            productsServices,
            logo,
            keywords: keywords || [],
            boothStaff: boothStaff || [],
            documents: documents || []
        });

        await logActivity(req, {
            action: "EXHIBITOR_PROFILE_CREATED",
            entityType: "ExhibitorProfile",
            entityId: profile._id,
            description: `Profile created for ${companyName}`
        });

        return res.status(201).json({
            success: true,
            message: "Exhibitor profile created successfully!",
            profile
        });
    } catch (error) {
        next(error);
    }
};

// =====================================
// GET MY PROFILE
// =====================================
const getMyProfile = async (req, res, next) => {
    try {
        const profile = await ExhibitorProfile.findOne({
            user: req.user._id
        }).populate("user", "fullName email");

        if (!profile) {
            return res.status(404).json({
                success: false,
                message: "Exhibitor profile not found."
            });
        }

        return res.status(200).json({
            success: true,
            profile
        });
    } catch (error) {
        next(error);
    }
};

// =====================================
// UPDATE MY PROFILE
// =====================================
const updateProfile = async (req, res, next) => {
    try {
        const allowedFields = [
            "companyName",
            "description",
            "industry",
            "website",
            "contactNumber",
            "address",
            "productsServices",
            "logo",
            "keywords",
            "boothStaff",
            "documents"
        ];

        const updates = {};

        allowedFields.forEach((field) => {
            if (req.body[field] !== undefined) {
                updates[field] = req.body[field];
            }
        });

        const profile = await ExhibitorProfile.findOneAndUpdate(
            { user: req.user._id },
            { $set: updates },
            { new: true, runValidators: true }
        );

        if (!profile) {
            return res.status(404).json({
                success: false,
                message: "Exhibitor profile not found."
            });
        }

        await logActivity(req, {
            action: "EXHIBITOR_PROFILE_UPDATED",
            entityType: "ExhibitorProfile",
            entityId: profile._id,
            description: "Exhibitor profile updated"
        });

        return res.status(200).json({
            success: true,
            message: "Profile updated successfully!",
            profile
        });
    } catch (error) {
        next(error);
    }
};

// =====================================
// APPLY FOR EXPO
// =====================================
const applyForExpo = async (req, res, next) => {
    try {
        const { boothRequirements, message } = req.body;
        const { expoId } = req.params;

        if (!isValidId(expoId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid Expo ID."
            });
        }

        const profile = await ExhibitorProfile.findOne({
            user: req.user._id
        });

        if (!profile) {
            return res.status(400).json({
                success: false,
                message: "Please create your exhibitor profile first."
            });
        }

        const expo = await Expo.findOne({
            _id: expoId,
            status: "Published",
            isPublished: true
        });

        if (!expo) {
            return res.status(404).json({
                success: false,
                message: "Published Expo not found."
            });
        }

        if (
            expo.registrationDeadline &&
            new Date(expo.registrationDeadline).getTime() < Date.now()
        ) {
            return res.status(400).json({
                success: false,
                message: "The application deadline has passed."
            });
        }

        const existingApplication = await ExpoApplication.findOne({
            expo: expoId,
            exhibitor: req.user._id
        });

        if (existingApplication) {
            return res.status(400).json({
                success: false,
                message: "You have already applied for this Expo."
            });
        }

        const application = await ExpoApplication.create({
            expo: expoId,
            exhibitor: req.user._id,
            company: profile._id,
            boothRequirements,
            message
        });

        const organizers = await Expo.findById(expoId).select("organizer");
        if (organizers?.organizer) {
            await createNotification({
                recipient: organizers.organizer,
                type: "System",
                title: "New exhibitor application",
                message: `${profile.companyName} applied for ${expo.title}.`,
                data: { expoId, applicationId: application._id }
            });
        }

        await logActivity(req, {
            action: "EXPO_APPLICATION_SUBMITTED",
            entityType: "ExpoApplication",
            entityId: application._id,
            description: `Application submitted for ${expo.title}`
        });

        return res.status(201).json({
            success: true,
            message: "Expo application submitted successfully!",
            application
        });
    } catch (error) {
        next(error);
    }
};

// =====================================
// GET MY APPLICATIONS
// =====================================
const getMyApplications = async (req, res, next) => {
    try {
        const applications = await ExpoApplication.find({
            exhibitor: req.user._id
        })
            .populate("expo", "title category city startDate endDate")
            .populate("company", "companyName industry")
            .sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            totalApplications: applications.length,
            applications
        });
    } catch (error) {
        next(error);
    }
};

// =====================================
// GET EXPO APPLICATIONS (ORGANIZER)
// =====================================
const getExpoApplications = async (req, res, next) => {
    try {
        if (!isValidId(req.params.expoId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid Expo ID."
            });
        }

        const expo = await Expo.findOne({
            _id: req.params.expoId,
            organizer: req.user._id
        });

        if (!expo) {
            return res.status(404).json({
                success: false,
                message: "Expo not found or access denied."
            });
        }

        const applications = await ExpoApplication.find({
            expo: expo._id
        })
            .populate("exhibitor", "fullName email")
            .populate("company")
            .populate("expo", "title")
            .sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            totalApplications: applications.length,
            applications
        });
    } catch (error) {
        next(error);
    }
};

// =====================================
// REVIEW APPLICATION (ORGANIZER) — atomic
// =====================================
// GET ALL APPLICATIONS FOR THE ORGANIZER'S EXPOS
// Used by the Organizer Applications panel in "All expos" mode.
// Ownership is enforced: only applications linked to expos owned by req.user.
const getOrganizerApplications = async (req, res, next) => {
    try {
        const expos = await Expo.find({
            organizer: req.user._id
        }).select("_id");
        const expoIds = expos.map((expo) => expo._id);

        const applications = await ExpoApplication.find({
            expo: { $in: expoIds }
        })
            .populate("exhibitor", "fullName email")
            .populate("company")
            .populate("expo", "title")
            .sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            totalApplications: applications.length,
            applications
        });
    } catch (error) {
        next(error);
    }
};

const reviewApplication = async (req, res, next) => {
    try {
        const { status, organizerResponse } = req.body;

        if (!["Approved", "Rejected"].includes(status)) {
            return res.status(400).json({
                success: false,
                message: "Status must be Approved or Rejected."
            });
        }

        if (!isValidId(req.params.applicationId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid application ID."
            });
        }

        const application = await ExpoApplication.findById(
            req.params.applicationId
        );

        if (!application) {
            return res.status(404).json({
                success: false,
                message: "Application not found."
            });
        }

        const expo = await Expo.findOne({
            _id: application.expo,
            organizer: req.user._id
        });

        if (!expo) {
            return res.status(403).json({
                success: false,
                message: "You are not authorized to review this application."
            });
        }

        // Conditional update: only a still-Pending application can change.
        const reviewed = await ExpoApplication.findOneAndUpdate(
            { _id: application._id, status: "Pending" },
            {
                $set: {
                    status,
                    organizerResponse: organizerResponse || "",
                    reviewedAt: new Date()
                }
            },
            { new: true, runValidators: true }
        );

        if (!reviewed) {
            return res.status(400).json({
                success: false,
                message: "This application has already been reviewed."
            });
        }

        await createNotification({
            recipient: reviewed.exhibitor,
            type: status === "Approved" ? "ApplicationApproved" : "ApplicationRejected",
            title: `Application ${status.toLowerCase()}`,
            message: `Your application for ${expo.title} was ${status.toLowerCase()}.`,
            data: { expoId: expo._id, applicationId: reviewed._id }
        });

        await logActivity(req, {
            action: "APPLICATION_REVIEWED",
            entityType: "ExpoApplication",
            entityId: reviewed._id,
            description: `Application ${status.toLowerCase()} for ${expo.title}`
        });

        return res.status(200).json({
            success: true,
            message: `Application ${status.toLowerCase()} successfully!`,
            application: reviewed
        });
    } catch (error) {
        next(error);
    }
};

module.exports = {
    createProfile,
    getMyProfile,
    updateProfile,
    applyForExpo,
    getMyApplications,
    getExpoApplications,
    getOrganizerApplications,
    reviewApplication
};
