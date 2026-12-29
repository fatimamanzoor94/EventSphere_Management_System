const { Server } = require("socket.io");
const { getAllowedOrigins } = require("../middleware/csrfMiddleware");
const { authenticateToken } = require("../utils/authToken");
const mongoose = require("mongoose");

const Expo = require("../models/Expo");
const ExpoApplication = require("../models/ExpoApplication");
const ExpoRegistration = require("../models/ExpoRegistration");

let io = null;
const userSockets = new Map();

const parseCookies = (header) => {
    const out = {};
    if (!header || typeof header !== "string") return out;
    header.split(";").forEach((part) => {
        const idx = part.indexOf("=");
        if (idx === -1) return;
        const key = part.slice(0, idx).trim();
        const val = part.slice(idx + 1).trim();
        if (key) out[key] = decodeURIComponent(val);
    });
    return out;
};

const getSocketToken = (socket) => {
    const authToken = socket.handshake.auth?.token;
    if (typeof authToken === "string" && authToken.trim()) return authToken.trim();

    const header = socket.handshake.headers?.authorization;
    if (typeof header === "string" && header.startsWith("Bearer ")) {
        const token = header.slice(7).trim();
        if (token) return token;
    }

    const cookies = parseCookies(socket.handshake.headers?.cookie);
    const cookieToken = cookies.eventsphere_token;
    if (typeof cookieToken === "string" && cookieToken.trim()) return cookieToken.trim();
    return null;
};

const makeRateLimiter = ({ limit, windowMs }) => {
    const buckets = new Map();
    return (key) => {
        const now = Date.now();
        const entry = buckets.get(key) || { count: 0, start: now };
        if (now - entry.start > windowMs) {
            entry.count = 0;
            entry.start = now;
        }
        entry.count += 1;
        buckets.set(key, entry);
        return entry.count <= limit;
    };
};

const allowEvent = makeRateLimiter({ limit: 30, windowMs: 10_000 });

const isValidObjectId = (id) => mongoose.Types.ObjectId.isValid(String(id || ""));

const canJoinExpo = async (user, expoId) => {
    if (!isValidObjectId(expoId)) {
        return { ok: false, message: "Invalid expo id." };
    }

    const expo = await Expo.findById(expoId).select("organizer status isPublished").lean();
    if (!expo) {
        return { ok: false, message: "Expo not found." };
    }

    const isPublic = expo.status === "Published" && expo.isPublished === true;
    if (isPublic) {
        return { ok: true };
    }

    if (user.role === "Admin") {
        return { ok: true };
    }

    if (user.role === "Organizer" && String(expo.organizer) === String(user._id)) {
        return { ok: true };
    }

    if (user.role === "Exhibitor") {
        const approved = await ExpoApplication.findOne({
            expo: expo._id,
            exhibitor: user._id,
            status: "Approved"
        }).select("_id").lean();
        if (approved) return { ok: true };
    }

    if (user.role === "Attendee") {
        const registration = await ExpoRegistration.findOne({
            expo: expo._id,
            attendee: user._id,
            status: { $in: ["Registered", "Attended"] }
        }).select("_id").lean();
        if (registration) return { ok: true };
    }

    return { ok: false, message: "You are not allowed to join this expo room." };
};

/**
 * Attach authenticated Socket.IO to an existing HTTP server.
 * Clients may supply JWT as `auth.token`, Bearer header, or httpOnly cookie.
 */
const initSocket = (httpServer) => {
    io = new Server(httpServer, {
        cors: {
            origin: getAllowedOrigins(),
            credentials: true
        }
    });

    io.use(async (socket, next) => {
        const token = getSocketToken(socket);
        if (!token) {
            return next(new Error("Authentication token is required."));
        }

        try {
            const result = await authenticateToken(token);
            if (!result.ok) {
                return next(new Error(result.message));
            }
            socket.data.userId = String(result.user._id);
            socket.data.role = result.user.role;
            socket.data.user = result.user;
            next();
        } catch (error) {
            next(new Error("Invalid or expired authentication token."));
        }
    });

    io.on("connection", (socket) => {
        const userId = socket.data.userId;

        if (!userSockets.has(userId)) {
            userSockets.set(userId, new Set());
        }
        userSockets.get(userId).add(socket.id);
        socket.join(`user:${userId}`);

        socket.on("join:expo", async (expoId, ack) => {
            try {
                if (!allowEvent(`${userId}:join`)) {
                    const payload = { ok: false, message: "Too many requests. Please slow down." };
                    socket.emit("join:expo:error", payload);
                    if (typeof ack === "function") ack(payload);
                    return;
                }

                if (typeof expoId !== "string" && typeof expoId !== "number") {
                    const payload = { ok: false, message: "Invalid expo id." };
                    socket.emit("join:expo:error", payload);
                    if (typeof ack === "function") ack(payload);
                    return;
                }

                const normalizedId = String(expoId);
                const result = await canJoinExpo(socket.data.user, normalizedId);
                if (!result.ok) {
                    const payload = { ok: false, message: result.message };
                    socket.emit("join:expo:error", payload);
                    if (typeof ack === "function") ack(payload);
                    return;
                }

                socket.join(`expo:${normalizedId}`);
                const payload = { ok: true, expoId: normalizedId };
                if (typeof ack === "function") ack(payload);
            } catch {
                const payload = { ok: false, message: "Unable to join expo room." };
                socket.emit("join:expo:error", payload);
                if (typeof ack === "function") ack(payload);
            }
        });

        socket.on("leave:expo", (expoId, ack) => {
            if (!allowEvent(`${userId}:leave`)) {
                if (typeof ack === "function") ack({ ok: false, message: "Too many requests." });
                return;
            }
            if (typeof expoId !== "string" && typeof expoId !== "number") {
                if (typeof ack === "function") ack({ ok: false, message: "Invalid expo id." });
                return;
            }
            const normalizedId = String(expoId);
            if (!isValidObjectId(normalizedId)) {
                if (typeof ack === "function") ack({ ok: false, message: "Invalid expo id." });
                return;
            }
            socket.leave(`expo:${normalizedId}`);
            if (typeof ack === "function") ack({ ok: true, expoId: normalizedId });
        });

        socket.on("disconnect", () => {
            const sockets = userSockets.get(userId);
            if (sockets) {
                sockets.delete(socket.id);
                if (sockets.size === 0) {
                    userSockets.delete(userId);
                }
            }
        });
    });

    return io;
};

const emitToUser = (userId, event, payload) => {
    if (!io || !userId) {
        return false;
    }
    io.to(`user:${String(userId)}`).emit(event, payload);
    return true;
};

const emitToRoom = (room, event, payload) => {
    if (!io || !room) {
        return false;
    }
    io.to(room).emit(event, payload);
    return true;
};

const getIo = () => io;

module.exports = {
    initSocket,
    emitToUser,
    emitToRoom,
    getIo
};
