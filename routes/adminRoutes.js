const express = require("express");
const router = express.Router();

const {
    getDashboard,
    getUsers,
    getUserById,
    updateUser,
    getAllExpos,
    updateExpoStatus,
    getActivityLogs,
    getReport
} = require("../controllers/adminController");
const { protect } = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");

// Every admin route requires a verified Admin JWT.
router.use(protect, authorizeRoles("Admin"));

router.get("/dashboard", getDashboard);

router.get("/users", getUsers);
router.get("/users/:id", getUserById);
router.patch("/users/:id", updateUser);

router.get("/expos", getAllExpos);
router.patch("/expos/:id/status", updateExpoStatus);

router.get("/activity-logs", getActivityLogs);
router.get("/report", getReport);

module.exports = router;
