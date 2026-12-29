const mongoose = require("mongoose");

const User = require("../models/User");
const Expo = require("../models/Expo");
const Booth = require("../models/Booth");
const ExpoApplication = require("../models/ExpoApplication");
const BoothReservation = require("../models/BoothReservation");
const ExpoRegistration = require("../models/ExpoRegistration");
const Session = require("../models/Session");
const ActivityLog = require("../models/ActivityLog");
const SupportTicket = require("../models/SupportTicket");
const { logActivity } = require("../utils/activity");
const { createNotification } = require("../utils/notify");
const {
    formatCsvDate,
    formatCsvDateTime,
    resolveExportFormat,
    sendCsv
} = require("../utils/csv");
const {
    addSheet,
    createWorkbook,
    currencyCell,
    dateCell,
    datetimeCell,
    integerCell,
    sendWorkbook,
    textCell
} = require("../utils/excel");

const isValidId = (id) => mongoose.Types.ObjectId.isValid(String(id || ""));

// Expo enum constraints declared on the schema. Documents can still hold
// invalid values (e.g. inserted directly), which mongoose only rejects
// when the document is validated.
const EXPO_ENUMS = {
    category: Expo.schema.path("category")?.enumValues || [],
    status: Expo.schema.path("status")?.enumValues || []
};

const findInvalidEnumValues = (expo) => {
    if (!expo) return {};
    const invalid = {};
    for (const [path, allowed] of Object.entries(EXPO_ENUMS)) {
        const value = expo[path];
        if (value != null && !allowed.includes(value)) {
            invalid[path] = value;
        }
    }
    return invalid;
};

const invalidEnumMessage = (field) =>
    `This expo has an invalid ${field}. Edit the expo and choose a valid one.`;

const USER_ROLES = ["Admin", "Organizer", "Exhibitor", "Attendee"];
const USER_SORTS = {
    newest: { createdAt: -1 },
    oldest: { createdAt: 1 },
    name: { fullName: 1, createdAt: -1 },
    role: { role: 1, fullName: 1, createdAt: -1 },
    email: { email: 1 },
    status: { isActive: -1, fullName: 1 },
    verified: { isEmailVerified: -1, fullName: 1 },
    lastLogin: { lastLoginAt: -1, createdAt: -1 }
};

const parseBool = (value) => {
    if (value === "true") return true;
    if (value === "false") return false;
    return undefined;
};

const APP_UTC_OFFSET = "+05:00"; // Asia/Karachi has no daylight saving.

const parseDate = (value, endOfDay = false) => {
    if (value === undefined || value === null || value === "") return undefined;
    const raw = String(value).trim();
    const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (match) {
        const year = Number(match[1]);
        const month = Number(match[2]);
        const day = Number(match[3]);
        // Validate the calendar date before attaching the timezone offset.
        const calendarCheck = new Date(Date.UTC(year, month - 1, day));
        if (
            Number.isNaN(calendarCheck.getTime()) ||
            calendarCheck.getUTCFullYear() !== year ||
            calendarCheck.getUTCMonth() !== month - 1 ||
            calendarCheck.getUTCDate() !== day
        ) {
            return null;
        }
        const time = endOfDay ? "23:59:59.999" : "00:00:00.000";
        return new Date(`${year.toString().padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}T${time}${APP_UTC_OFFSET}`);
    }
    const date = new Date(raw);
    if (Number.isNaN(date.getTime())) return null;
    return date;
};

const escapeRegex = (value = "") => String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const publicUser = (user) => {
    if (!user) return null;
    const copy = typeof user.toObject === "function" ? user.toObject() : { ...user };
    delete copy.password;
    delete copy.passwordResetToken;
    delete copy.passwordResetExpires;
    delete copy.emailVerificationToken;
    return copy;
};

const countActiveAdmins = (excludeId = null) => {
    const filter = { role: "Admin", isActive: true };
    if (excludeId) filter._id = { $ne: excludeId };
    return User.countDocuments(filter);
};

// ============================================
// ADMIN DASHBOARD
// ============================================

const getDashboard = async (req, res, next) => {
    try {
        const [
            totalUsers,
            usersByRole,
            totalExpos,
            publishedExpos,
            totalBooths,
            pendingApplications,
            pendingReservations,
            totalRegistrations,
            totalSessions,
            openTickets,
            recentUsers,
            recentActivity
        ] = await Promise.all([
            User.countDocuments({}),
            User.aggregate([
                { $group: { _id: "$role", count: { $sum: 1 } } },
                { $sort: { _id: 1 } }
            ]),
            Expo.countDocuments({}),
            Expo.countDocuments({ isPublished: true }),
            Booth.countDocuments({}),
            ExpoApplication.countDocuments({ status: "Pending" }),
            BoothReservation.countDocuments({ status: "Pending" }),
            ExpoRegistration.countDocuments({ status: "Registered" }),
            Session.countDocuments({}),
            SupportTicket.countDocuments({ status: { $in: ["Open", "In Progress"] } }),
            User.find({})
                .select("fullName email role createdAt isActive")
                .sort({ createdAt: -1 })
                .limit(5),
            ActivityLog.find({})
                .populate("actor", "fullName role")
                .sort({ createdAt: -1 })
                .limit(10)
        ]);

        return res.status(200).json({
            success: true,
            dashboard: {
                totalUsers,
                usersByRole: usersByRole.map((item) => ({
                    role: item._id,
                    count: item.count
                })),
                totalExpos,
                publishedExpos,
                totalBooths,
                pendingApplications,
                pendingReservations,
                totalRegistrations,
                totalSessions,
                openTickets,
                recentUsers: recentUsers.map(publicUser),
                recentActivity
            }
        });
    } catch (error) {
        next(error);
    }
};

// ============================================
// USER MANAGEMENT
// ============================================

const resolveUserListQuery = (req, res, { withPagination = true } = {}) => {
    const page = withPagination ? Math.max(parseInt(req.query.page, 10) || 1, 1) : 1;
    const limit = withPagination
        ? Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100)
        : 100;
    const skip = withPagination ? (page - 1) * limit : 0;

    const filter = {};

    if (req.query.role) {
        const role = String(req.query.role);
        if (!USER_ROLES.includes(role)) {
            res.status(400).json({ success: false, message: "Invalid role filter." });
            return null;
        }
        filter.role = role;
    }

    const isActive = parseBool(req.query.isActive);
    if (req.query.isActive !== undefined && isActive === undefined) {
        res.status(400).json({ success: false, message: "Invalid isActive filter." });
        return null;
    }
    if (isActive !== undefined) filter.isActive = isActive;

    const verified = parseBool(req.query.verified ?? req.query.isEmailVerified);
    if ((req.query.verified !== undefined || req.query.isEmailVerified !== undefined) && verified === undefined) {
        res.status(400).json({ success: false, message: "Invalid verified filter." });
        return null;
    }
    if (verified !== undefined) filter.isEmailVerified = verified;

    const from = parseDate(req.query.from, false);
    const to = parseDate(req.query.to, true);
    if (req.query.from && !from) {
        res.status(400).json({ success: false, message: "Invalid from date." });
        return null;
    }
    if (req.query.to && !to) {
        res.status(400).json({ success: false, message: "Invalid to date." });
        return null;
    }
    if (from && to && from > to) {
        res.status(400).json({ success: false, message: "From date must be before to date." });
        return null;
    }
    if (from || to) {
        filter.createdAt = {};
        if (from) filter.createdAt.$gte = from;
        if (to) filter.createdAt.$lte = to;
    }

    if (req.query.search) {
        const term = String(req.query.search).trim().slice(0, 100);
        if (term) {
            const regex = new RegExp(escapeRegex(term), "i");
            filter.$or = [{ fullName: regex }, { email: regex }];
        }
    }

    const sortKey = String(req.query.sort || "newest");
    const sort = USER_SORTS[sortKey];
    if (!sort) {
        res.status(400).json({ success: false, message: "Invalid sort option." });
        return null;
    }

    return { page, limit, skip, filter, sort, sortKey };
};

