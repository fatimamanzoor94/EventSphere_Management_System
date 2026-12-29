
const Speaker = require("../models/Speaker");
const Expo = require("../models/Expo");
const mongoose = require("mongoose");

// ============================================
// HELPER: VALIDATE OBJECT ID
// ============================================

const isValidObjectId = (id) => {
    return mongoose.Types.ObjectId.isValid(id);
};


// ============================================
// HELPER: CHECK EXPO OWNERSHIP
// ============================================

const checkExpoAccess = async (expoId, user) => {
    if (!isValidObjectId(expoId)) {
        return null;
    }

    // Admin can access any Expo
    if (user.role === "Admin") {
        return await Expo.findById(expoId);
    }

    // Organizer can access only their own Expo
    return await Expo.findOne({
        _id: expoId,
        organizer: user._id
    });
};


// ============================================
// 1. CREATE SPEAKER
// ============================================

const createSpeaker = async (req, res) => {
    try {
        const {
            expo,
            fullName,
            designation,
            organization,
            email,
            bio,
            profileImage,
            expertise
        } = req.body;

        if (!expo || !fullName || !designation || !email) {
            return res.status(400).json({
                success: false,
                message: "Please provide all required Speaker details."
            });
        }

        const existingExpo = await checkExpoAccess(expo, req.user);

        if (!existingExpo) {
            return res.status(404).json({
                success: false,
                message: "Expo not found or you do not have permission."
            });
        }

        const speaker = await Speaker.create({
            expo,
            fullName,
            designation,
            organization,
            email,
            bio,
            profileImage,
            expertise
        });

        return res.status(201).json({
            success: true,
            message: "Speaker created successfully.",
            speaker
        });

    } catch (error) {
        console.error("Create Speaker Error:", error.message);

        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
};


// ============================================
// 2. GET ALL SPEAKERS OF AN EXPO
// ============================================

const getSpeakersByExpo = async (req, res, next) => {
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
            filter.status = "Active";
        }

        // Explicitly exclude email addresses from the public directory.
        const speakers = await Speaker.find(filter)
            .select("-email")
            .sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            message: "Speakers fetched successfully.",
            totalSpeakers: speakers.length,
            speakers
        });
    } catch (error) {
        next(error);
    }
};


// ============================================
// 3. GET SINGLE SPEAKER
// ============================================

const getSpeakerById = async (req, res, next) => {
    try {
        const { id } = req.params;

        if (!isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid Speaker ID."
            });
        }

        const speaker = await Speaker.findById(id)
            .select("-email")
            .populate("expo", "title venue city organizer status isPublished");

        if (!speaker) {
            return res.status(404).json({
                success: false,
                message: "Speaker not found."
            });
        }

        const canManage =
            req.user &&
            (req.user.role === "Admin" ||
                String(speaker.expo?.organizer) === String(req.user._id));
        const isPublic =
            speaker.expo?.status === "Published" &&
            speaker.expo?.isPublished === true;

        if (!isPublic && !canManage) {
            return res.status(404).json({
                success: false,
                message: "Speaker not found."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Speaker details fetched successfully.",
            speaker
        });
    } catch (error) {
        next(error);
    }
};


// ============================================
// 4. UPDATE SPEAKER
// ============================================

const updateSpeaker = async (req, res) => {
    try {
        const { id } = req.params;

        if (!isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid Speaker ID."
            });
        }

        const speaker = await Speaker.findById(id);

        if (!speaker) {
            return res.status(404).json({
                success: false,
                message: "Speaker not found."
            });
        }

        const existingExpo = await checkExpoAccess(
            speaker.expo.toString(),
            req.user
        );

        if (!existingExpo) {
            return res.status(403).json({
                success: false,
                message: "You do not have permission to update this Speaker."
            });
        }

        const allowedFields = [
            "fullName",
            "designation",
            "organization",
            "email",
            "bio",
            "profileImage",
            "expertise",
            "status"
        ];

        for (const field of allowedFields) {
            if (req.body[field] !== undefined) {
                speaker[field] = req.body[field];
            }
        }

        const updatedSpeaker = await speaker.save();

        return res.status(200).json({
            success: true,
            message: "Speaker updated successfully.",
            speaker: updatedSpeaker
        });

    } catch (error) {
        console.error("Update Speaker Error:", error.message);

        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
};


// ============================================
// 5. DELETE SPEAKER
// ============================================

const deleteSpeaker = async (req, res) => {
    try {
        const { id } = req.params;

        if (!isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid Speaker ID."
            });
        }

        const speaker = await Speaker.findById(id);

        if (!speaker) {
            return res.status(404).json({
                success: false,
                message: "Speaker not found."
            });
        }

        const existingExpo = await checkExpoAccess(
            speaker.expo.toString(),
            req.user
        );

        if (!existingExpo) {
            return res.status(403).json({
                success: false,
                message: "You do not have permission to delete this Speaker."
            });
        }

        await speaker.deleteOne();

        return res.status(200).json({
            success: true,
            message: "Speaker deleted successfully."
        });

    } catch (error) {
        console.error("Delete Speaker Error:", error.message);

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
    createSpeaker,
    getSpeakersByExpo,
    getSpeakerById,
    updateSpeaker,
    deleteSpeaker
};
