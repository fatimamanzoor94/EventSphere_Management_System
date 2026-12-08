const ActivityLog = require("../models/ActivityLog");

/** Best-effort audit logging. Never blocks a request if logging fails. */
const logActivity = async (req, { action, entityType = "", entityId = "", description = "", metadata = {} }) => {
    try {
        await ActivityLog.create({
            actor: req?.user?._id || null,
            action,
            entityType,
            entityId: String(entityId || ""),
            description,
            metadata,
            ip: req?.ip || ""
        });
    } catch (error) {
        console.error("Activity log failed:", error.message);
    }
};

module.exports = { logActivity };