const getUsers = async (req, res, next) => {
    try {
        const resolved = resolveUserListQuery(req, res, { withPagination: true });
        if (!resolved) return;

        const { page, limit, skip, filter, sort } = resolved;

        const [users, total] = await Promise.all([
            User.find(filter)
                .select("-password -passwordResetToken -emailVerificationToken -emailVerificationConsumedToken")
                .sort(sort)
                .skip(skip)
                .limit(limit),
            User.countDocuments(filter)
        ]);

        return res.status(200).json({
            success: true,
            total,
            pagination: {
                currentPage: page,
                limit,
                totalPages: Math.ceil(total / limit),
                hasNextPage: page * limit < total,
                hasPreviousPage: page > 1
            },
            users
        });
    } catch (error) {
        next(error);
    }
};

const USER_EXPORT_HEADERS = [
    "Full Name",
    "Email",
    "Role",
    "Status",
    "Email Verified",
    "Last Login",
    "Joined"
];

// Explicit allow-list: passwords, reset tokens and verification tokens are never loaded.
const USER_EXPORT_SELECT =
    "fullName email role isActive isEmailVerified lastLoginAt createdAt";

const userExportColumns = () => [
    { header: "Full Name", value: (user) => user.fullName, minWidth: 18, maxWidth: 32 },
    { header: "Email", value: (user) => user.email, minWidth: 24, maxWidth: 38 },
    { header: "Role", value: (user) => user.role, minWidth: 10, maxWidth: 14 },
    {
        header: "Status",
        value: (user) => (user.isActive ? "Active" : "Inactive"),
        minWidth: 10,
        maxWidth: 12
    },
    {
        header: "Email Verified",
        value: (user) => (user.isEmailVerified ? "Yes" : "No"),
        minWidth: 14,
        maxWidth: 16
    },
    {
        header: "Last Login",
        value: (user) => user.lastLoginAt || null,
        format: "datetime",
        empty: "Never",
        minWidth: 22,
        maxWidth: 26
    },
    {
        header: "Joined",
        value: (user) => user.createdAt || null,
        format: "date",
        empty: "—",
        minWidth: 14,
        maxWidth: 16
    }
];

const exportUsers = async (req, res, next) => {
    try {
        const format = resolveExportFormat(req.query.format);
        if (!format) {
            return res.status(400).json({
                success: false,
                message: "Invalid export format. Use xlsx or csv."
            });
        }

        const resolved = resolveUserListQuery(req, res, { withPagination: false });
        if (!resolved) return;

        const users = await User.find(resolved.filter)
            .select(USER_EXPORT_SELECT)
            .sort(resolved.sort)
            .lean();

        const stamp = new Date().toISOString().slice(0, 10);
        const filenameBase = `users-export-${stamp}`;

        if (format === "csv") {
            const rows = users.map((user) => [
                user.fullName ?? "—",
                user.email ?? "—",
                user.role ?? "—",
                user.isActive ? "Active" : "Inactive",
                user.isEmailVerified ? "Yes" : "No",
                user.lastLoginAt ? formatCsvDateTime(user.lastLoginAt, "Never") : "Never",
                formatCsvDate(user.createdAt, "—")
            ]);
            return sendCsv(res, filenameBase, USER_EXPORT_HEADERS, rows);
        }

        const workbook = createWorkbook();
        addSheet(workbook, {
            name: "Users",
            title: "EventSphere Users Export",
            columns: userExportColumns(),
            rows: users,
            emptyText: "No users match the current filters."
        });
        return await sendWorkbook(res, workbook, filenameBase);
    } catch (error) {
        next(error);
    }
};

const getUserById = async (req, res, next) => {
    try {
        if (!isValidId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid user ID."
            });
        }

        const user = await User.findById(req.params.id).select(
            "-password -passwordResetToken -emailVerificationToken"
        );

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found."
            });
        }

        const [expos, applications, reservations, registrations] = await Promise.all([
            Expo.countDocuments({ organizer: user._id }),
            ExpoApplication.countDocuments({ exhibitor: user._id }),
            BoothReservation.countDocuments({ exhibitor: user._id }),
            ExpoRegistration.countDocuments({ attendee: user._id })
        ]);

        return res.status(200).json({
            success: true,
            user,
            activity: { expos, applications, reservations, registrations }
        });
    } catch (error) {
        next(error);
    }
};

const updateUser = async (req, res, next) => {
    try {
        if (!isValidId(req.params.id)) {
            return res.status(400).json({ success: false, message: "Invalid user ID." });
        }

        if (String(req.params.id) === String(req.user._id)) {
            return res.status(400).json({
                success: false,
                message: "You cannot change your own account status or role."
            });
        }

        const target = await User.findById(req.params.id).select(
            "fullName email role isActive tokenVersion"
        );
        if (!target) {
            return res.status(404).json({ success: false, message: "User not found." });
        }

        const updates = {};
        if (typeof req.body.isActive === "boolean") updates.isActive = req.body.isActive;
        if (req.body.role) {
            if (!USER_ROLES.includes(req.body.role)) {
                return res.status(400).json({ success: false, message: "Invalid role." });
            }
            updates.role = req.body.role;
        }

        if (Object.keys(updates).length === 0) {
            return res.status(400).json({ success: false, message: "No valid updates were provided." });
        }

        const reason = typeof req.body.reason === "string" ? req.body.reason.trim().slice(0, 300) : "";
        const isLastAdmin = target.role === "Admin" && target.isActive;

        if (isLastAdmin && updates.isActive === false) {
            const activeAdmins = await countActiveAdmins(target._id);
            if (activeAdmins === 0) {
                return res.status(400).json({
                    success: false,
                    message: "The last active admin cannot be deactivated."
                });
            }
        }

        if (isLastAdmin && updates.role && updates.role !== "Admin") {
            const activeAdmins = await countActiveAdmins(target._id);
            if (activeAdmins === 0) {
                return res.status(400).json({
                    success: false,
                    message: "The last active admin cannot be demoted."
                });
            }
        }

        const before = { isActive: target.isActive, role: target.role };
        Object.assign(target, updates);

        if (updates.isActive === false && before.isActive !== false) {
            target.tokenVersion = (target.tokenVersion ?? 0) + 1;
        }

        await target.save();

        if (updates.isActive === false && before.isActive !== false) {
            await createNotification({
                recipient: target._id,
                type: "System",
                title: "Account deactivated",
                message: "Your EventSphere account has been deactivated. Please contact support.",
                data: {}
            });
        }

        const changed = Object.keys(updates).filter((key) => before[key] !== updates[key]);
        const details = changed
            .map((key) => {
                if (key === "isActive") return updates.isActive ? "activated account" : "deactivated account";
                if (key === "role") return `changed role from ${before.role} to ${updates.role}`;
                return `updated ${key}`;
            })
            .join(", ");

        await logActivity(req, {
            action: "USER_UPDATED",
            entityType: "User",
            entityId: target._id,
            description: `Admin ${details || "updated user"} for ${target.fullName} (${target.email})${reason ? `. Reason: ${reason}` : ""}`,
            metadata: {
                targetUserId: String(target._id),
                targetName: target.fullName,
                targetEmail: target.email,
                before,
                after: { isActive: target.isActive, role: target.role },
                changed,
                reason: reason || undefined
            }
        });

        const user = await User.findById(target._id).select(
            "-password -passwordResetToken -emailVerificationToken -emailVerificationConsumedToken"
        );

        return res.status(200).json({ success: true, message: "User updated.", user });
    } catch (error) {
        next(error);
    }
};

