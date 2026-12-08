const express = require("express");
const router = express.Router();

const {
    getPlatformStats,
    getFeaturedExpos,
    getUpcomingExpos,
    getExpoDetail,
    getExhibitorDirectory,
    getExhibitorDetail,
    getExpoMap,
    recordBoothView
} = require("../controllers/publicController");
const { optionalProtect } = require("../middleware/authMiddleware");

// Public routes stay open; optional auth is used only where it improves analytics.
router.get("/stats", getPlatformStats);
router.get("/expos/featured", getFeaturedExpos);
router.get("/expos/upcoming", getUpcomingExpos);
router.get("/expos/:id", getExpoDetail);
router.get("/exhibitors", getExhibitorDirectory);
router.get("/exhibitors/:id", getExhibitorDetail);
router.get("/expos/:expoId/map", getExpoMap);
router.post("/booths/:boothId/view", optionalProtect, recordBoothView);

module.exports = router;
