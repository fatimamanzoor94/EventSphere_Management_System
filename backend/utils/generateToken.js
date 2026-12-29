const jwt = require("jsonwebtoken");

// =====================================
// GENERATE JWT TOKEN
// =====================================

const generateToken = (userId, role, tokenVersion = 0) => {

    const secret = process.env.JWT_SECRET;
    if (!secret || typeof secret !== "string" || secret.length < 32) {
        throw new Error("JWT configuration error.");
    }

    return jwt.sign(
        {
            id: userId,
            role: role,
            tokenVersion: tokenVersion
        },
        secret,
        {
            expiresIn: process.env.JWT_EXPIRES_IN || "7d"
        }
    );

};

// Export function
module.exports = generateToken;