const bulkUpdateUsers = async (req, res, next) => {
    try {
        const action = String(req.body?.action || "");
        if (!["activate", "deactivate"].includes(action)) {
            return res.status(400).json({ success: false, message: "Action must be activate or deactivate." });
        }

        const rawIds = Array.isArray(req.body?.userIds) ? req.body.userIds : [];
        const userIds = [...new Set(rawIds.map((id) => String(id)).filter(Boolean))];
        if (userIds.length === 0) {
            return res.status(400).json({ success: false, message: "Select at least one user." });
        }
        if (userIds.length > 100) {
            return res.status(400).json({ success: false, message: "You can update up to 100 users at a time." });
        }
        const invalidId = userIds.find((id) => !isValidId(id));
        if (invalidId) {
            return res.status(400).json({ success: false, message: "One or more user IDs are invalid." });
        }

        const reason = typeof req.body?.reason === "string" ? req.body.reason.trim().slice(0, 300) : "";
        const desiredActive = action === "activate";

        const users = await User.find({ _id: { $in: userIds } }).select("fullName email role isActive tokenVersion");
        const byId = new Map(users.map((user) => [String(user._id), user]));

        let activeAdminCount = await User.countDocuments({ role: "Admin", isActive: true });
        const results = { updated: [], skipped: [], errors: [] };

        for (const id of userIds) {
            const user = byId.get(id);
            if (!user) {
                results.errors.push({ id, message: "User not found." });
                continue;
            }
            if (String(user._id) === String(req.user._id)) {
                results.skipped.push({ id, message: "You cannot change your own account." });
                continue;
            }
            if (user.isActive === desiredActive) {
                results.skipped.push({ id, message: desiredActive ? "User is already active." : "User is already inactive." });
                continue;
            }

            const isLastAdmin = user.role === "Admin" && user.isActive && !desiredActive;
            if (isLastAdmin && activeAdminCount <= 1) {
                results.skipped.push({ id, message: "The last active admin cannot be deactivated." });
                continue;
            }

            const before = { isActive: user.isActive, role: user.role };
            user.isActive = desiredActive;
            if (!desiredActive) user.tokenVersion = (user.tokenVersion ?? 0) + 1;
            await user.save();

            if (user.role === "Admin") {
                activeAdminCount += desiredActive ? 1 : -1;
            }

            if (!desiredActive) {
                await createNotification({
                    recipient: user._id,
                    type: "System",
                    title: "Account deactivated",
                    message: "Your EventSphere account has been deactivated. Please contact support.",
                    data: {}
                });
            }

            await logActivity(req, {
                action: "USER_UPDATED",
                entityType: "User",
                entityId: user._id,
                description: `Admin ${desiredActive ? "activated" : "deactivated"} user ${user.fullName} (${user.email}) via bulk action${reason ? `. Reason: ${reason}` : ""}`,
                metadata: {
                    targetUserId: String(user._id),
                    targetName: user.fullName,
                    targetEmail: user.email,
                    before,
                    after: { isActive: user.isActive, role: user.role },
                    changed: ["isActive"],
                    reason: reason || undefined,
                    bulk: true
                }
            });

            results.updated.push({ id, isActive: user.isActive });
        }

        return res.status(200).json({
            success: true,
            message: `Updated ${results.updated.length} user(s).`,
            ...results
        });
    } catch (error) {
        next(error);
    }
};

// ============================================
// EXPO MODERATION
// ============================================

const EXPO_STATUSES = ["Draft", "Published", "Cancelled", "Completed"];
const EXPO_STATUS_TRANSITIONS = {
    Draft: ["Published", "Cancelled"],
    Published: ["Draft", "Cancelled", "Completed"],
    Cancelled: ["Draft"],
    Completed: []
};

const EXPO_SORT_FIELDS = {
    newest: { field: "createdAt", direction: -1 },
    oldest: { field: "createdAt", direction: 1 },
    title: { field: "title", direction: 1 },
    status: { field: "status", direction: 1 },
    city: { field: "city", direction: 1 },
    startDate: { field: "startDate", direction: 1 },
    endDate: { field: "endDate", direction: 1 }
};

const resolveExpoSort = (query, res) => {
    const sortKey = String(query.sort || query.sortBy || "newest");
    const config = EXPO_SORT_FIELDS[sortKey];
    if (!config) {
        res.status(400).json({ success: false, message: "Invalid sort option." });
        return null;
    }

    let direction = config.direction;
    if (query.order !== undefined && query.order !== "") {
        const order = String(query.order).trim().toLowerCase();
        if (order === "asc" || order === "ascending") direction = 1;
        else if (order === "desc" || order === "descending") direction = -1;
        else {
            res.status(400).json({ success: false, message: "Invalid sort order." });
            return null;
        }
    }

    return config.field === "createdAt"
        ? { createdAt: direction }
        : { [config.field]: direction, createdAt: -1 };
};

const resolveExpoListQuery = (req, res, { withPagination = true } = {}) => {
    const page = withPagination ? Math.max(parseInt(req.query.page, 10) || 1, 1) : 1;
    const limit = withPagination
        ? Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100)
        : 100;
    const skip = withPagination ? (page - 1) * limit : 0;

    const filter = {};

    if (req.query.status) {
        const status = String(req.query.status);
        if (!EXPO_STATUSES.includes(status)) {
            res.status(400).json({ success: false, message: "Invalid status filter." });
            return null;
        }
        filter.status = status;
    }

    const organizerParam = req.query.organizer ?? req.query.organizerId;
    if (organizerParam !== undefined && organizerParam !== "") {
        const organizer = String(organizerParam).trim();
        if (!isValidId(organizer)) {
            res.status(400).json({ success: false, message: "Invalid organizer filter." });
            return null;
        }
        filter.organizer = organizer;
    }

    const from = parseDate(req.query.from, false);
    const to = parseDate(req.query.to, true);
    if (req.query.from && !from) {
        res.status(400).json({ success: false, message: "Invalid from date." });
        return null;
    }
    if (req.query.to && !to) {
        res.status(400).json({ success: false, message: "Invalid to date." });
        return null;
    }
    if (from && to && from > to) {
        res.status(400).json({ success: false, message: "From date must be before to date." });
        return null;
    }
    // Date-range overlap: expos whose run intersects the selected window.
    if (from || to) {
        if (to) filter.startDate = { $lte: to };
        if (from) filter.endDate = { $gte: from };
    }

    if (req.query.search) {
        const term = String(req.query.search).trim().slice(0, 100);
        if (term) {
            const regex = new RegExp(escapeRegex(term), "i");
            filter.$or = [{ title: regex }, { city: regex }, { venue: regex }];
        }
    }

    const sort = resolveExpoSort(req.query, res);
    if (!sort) return null;

    return { page, limit, skip, filter, sort };
};

