
const jwt = require("jsonwebtoken");

// =====================================
// GENERATE JWT TOKEN
// =====================================

const generateToken = (userId, role, tokenVersion = 0) => {

    return jwt.sign(
        {
            id: userId,
            role: role,
            tokenVersion: tokenVersion
        },
        process.env.JWT_SECRET,
        {
            expiresIn: process.env.JWT_EXPIRES_IN || "7d"
        }
    );

};

// Export function
module.exports = generateToken;
