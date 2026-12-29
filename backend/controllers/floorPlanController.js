
const FloorPlan = require("../models/FloorPlan");
const Expo = require("../models/Expo");
const { emitToRoom } = require("../utils/socket");
const mongoose = require("mongoose");

const emitFloorPlanChanged = (expoId, floorPlanId) => {
    try {
        emitToRoom(`expo:${expoId}`, "floorplan:changed", { expoId, floorPlanId });
    } catch (error) {
        console.error("Floor plan real-time emit failed:", error.message);
    }
};

// =====================================
// HELPER: CHECK EXPO OWNERSHIP
// =====================================

const checkExpoOwnership = async (expoId, organizerId) => {
    const expo = await Expo.findById(expoId);

    if (!expo) {
        return {
            authorized: false,
            notFound: true
        };
    }

    if (expo.organizer.toString() !== organizerId.toString()) {
        return {
            authorized: false,
            notFound: false
        };
    }

    return {
        authorized: true,
        expo
    };
};


// =====================================
// 1. CREATE FLOOR PLAN
// =====================================

const createFloorPlan = async (req, res, next) => {
    try {
        const { expoId } = req.params;
        const {
            title,
            description,
            layoutImage,
            dimensions,
            zones,
            entrance,
            canvasSettings
        } = req.body;

        // Validate Expo ID
        if (!mongoose.Types.ObjectId.isValid(expoId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid Expo ID."
            });
        }

        // Validate required title
        if (!title || typeof title !== "string" || !title.trim()) {
            return res.status(400).json({
                success: false,
                message: "Floor plan title is required."
            });
        }

        // Check Expo ownership
        const ownership = await checkExpoOwnership(
            expoId,
            req.user._id
        );

        if (ownership.notFound) {
            return res.status(404).json({
                success: false,
                message: "Expo not found."
            });
        }

        if (!ownership.authorized) {
            return res.status(403).json({
                success: false,
                message: "You cannot create a floor plan for another Organizer's Expo."
            });
        }

        // Check existing floor plan
        const existingFloorPlan = await FloorPlan.findOne({
            expo: expoId
        });

        if (existingFloorPlan) {
            return res.status(409).json({
                success: false,
                message: "A floor plan already exists for this Expo."
            });
        }

        // Create floor plan
        const floorPlan = await FloorPlan.create({
            expo: expoId,
            title: title.trim(),
            description,
            layoutImage,
            dimensions,
            ...(zones !== undefined && { zones }),
            ...(entrance !== undefined && { entrance }),
            ...(canvasSettings !== undefined && { canvasSettings })
        });

        return res.status(201).json({
            success: true,
            message: "Floor plan created successfully.",
            floorPlan
        });

    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "A floor plan already exists for this Expo."
            });
        }

        next(error);
    }
};


// =====================================
// 2. GET FLOOR PLAN BY EXPO
// =====================================

const getFloorPlanByExpo = async (req, res, next) => {
    try {
        const { expoId } = req.params;

        // Validate Expo ID
        if (!mongoose.Types.ObjectId.isValid(expoId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid Expo ID."
            });
        }

        // Check Expo existence
        const expo = await Expo.findById(expoId);

        if (!expo) {
            return res.status(404).json({
                success: false,
                message: "Expo not found."
            });
        }

        // Find floor plan
        const floorPlan = await FloorPlan.findOne({
            expo: expoId
        }).populate("expo", "title venue city startDate endDate");

        if (!floorPlan) {
            // An expo without a plan is a normal empty state, not an error.
            return res.status(200).json({
                success: true,
                message: "No floor plan for this Expo.",
                floorPlan: null
            });
        }

        // Draft floor plans are only accessible to their Organizer
        if (floorPlan.status === "Draft") {
            if (
                !req.user ||
                expo.organizer.toString() !== req.user._id.toString()
            ) {
                return res.status(403).json({
                    success: false,
                    message: "This floor plan is not published yet."
                });
            }
        }

        return res.status(200).json({
            success: true,
            message: "Floor plan retrieved successfully.",
            floorPlan
        });

    } catch (error) {
        next(error);
    }
};


// =====================================
// 3. UPDATE FLOOR PLAN
// =====================================

