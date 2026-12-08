const jwt = require("jsonwebtoken");
const { Server } = require("socket.io");

let io = null;
const userSockets = new Map();

/**
 * Attach authenticated Socket.IO to an existing HTTP server.
 * Clients must supply a JWT as `auth.token` during the handshake.
 */
const initSocket = (httpServer) => {
    io = new Server(httpServer, {
        cors: {
            origin: (
                process.env.CLIENT_URL ||
                process.env.FRONTEND_URL ||
                "http://localhost:5173"
            ).split(",").map((origin) => origin.trim()),
            credentials: true
        }
    });

    io.use((socket, next) => {
        const token = socket.handshake.auth?.token;

        if (!token) {
            return next(new Error("Authentication token is required."));
        }

        try {
            const decoded = jwt.verify(token, process.env.JWT_SECRET);
            socket.data.userId = String(decoded.id);
            socket.data.role = decoded.role;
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

        socket.on("join:expo", (expoId) => {
            if (expoId) {
                socket.join(`expo:${expoId}`);
            }
        });

        socket.on("leave:expo", (expoId) => {
            if (expoId) {
                socket.leave(`expo:${expoId}`);
            }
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