const getAllExpos = async (req, res, next) => {
    try {
        const resolved = resolveExpoListQuery(req, res, { withPagination: true });
        if (!resolved) return;

        const { page, limit, skip, filter, sort } = resolved;

        const [expos, total] = await Promise.all([
            Expo.find(filter)
                .populate("organizer", "fullName email")
                .sort(sort)
                .skip(skip)
                .limit(limit),
            Expo.countDocuments(filter)
        ]);

        const expoIds = expos.map((expo) => expo._id);
        let registrationCounts = [];
        let reservationCounts = [];
        let applicationCounts = [];

        if (expoIds.length > 0) {
            [registrationCounts, reservationCounts, applicationCounts] = await Promise.all([
                ExpoRegistration.aggregate([
                    {
                        $match: {
                            expo: { $in: expoIds },
                            status: { $in: ["Registered", "Attended"] }
                        }
                    },
                    { $group: { _id: "$expo", count: { $sum: 1 } } }
                ]),
                BoothReservation.aggregate([
                    {
                        $match: {
                            expo: { $in: expoIds },
                            status: { $in: ["Pending", "Approved"] }
                        }
                    },
                    { $group: { _id: "$expo", count: { $sum: 1 } } }
                ]),
                ExpoApplication.aggregate([
                    {
                        $match: {
                            expo: { $in: expoIds },
                            status: { $in: ["Pending", "Approved"] }
                        }
                    },
                    { $group: { _id: "$expo", count: { $sum: 1 } } }
                ])
            ]);
        }

        const countMap = (rows) =>
            new Map((rows || []).map((row) => [String(row._id), Number(row.count) || 0]));
        const registrationsByExpo = countMap(registrationCounts);
        const reservationsByExpo = countMap(reservationCounts);
        const applicationsByExpo = countMap(applicationCounts);

        const items = expos.map((expo) => {
            const plain = typeof expo.toObject === "function" ? expo.toObject() : expo;
            const id = String(expo._id);
            const stats = {
                registrations: registrationsByExpo.get(id) || 0,
                reservations: reservationsByExpo.get(id) || 0,
                applications: applicationsByExpo.get(id) || 0
            };
            return {
                ...plain,
                registrationCount: stats.registrations,
                reservationCount: stats.reservations,
                applicationCount: stats.applications,
                stats
            };
        });

        return res.status(200).json({
            success: true,
            total,
            pagination: {
                currentPage: page,
                limit,
                totalPages: Math.ceil(total / limit),
                hasNextPage: page * limit < total,
                hasPreviousPage: page > 1
            },
            expos: items
        });
    } catch (error) {
        next(error);
    }
};

const EXPO_EXPORT_COLUMNS = () => [
    { header: "Expo", key: "title", minWidth: 20, maxWidth: 36 },
    { header: "City", key: "city", minWidth: 12, maxWidth: 20 },
    { header: "Venue", key: "venue", minWidth: 16, maxWidth: 30 },
    { header: "Category", key: "category", minWidth: 12, maxWidth: 20 },
    {
        header: "Organizer",
        value: (expo) => expo.organizer?.fullName || "—",
        minWidth: 16,
        maxWidth: 28
    },
    {
        header: "Organizer Email",
        value: (expo) => expo.organizer?.email || "—",
        minWidth: 18,
        maxWidth: 30
    },
    { header: "Status", key: "status", minWidth: 11, maxWidth: 14 },
    { header: "Start Date", key: "startDate", format: "date", minWidth: 14, maxWidth: 16 },
    { header: "End Date", key: "endDate", format: "date", minWidth: 14, maxWidth: 16 },
    {
        header: "Registration Deadline",
        key: "registrationDeadline",
        format: "datetime",
        minWidth: 22,
        maxWidth: 26
    },
    { header: "Registrations", key: "registrationCount", format: "integer", minWidth: 13, maxWidth: 16 },
    { header: "Reservations", key: "reservationCount", format: "integer", minWidth: 13, maxWidth: 16 },
    { header: "Applications", key: "applicationCount", format: "integer", minWidth: 13, maxWidth: 16 },
    { header: "Created At", key: "createdAt", format: "datetime", minWidth: 22, maxWidth: 26 }
];

const EXPO_CSV_HEADERS = [
    "Expo",
    "City",
    "Venue",
    "Category",
    "Organizer",
    "Organizer Email",
    "Status",
    "Start Date",
    "End Date",
    "Registration Deadline",
    "Registrations",
    "Reservations",
    "Applications",
    "Created At"
];

/**
 * Exports every expo matching the current admin filters as XLSX (primary) or
 * CSV. Uses the same validated filters/sort as GET /admin/expos, without
 * pagination, so the download is never limited to the visible page.
 */
const exportExpos = async (req, res, next) => {
    try {
        const format = resolveExportFormat(req.query.format);
        if (!format) {
            return res.status(400).json({
                success: false,
                message: "Invalid export format. Use xlsx or csv."
            });
        }

        const resolved = resolveExpoListQuery(req, res, { withPagination: false });
        if (!resolved) return;

        const { filter, sort } = resolved;
        const expos = await Expo.find(filter)
            .populate("organizer", "fullName email")
            .sort(sort)
            .lean();

        const expoIds = expos.map((expo) => expo._id);
        let registrationCounts = [];
        let reservationCounts = [];
        let applicationCounts = [];

        if (expoIds.length > 0) {
            [registrationCounts, reservationCounts, applicationCounts] = await Promise.all([
                ExpoRegistration.aggregate([
                    {
                        $match: {
                            expo: { $in: expoIds },
                            status: { $in: ["Registered", "Attended"] }
                        }
                    },
                    { $group: { _id: "$expo", count: { $sum: 1 } } }
                ]),
                BoothReservation.aggregate([
                    {
                        $match: {
                            expo: { $in: expoIds },
                            status: { $in: ["Pending", "Approved"] }
                        }
                    },
                    { $group: { _id: "$expo", count: { $sum: 1 } } }
                ]),
                ExpoApplication.aggregate([
                    {
                        $match: {
                            expo: { $in: expoIds },
                            status: { $in: ["Pending", "Approved"] }
                        }
                    },
                    { $group: { _id: "$expo", count: { $sum: 1 } } }
                ])
            ]);
        }

        const countMap = (rows) =>
            new Map((rows || []).map((row) => [String(row._id), Number(row.count) || 0]));
        const registrationsByExpo = countMap(registrationCounts);
        const reservationsByExpo = countMap(reservationCounts);
        const applicationsByExpo = countMap(applicationCounts);
        const rows = expos.map((expo) => {
            const id = String(expo._id);
            return {
                ...expo,
                registrationCount: registrationsByExpo.get(id) || 0,
                reservationCount: reservationsByExpo.get(id) || 0,
                applicationCount: applicationsByExpo.get(id) || 0
            };
        });

        const stamp = new Date().toISOString().slice(0, 10);
        const filenameBase = `expos-export-${stamp}`;

        if (format === "csv") {
            const csvRows = rows.map((expo) => [
                expo.title || "—",
                expo.city || "—",
                expo.venue || "—",
                expo.category || "—",
                expo.organizer?.fullName || "—",
                expo.organizer?.email || "—",
                expo.status || "—",
                formatCsvDate(expo.startDate),
                formatCsvDate(expo.endDate),
                formatCsvDateTime(expo.registrationDeadline),
                expo.registrationCount,
                expo.reservationCount,
                expo.applicationCount,
                formatCsvDateTime(expo.createdAt)
            ]);
            return sendCsv(res, filenameBase, EXPO_CSV_HEADERS, csvRows);
        }

        const workbook = createWorkbook();
        addSheet(workbook, {
            name: "Expos",
            title: "EventSphere Expos Export",
            columns: EXPO_EXPORT_COLUMNS(),
            rows,
            emptyText: "No expos match the current filters."
        });
        return await sendWorkbook(res, workbook, filenameBase);
    } catch (error) {
        next(error);
    }
};