const updateFloorPlan = async (req, res, next) => {
    try {
        const { floorPlanId } = req.params;
        const {
            title,
            description,
            layoutImage,
            dimensions,
            zones,
            entrance,
            canvasSettings
        } = req.body;

        // Validate Floor Plan ID
        if (!mongoose.Types.ObjectId.isValid(floorPlanId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid Floor Plan ID."
            });
        }

        // Find floor plan
        const floorPlan = await FloorPlan.findById(floorPlanId);

        if (!floorPlan) {
            return res.status(404).json({
                success: false,
                message: "Floor plan not found."
            });
        }

        // Check Expo ownership
        const ownership = await checkExpoOwnership(
            floorPlan.expo,
            req.user._id
        );

        if (!ownership.authorized) {
            return res.status(403).json({
                success: false,
                message: "You cannot update another Organizer's floor plan."
            });
        }

        // Update only allowed fields
        if (title !== undefined) {
            if (
                typeof title !== "string" ||
                !title.trim()
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Floor plan title cannot be empty."
                });
            }

            floorPlan.title = title.trim();
        }

        if (description !== undefined) {
            floorPlan.description = description;
        }

        if (layoutImage !== undefined) {
            floorPlan.layoutImage = layoutImage;
        }

        if (dimensions !== undefined) {
            floorPlan.dimensions = dimensions;
        }

        if (zones !== undefined) {
            floorPlan.zones = zones;
        }

        if (entrance !== undefined) {
            floorPlan.entrance = entrance;
        }

        if (canvasSettings !== undefined) {
            floorPlan.canvasSettings = canvasSettings;
        }

        await floorPlan.save();

        emitFloorPlanChanged(floorPlan.expo, floorPlan._id);

        return res.status(200).json({
            success: true,
            message: "Floor plan updated successfully.",
            floorPlan
        });

    } catch (error) {
        next(error);
    }
};


// =====================================
// 4. PUBLISH FLOOR PLAN
// =====================================

const publishFloorPlan = async (req, res, next) => {
    try {
        const { floorPlanId } = req.params;

        // Validate Floor Plan ID
        if (!mongoose.Types.ObjectId.isValid(floorPlanId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid Floor Plan ID."
            });
        }

        // Find floor plan
        const floorPlan = await FloorPlan.findById(floorPlanId);

        if (!floorPlan) {
            return res.status(404).json({
                success: false,
                message: "Floor plan not found."
            });
        }

        // Check Expo ownership
        const ownership = await checkExpoOwnership(
            floorPlan.expo,
            req.user._id
        );

        if (!ownership.authorized) {
            return res.status(403).json({
                success: false,
                message: "You cannot publish another Organizer's floor plan."
            });
        }

        // Check current status
        if (floorPlan.status === "Published") {
            return res.status(400).json({
                success: false,
                message: "Floor plan is already published."
            });
        }

        // Publish floor plan
        floorPlan.status = "Published";
        floorPlan.publishedAt = new Date();

        await floorPlan.save();

        emitFloorPlanChanged(floorPlan.expo, floorPlan._id);

        return res.status(200).json({
            success: true,
            message: "Floor plan published successfully.",
            floorPlan
        });

    } catch (error) {
        next(error);
    }
};


// =====================================
// 5. DELETE FLOOR PLAN
// =====================================

const deleteFloorPlan = async (req, res, next) => {
    try {
        const { floorPlanId } = req.params;

        // Validate Floor Plan ID
        if (!mongoose.Types.ObjectId.isValid(floorPlanId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid Floor Plan ID."
            });
        }

        // Find floor plan
        const floorPlan = await FloorPlan.findById(floorPlanId);

        if (!floorPlan) {
            return res.status(404).json({
                success: false,
                message: "Floor plan not found."
            });
        }

        // Check Expo ownership
        const ownership = await checkExpoOwnership(
            floorPlan.expo,
            req.user._id
        );

        if (!ownership.authorized) {
            return res.status(403).json({
                success: false,
                message: "You cannot delete another Organizer's floor plan."
            });
        }

        // Delete floor plan
        await FloorPlan.findByIdAndDelete(floorPlanId);

        return res.status(200).json({
            success: true,
            message: "Floor plan deleted successfully."
        });

    } catch (error) {
        next(error);
    }
};


// =====================================
// EXPORT CONTROLLER FUNCTIONS
// =====================================

module.exports = {
    createFloorPlan,
    getFloorPlanByExpo,
    updateFloorPlan,
    publishFloorPlan,
    deleteFloorPlan
};
