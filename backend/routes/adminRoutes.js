const express = require("express");
const router = express.Router();

const {
    getDashboard,
    getUsers,
    getUserById,
    updateUser,
    bulkUpdateUsers,
    exportUsers,
    getAllExpos,
    exportExpos,
    updateExpoStatus,
    getActivityLogs,
    getActivityLogActions,
    getActivityLogEntityTypes,
    exportActivityLogs,
    getReport,
    exportReport
} = require("../controllers/adminController");
const { protect } = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");

// Every admin route requires a verified Admin JWT.
router.use(protect, authorizeRoles("Admin"));

router.get("/dashboard", getDashboard);

router.get("/users", getUsers);
router.get("/users/export", exportUsers);
router.get("/users/:id", getUserById);
router.patch("/users/bulk", bulkUpdateUsers);
router.patch("/users/bulk/status", bulkUpdateUsers);
router.patch("/users/:id", updateUser);

router.get("/expos", getAllExpos);
router.get("/expos/export", exportExpos);
router.patch("/expos/:id/status", updateExpoStatus);

router.get("/activity-logs", getActivityLogs);
router.get("/activity-logs/actions", getActivityLogActions);
router.get("/activity-logs/entity-types", getActivityLogEntityTypes);
router.get("/activity-logs/export", exportActivityLogs);
router.get("/report", getReport);
router.get("/report/export", exportReport);

module.exports = router;