const updateExpoStatus = async (req, res, next) => {
    try {
        if (!isValidId(req.params.id)) {
            return res.status(400).json({ success: false, message: "Invalid Expo ID." });
        }

        const { status, isPublished } = req.body;
        const reason = typeof req.body?.reason === "string" ? req.body.reason.trim().slice(0, 300) : "";

        if (status && !EXPO_STATUSES.includes(status)) {
            return res.status(400).json({ success: false, message: "Invalid Expo status." });
        }

        const expo = await Expo.findById(req.params.id).populate("organizer", "fullName email");
        if (!expo) {
            return res.status(404).json({ success: false, message: "Expo not found." });
        }

        // A stored record can hold values that violate the schema enums
        // (e.g. inserted directly). Block status changes for such records
        // with a clear message instead of a raw mongoose ValidationError.
        const invalidEnums = findInvalidEnumValues(expo);
        if (Object.keys(invalidEnums).length > 0) {
            return res.status(400).json({
                success: false,
                message: invalidEnumMessage(Object.keys(invalidEnums)[0])
            });
        }

        const updates = {};
        if (status) {
            if (status === expo.status) {
                return res.status(400).json({ success: false, message: `Expo is already ${status}.` });
            }
            const allowed = EXPO_STATUS_TRANSITIONS[expo.status] || [];
            if (!allowed.includes(status)) {
                return res.status(400).json({
                    success: false,
                    message: `Cannot change expo status from ${expo.status} to ${status}.`
                });
            }
            updates.status = status;
            updates.isPublished = status === "Published";
        } else if (typeof isPublished === "boolean") {
            // Backward-compatible: derive status only when it is a valid transition.
            const derived = isPublished ? "Published" : "Draft";
            if (derived !== expo.status) {
                const allowed = EXPO_STATUS_TRANSITIONS[expo.status] || [];
                if (!allowed.includes(derived)) {
                    return res.status(400).json({
                        success: false,
                        message: `Cannot change expo status from ${expo.status} to ${derived}.`
                    });
                }
                updates.status = derived;
                updates.isPublished = isPublished;
            }
        }

        if (Object.keys(updates).length === 0) {
            return res.status(400).json({ success: false, message: "No valid status change was provided." });
        }

        if (updates.status === "Completed") {
            const endDate = expo.endDate ? new Date(expo.endDate) : null;
            if (!endDate || Number.isNaN(endDate.getTime()) || Date.now() <= endDate.getTime()) {
                return res.status(400).json({
                    success: false,
                    message: "An expo can only be marked as completed after its end date."
                });
            }
        }

        const beforeStatus = expo.status;
        expo.status = updates.status ?? expo.status;
        if (typeof updates.isPublished === "boolean") expo.isPublished = updates.isPublished;
        try {
            await expo.save();
        } catch (saveError) {
            const stillInvalid = findInvalidEnumValues(expo);
            if (Object.keys(stillInvalid).length > 0) {
                return res.status(400).json({
                    success: false,
                    message: invalidEnumMessage(Object.keys(stillInvalid)[0])
                });
            }
            throw saveError;
        }
        await expo.populate("organizer", "fullName email");

        if (expo.status === "Cancelled") {
            // Notify the organizer and every attendee/exhibitor with an active
            // registration, reservation or application for this expo.
            const recipients = new Map();
            const addRecipient = (id) => {
                if (id) recipients.set(String(id), id);
            };

            if (expo.organizer) addRecipient(expo.organizer._id || expo.organizer);

            const [registrations, reservations, applications] = await Promise.all([
                ExpoRegistration.find({
                    expo: expo._id,
                    status: { $in: ["Registered", "Attended"] }
                })
                    .select("attendee")
                    .lean(),
                BoothReservation.find({
                    expo: expo._id,
                    status: { $in: ["Pending", "Approved"] }
                })
                    .select("exhibitor")
                    .lean(),
                ExpoApplication.find({
                    expo: expo._id,
                    status: { $in: ["Pending", "Approved"] }
                })
                    .select("exhibitor")
                    .lean()
            ]);

            registrations.forEach((row) => addRecipient(row?.attendee));
            reservations.forEach((row) => addRecipient(row?.exhibitor));
            applications.forEach((row) => addRecipient(row?.exhibitor));

            const message = `The expo "${expo.title}" has been cancelled.${reason ? ` Reason: ${reason}` : ""}`;
            for (const recipient of recipients.values()) {
                await createNotification({
                    recipient,
                    type: "ScheduleChange",
                    title: "Expo cancelled",
                    message,
                    data: {
                        expoId: expo._id,
                        fromStatus: beforeStatus,
                        toStatus: expo.status,
                        ...(reason ? { reason } : {})
                    }
                });
            }
        } else if (expo.organizer) {
            await createNotification({
                recipient: expo.organizer._id,
                type: "ScheduleChange",
                title: "Expo status changed",
                message: `An administrator changed "${expo.title}" from ${beforeStatus} to ${expo.status}.${reason ? ` Reason: ${reason}` : ""}`,
                data: { expoId: expo._id, fromStatus: beforeStatus, toStatus: expo.status }
            });
        }

        await logActivity(req, {
            action: "EXPO_STATUS_UPDATED",
            entityType: "Expo",
            entityId: expo._id,
            description: `Expo status changed from ${beforeStatus} to ${expo.status}${reason ? `. Reason: ${reason}` : ""}`,
            metadata: {
                expoTitle: expo.title,
                beforeStatus,
                afterStatus: expo.status,
                reason: reason || undefined
            }
        });

        return res.status(200).json({ success: true, message: "Expo status updated.", expo });
    } catch (error) {
        next(error);
    }
};

// ============================================
// ACTIVITY AND REPORTS
// ============================================

const ACTIVITY_DEFAULT_LIMIT = 20;
const ACTIVITY_MAX_LIMIT = 100;
const ACTIVITY_MAX_PAGE = 1000000;
const ACTIVITY_ACTION_PATTERN = /^[A-Z0-9_]+$/;
const ACTIVITY_ENTITY_TYPE_PATTERN = /^[A-Za-z][A-Za-z0-9]*$/;
const OBJECT_ID_PATTERN = /^[a-fA-F0-9]{24}$/;

const isValidObjectId = (value) => OBJECT_ID_PATTERN.test(String(value || "").trim());

/**
 * Validates activity-log filters once for both the JSON listing and CSV export.
 * Returns null after sending a 400 response when a parameter is invalid.
 */
const resolveActivityLogFilter = async (req, res, { withPagination = false } = {}) => {
    let page = 1;
    let limit = ACTIVITY_DEFAULT_LIMIT;

    if (withPagination) {
        const rawPage = req.query.page === undefined ? "" : String(req.query.page).trim();
        const rawLimit = req.query.limit === undefined ? "" : String(req.query.limit).trim();

        if (rawPage !== "") {
            if (!/^[1-9]\d*$/.test(rawPage)) {
                res.status(400).json({ success: false, message: "Invalid page." });
                return null;
            }
            page = Math.min(parseInt(rawPage, 10), ACTIVITY_MAX_PAGE);
        }

        if (rawLimit !== "") {
            if (!/^[1-9]\d*$/.test(rawLimit)) {
                res.status(400).json({ success: false, message: "Invalid limit." });
                return null;
            }
            limit = Math.min(parseInt(rawLimit, 10), ACTIVITY_MAX_LIMIT);
        }
    }

    const filter = {};

    if (req.query.action) {
        const action = String(req.query.action).trim();
        if (action.length > 100 || !ACTIVITY_ACTION_PATTERN.test(action)) {
            res.status(400).json({ success: false, message: "Invalid action filter." });
            return null;
        }
        filter.action = action;
    }

    if (req.query.entityType) {
        const entityType = String(req.query.entityType).trim();
        if (entityType.length > 50 || !ACTIVITY_ENTITY_TYPE_PATTERN.test(entityType)) {
            res.status(400).json({ success: false, message: "Invalid entity type filter." });
            return null;
        }
        filter.entityType = entityType;
    }

    if (req.query.entityId) {
        const entityId = String(req.query.entityId).trim();
        // ActivityLog.entityId is a plain string (ObjectIds or labels such as "bulk").
        if (!entityId || entityId.length > 100 || /[\u0000-\u001f\u007f]/.test(entityId)) {
            res.status(400).json({ success: false, message: "Invalid entity id filter." });
            return null;
        }
        filter.entityId = entityId;
    }

    const from = parseDate(req.query.from, false);
    const to = parseDate(req.query.to, true);
    if (req.query.from && !from) {
        res.status(400).json({ success: false, message: "Invalid from date." });
        return null;
    }
    if (req.query.to && !to) {
        res.status(400).json({ success: false, message: "Invalid to date." });
        return null;
    }
    if (from && to && from > to) {
        res.status(400).json({ success: false, message: "From date must be before to date." });
        return null;
    }
    if (from || to) {
        filter.createdAt = {};
        if (from) filter.createdAt.$gte = from;
        if (to) filter.createdAt.$lte = to;
    }

    if (req.query.actorId) {
        const actorId = String(req.query.actorId).trim();
        if (!isValidId(actorId) || !isValidObjectId(actorId)) {
            res.status(400).json({ success: false, message: "Invalid actor filter." });
            return null;
        }
        filter.actor = actorId;
    } else if (req.query.actor) {
        const term = String(req.query.actor).trim();
        if (term) {
            if (term.length > 100 || /[\u0000-\u001f\u007f]/.test(term)) {
                res.status(400).json({ success: false, message: "Invalid actor filter." });
                return null;
            }
            const regex = new RegExp(escapeRegex(term), "i");
            const matchedUsers = await User.find({ $or: [{ fullName: regex }, { email: regex }] })
                .select("_id")
                .limit(50);
            const ids = matchedUsers.map((u) => u._id);
            if (ids.length === 0) {
                return { page, limit, filter, empty: true };
            }
            filter.actor = { $in: ids };
        }
    }

    return { page, limit, filter, empty: false };
};

const getActivityLogs = async (req, res, next) => {
    try {
        const resolved = await resolveActivityLogFilter(req, res, { withPagination: true });
        if (!resolved) return;

        const { page, limit, filter, empty } = resolved;
        if (empty) {
            return res.status(200).json({
                success: true,
                total: 0,
                pagination: { currentPage: page, limit, totalPages: 0 },
                logs: []
            });
        }

        const skip = (page - 1) * limit;
        const [logs, total] = await Promise.all([
            ActivityLog.find(filter)
                .populate("actor", "fullName role email")
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit),
            ActivityLog.countDocuments(filter)
        ]);

        return res.status(200).json({
            success: true,
            total,
            pagination: {
                currentPage: page,
                limit,
                totalPages: Math.ceil(total / limit)
            },
            logs
        });
    } catch (error) {
        next(error);
    }
};

const getActivityLogActions = async (_req, res, next) => {
    try {
        const actions = await ActivityLog.distinct("action");
        return res.status(200).json({
            success: true,
            actions: [...new Set(actions.filter(Boolean))].sort()
        });
    } catch (error) {
        next(error);
    }
};

const getActivityLogEntityTypes = async (_req, res, next) => {
    try {
        const entityTypes = await ActivityLog.distinct("entityType");
        return res.status(200).json({
            success: true,
            entityTypes: [...new Set(entityTypes.filter(Boolean))].sort()
        });
    } catch (error) {
        next(error);
    }
};

const CSV_FORMULA_PREFIX = /^[=+\-@\t\r]/;

const csvSafeCell = (value) => {
    let text = value == null ? "" : String(value);
    // Neutralise spreadsheet formulas, including cells padded with whitespace.
    if (CSV_FORMULA_PREFIX.test(text) || /^\s+[=+\-@]/.test(text)) {
        text = `'${text}`;
    }
    if (/[",\n\r]/.test(text)) {
        return `"${text.replace(/"/g, '""')}"`;
    }
    return text;
};

const formatCsvTimestamp = (value) => {
    if (!value) return "";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    return date.toLocaleString("en-PK", {
        timeZone: "Asia/Karachi",
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit"
    });
};

const ACTIVITY_CSV_HEADERS = [
    "When", "Action", "Actor", "ActorEmail", "ActorRole", "EntityType", "EntityId", "Description"
];

const activityCsvRow = (log) => {
    const actor = log?.actor && typeof log.actor === "object" ? log.actor : {};
    return [
        formatCsvTimestamp(log?.createdAt),
        log?.action || "",
        actor.fullName || "System",
        actor.email || "",
        actor.role || "",
        log?.entityType || "",
        log?.entityId || "",
        log?.description || ""
    ]
        .map(csvSafeCell)
        .join(",");
};

const waitForDrain = (res) =>
    new Promise((resolve) => {
        const done = () => {
            res.off("drain", done);
            res.off("close", done);
            resolve();
        };
        res.once("drain", done);
        res.once("close", done);
    });

const ACTIVITY_EXPORT_COLUMNS = () => [
    {
        header: "When",
        value: (log) => log?.createdAt || null,
        format: "datetime",
        minWidth: 22,
        maxWidth: 25
    },
    { header: "Action", value: (log) => log?.action || "—", minWidth: 20, maxWidth: 32 },
    {
        header: "Actor",
        value: (log) =>
            log?.actor && typeof log.actor === "object"
                ? log.actor.fullName || "System"
                : "System",
        minWidth: 16,
        maxWidth: 28
    },
    {
        header: "Actor Email",
        value: (log) =>
            log?.actor && typeof log.actor === "object" ? log.actor.email || null : null,
        minWidth: 22,
        maxWidth: 34
    },
    {
        header: "Actor Role",
        value: (log) =>
            log?.actor && typeof log.actor === "object" ? log.actor.role || "—" : "—",
        minWidth: 10,
        maxWidth: 14
    },
    { header: "Entity Type", value: (log) => log?.entityType || "—", minWidth: 14, maxWidth: 22 },
    { header: "Entity ID", value: (log) => log?.entityId || "—", minWidth: 14, maxWidth: 30 },
    {
        header: "Description",
        value: (log) => log?.description || "—",
        wrap: true,
        minWidth: 30,
        maxWidth: 70
    }
];

/**
 * Exports every record matching the current filters as CSV (default for
 * backward compatibility) or XLSX (`format=xlsx`).
 * Not paginated, so exports are not limited to the visible table page.
 */
const exportActivityLogs = async (req, res, next) => {
    try {
        const rawFormat = req.query.format;
        const format =
            rawFormat === undefined || rawFormat === ""
                ? "csv"
                : resolveExportFormat(rawFormat);
        if (!format) {
            return res.status(400).json({
                success: false,
                message: "Invalid export format. Use xlsx or csv."
            });
        }

        const resolved = await resolveActivityLogFilter(req, res, { withPagination: false });
        if (!resolved) return;

        const stamp = new Date().toISOString().slice(0, 10);

        if (format === "xlsx") {
            const logs = resolved.empty
                ? []
                : await ActivityLog.find(resolved.filter)
                      .populate("actor", "fullName role email")
                      .sort({ createdAt: -1 })
                      .lean();
            const workbook = createWorkbook();
            addSheet(workbook, {
                name: "Activity Logs",
                title: "EventSphere Activity Log Export",
                columns: ACTIVITY_EXPORT_COLUMNS(),
                rows: logs,
                emptyText: "No activity logs match the current filters."
            });
            return await sendWorkbook(res, workbook, `activity-logs-${stamp}`);
        }

        res.status(200);
        res.setHeader("Content-Type", "text/csv; charset=utf-8");
        res.setHeader("Content-Disposition", `attachment; filename="activity-logs-${stamp}.csv"`);
        res.setHeader("Cache-Control", "no-store");
        res.write(`\uFEFF${ACTIVITY_CSV_HEADERS.map(csvSafeCell).join(",")}\n`);

        if (!resolved.empty) {
            const cursor = ActivityLog.find(resolved.filter)
                .populate("actor", "fullName role email")
                .sort({ createdAt: -1 })
                .lean()
                .cursor();
            for await (const log of cursor) {
                if (res.destroyed || res.writableEnded) break;
                const canContinue = res.write(`${activityCsvRow(log)}\n`);
                if (!canContinue) await waitForDrain(res);
            }
        }

        if (!res.writableEnded) res.end();
    } catch (error) {
        if (res.headersSent) {
            // Headers already went out; abort the download instead of sending JSON.
            if (!res.destroyed) res.destroy(error);
            return;
        }
        next(error);
    }
};

const resolveReportFilters = (req, res) => {
    const from = parseDate(req.query.from, false);
    const to = parseDate(req.query.to, true);
    if (req.query.from && !from) {
        res.status(400).json({ success: false, message: "Invalid from date." });
        return null;
    }
    if (req.query.to && !to) {
        res.status(400).json({ success: false, message: "Invalid to date." });
        return null;
    }
    if (from && to && from > to) {
        res.status(400).json({ success: false, message: "From date must be before to date." });
        return null;
    }

    let expoId = null;
    if (req.query.expoId) {
        const rawExpoId = String(req.query.expoId);
        if (!isValidId(rawExpoId)) {
            res.status(400).json({ success: false, message: "Invalid expo filter." });
            return null;
        }
        expoId = new mongoose.Types.ObjectId(rawExpoId);
    }

    return { from, to, expoId };
};

const buildReportData = async ({ from, to, expoId }) => {
        const createdAt = {};
        if (from) createdAt.$gte = from;
        if (to) createdAt.$lte = to;
        const hasDate = Object.keys(createdAt).length > 0;

        const expoMatch = {};
        if (expoId) expoMatch._id = expoId;
        if (hasDate) expoMatch.createdAt = createdAt;

        const appMatch = {};
        if (expoId) appMatch.expo = expoId;
        if (hasDate) appMatch.createdAt = createdAt;

        const reservationMatch = {};
        if (expoId) reservationMatch.expo = expoId;
        if (hasDate) reservationMatch.createdAt = createdAt;

        const registrationMatch = {};
        if (expoId) registrationMatch.expo = expoId;
        if (hasDate) registrationMatch.createdAt = createdAt;

        const approvedReservationMatch = { status: "Approved", ...reservationMatch };

        const userMatch = {};
        if (hasDate) userMatch.createdAt = createdAt;
        // Users are not expo-owned; expo filter does not scope user totals.

        const [
            usersByRole,
            exposByStatus,
            applicationsByStatus,
            reservationsByStatus,
            boothRevenue,
            totalUsers,
            totalExpos,
            totalApplications,
            totalReservations,
            registrationsByMonth
        ] = await Promise.all([
            User.aggregate([{ $match: userMatch }, { $group: { _id: "$role", count: { $sum: 1 } } }]),
            Expo.aggregate([{ $match: expoMatch }, { $group: { _id: "$status", count: { $sum: 1 } } }]),
            ExpoApplication.aggregate([{ $match: appMatch }, { $group: { _id: "$status", count: { $sum: 1 } } }]),
            BoothReservation.aggregate([{ $match: reservationMatch }, { $group: { _id: "$status", count: { $sum: 1 } } }]),
            BoothReservation.aggregate([
                { $match: approvedReservationMatch },
                { $lookup: { from: "booths", localField: "booth", foreignField: "_id", as: "booth" } },
                { $unwind: "$booth" },
                { $group: { _id: null, total: { $sum: "$booth.price" } } }
            ]),
            User.countDocuments(userMatch),
            Expo.countDocuments(expoMatch),
            ExpoApplication.countDocuments(appMatch),
            BoothReservation.countDocuments(reservationMatch),
            ExpoRegistration.aggregate([
                { $match: registrationMatch },
                { $group: { _id: { y: { $year: "$createdAt" }, m: { $month: "$createdAt" } }, count: { $sum: 1 } } },
                { $sort: { "_id.y": 1, "_id.m": 1 } }
            ])
        ]);

        const asObject = (rows) =>
            rows.reduce((acc, row) => {
                acc[row._id] = row.count;
                return acc;
            }, {});

        const monthName = (m) => ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][m - 1] || String(m);

        return {
            generatedAt: new Date(),
            filters: {
                from: from ? from.toISOString() : null,
                to: to ? to.toISOString() : null,
                expoId: expoId ? String(expoId) : null,
                usersScope: expoId ? "global" : (hasDate ? "date-range" : "global")
            },
            totals: {
                totalUsers,
                totalExpos,
                totalApplications,
                totalReservations,
                boothRevenue: boothRevenue[0]?.total || 0
            },
            usersByRole: asObject(usersByRole),
            exposByStatus: asObject(exposByStatus),
            applicationsByStatus: asObject(applicationsByStatus),
            reservationsByStatus: asObject(reservationsByStatus),
            boothRevenue: boothRevenue[0]?.total || 0,
            registrationsByMonth: registrationsByMonth.map((row) => ({
                label: `${monthName(row._id.m)} ${row._id.y}`,
                count: row.count
            }))
        };
};

const getReport = async (req, res, next) => {
    try {
        const filters = resolveReportFilters(req, res);
        if (!filters) return;
        const report = await buildReportData(filters);
        return res.status(200).json({ success: true, report });
    } catch (error) {
        next(error);
    }
};

const REPORT_CSV_HEADERS = ["Section", "Metric", "Value"];

const formatReportCurrency = (value) =>
    `Rs ${(Number(value) || 0).toLocaleString("en-US")}`;

const reportValueCell = (_raw, row) => {
    switch (row.kind) {
        case "datetime":
            return datetimeCell(row.value);
        case "date":
            return dateCell(row.value);
        case "integer":
            return integerCell(row.value);
        case "currency":
            return currencyCell(row.value);
        default:
            return textCell(row.value);
    }
};

const reportCsvValue = (row) => {
    switch (row.kind) {
        case "datetime":
            return formatCsvDateTime(row.value, "—");
        case "date":
            return row.value ? formatCsvDate(row.value, "—") : "—";
        case "currency":
            return formatReportCurrency(row.value);
        case "integer":
            return Number(row.value) || 0;
        default:
            return row.value ?? "—";
    }
};

const exportReport = async (req, res, next) => {
    try {
        const format = resolveExportFormat(req.query.format);
        if (!format) {
            return res.status(400).json({
                success: false,
                message: "Invalid export format. Use xlsx or csv."
            });
        }

        const filters = resolveReportFilters(req, res);
        if (!filters) return;

        const report = await buildReportData(filters);
        const generatedAt = new Date(report.generatedAt);
        const totals = report.totals || {};

        let expoTitle = "All expos";
        if (filters.expoId) {
            const expo = await Expo.findById(filters.expoId).select("title").lean();
            expoTitle = expo?.title || String(filters.expoId);
        }

        const summaryRows = [
            { section: "Report", metric: "Generated at", value: generatedAt, kind: "datetime" },
            { section: "Filters", metric: "Expo", value: expoTitle, kind: "text" },
            { section: "Filters", metric: "From", value: filters.from || null, kind: "date" },
            { section: "Filters", metric: "To", value: filters.to || null, kind: "date" },
            { section: "Filters", metric: "Users scope", value: report.filters.usersScope, kind: "text" },
            { section: "Totals", metric: "Total users", value: totals.totalUsers || 0, kind: "integer" },
            { section: "Totals", metric: "Total expos", value: totals.totalExpos || 0, kind: "integer" },
            { section: "Totals", metric: "Total applications", value: totals.totalApplications || 0, kind: "integer" },
            { section: "Totals", metric: "Total reservations", value: totals.totalReservations || 0, kind: "integer" },
            { section: "Totals", metric: "Approved booth revenue", value: totals.boothRevenue || 0, kind: "currency" }
        ];

        const exposRows = Object.entries(report.exposByStatus || {}).map(([status, count]) => ({
            status,
            count: Number(count) || 0
        }));
        const applicationRows = Object.entries(report.applicationsByStatus || {}).map(([status, count]) => ({
            status,
            count: Number(count) || 0
        }));
        const reservationRows = Object.entries(report.reservationsByStatus || {}).map(([status, count]) => ({
            status,
            count: Number(count) || 0
        }));
        const registrationRows = report.registrationsByMonth || [];
        const userRows = Object.entries(report.usersByRole || {}).map(([role, count]) => ({
            role,
            count: Number(count) || 0
        }));

        const stamp = generatedAt.toISOString().slice(0, 10);
        const filenameBase = `admin-report-${stamp}`;

        if (format === "csv") {
            const rows = [
                ...summaryRows.map((row) => [row.section, row.metric, reportCsvValue(row)]),
                ...exposRows.map((row) => ["Expos by status", row.status, row.count]),
                ...registrationRows.map((row) => ["Registrations by month", row.label, row.count]),
                ...applicationRows.map((row) => ["Applications by status", row.status, row.count]),
                ...reservationRows.map((row) => ["Reservations by status", row.status, row.count]),
                ...userRows.map((row) => ["Users by role", row.role, row.count])
            ];
            return sendCsv(res, filenameBase, REPORT_CSV_HEADERS, rows);
        }

        const workbook = createWorkbook();

        addSheet(workbook, {
            name: "Summary",
            title: "EventSphere Platform Report — Summary",
            exportDate: generatedAt,
            columns: [
                { header: "Section", value: (row) => row.section, minWidth: 12, maxWidth: 18 },
                { header: "Metric", value: (row) => row.metric, minWidth: 22, maxWidth: 34 },
                { header: "Value", value: (row) => row.value, cell: reportValueCell, minWidth: 16, maxWidth: 42 }
            ],
            rows: summaryRows
        });

        addSheet(workbook, {
            name: "Expos by Status",
            title: "Expos by Status",
            exportDate: generatedAt,
            columns: [
                { header: "Status", value: (row) => row.status, minWidth: 16, maxWidth: 24 },
                { header: "Expos", value: (row) => row.count, format: "integer", minWidth: 12, maxWidth: 16 }
            ],
            rows: exposRows,
            emptyText: "No expos match the current filters."
        });

        addSheet(workbook, {
            name: "Registrations by Month",
            title: "Registrations by Month",
            exportDate: generatedAt,
            columns: [
                { header: "Month", value: (row) => row.label, minWidth: 14, maxWidth: 20 },
                { header: "Registrations", value: (row) => row.count, format: "integer", minWidth: 14, maxWidth: 18 }
            ],
            rows: registrationRows,
            emptyText: "No registrations match the current filters."
        });

        addSheet(workbook, {
            name: "Applications by Status",
            title: "Applications by Status",
            exportDate: generatedAt,
            columns: [
                { header: "Status", value: (row) => row.status, minWidth: 16, maxWidth: 24 },
                { header: "Applications", value: (row) => row.count, format: "integer", minWidth: 14, maxWidth: 18 }
            ],
            rows: applicationRows,
            emptyText: "No applications match the current filters."
        });

        addSheet(workbook, {
            name: "Reservations by Status",
            title: "Reservations by Status",
            exportDate: generatedAt,
            columns: [
                { header: "Status", value: (row) => row.status, minWidth: 16, maxWidth: 24 },
                { header: "Reservations", value: (row) => row.count, format: "integer", minWidth: 14, maxWidth: 18 }
            ],
            rows: reservationRows,
            emptyText: "No reservations match the current filters."
        });

        addSheet(workbook, {
            name: "Users by Role",
            title: "Users by Role",
            exportDate: generatedAt,
            columns: [
                { header: "Role", value: (row) => row.role, minWidth: 14, maxWidth: 22 },
                { header: "Users", value: (row) => row.count, format: "integer", minWidth: 12, maxWidth: 16 }
            ],
            rows: userRows,
            emptyText: "No users match the current filters."
        });

        return await sendWorkbook(res, workbook, filenameBase);
    } catch (error) {
        next(error);
    }
};

module.exports = {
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
    exportReport,
    EXPO_STATUS_TRANSITIONS
};
