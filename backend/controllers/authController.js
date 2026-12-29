
const User = require("../models/User");
const bcrypt = require("bcryptjs");
const generateToken = require("../utils/generateToken");
const { setAuthCookie, clearAuthCookie } = require("../utils/cookieAuth");
const crypto = require("crypto");
const sendEmail = require("../utils/sendEmail");
const { sendVerificationEmail, buildPasswordResetEmail } = sendEmail;
const ConsentRecord = require("../models/ConsentRecord");
const { logActivity } = require("../utils/activity");
const SupportTicket = require("../models/SupportTicket");
const { createTicketWithRetry } = require("../utils/ticketNumber");
const { createNotification } = require("../utils/notify");
const asyncHandler = require("../utils/asyncHandler");
const AppError = require("../utils/AppError");
const { policyVersion } = require("../config/registration");
const { avatarPublicUrl, removeLocalAvatar } = require("../utils/upload");

// =====================================
// REGISTER NEW USER
// =====================================

const register = asyncHandler(async (req, res, next) => {
    const { fullName, email, password, role } = req.body;

    // The pre-check gives a fast, field-specific 409. The unique index is the
    // authoritative guard against concurrent registrations.
    const existingUser = await User.findOne({ email });

    if (existingUser) {
        const error = new AppError(
            "An account with this email already exists.",
            409
        );
        error.fieldErrors = {
            email: ["An account with this email already exists."]
        };
        return next(error);
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const verificationToken = crypto.randomBytes(32).toString("hex");
    const hashedVerificationToken = crypto
        .createHash("sha256")
        .update(verificationToken)
        .digest("hex");

    let newUser;

    try {
        newUser = await User.create({
            fullName,
            email,
            password: hashedPassword,
            role,
            privacyPolicyAccepted: req.body.privacyPolicyAccepted === true,
            termsAccepted: req.body.termsAccepted === true,
            marketingConsent: req.body.marketingConsent === true,
            emailVerificationToken: hashedVerificationToken,
            emailVerificationExpires: Date.now() + 24 * 60 * 60 * 1000
        });
    } catch (error) {
        if (error.code === 11000) {
            const duplicateError = new AppError(
                "An account with this email already exists.",
                409
            );
            duplicateError.fieldErrors = {
                email: ["An account with this email already exists."]
            };
            return next(duplicateError);
        }

        throw error;
    }

    const consentTypes = [
        ["privacyPolicyAccepted", "PrivacyPolicy"],
        ["termsAccepted", "Terms"],
        ["marketingConsent", "Marketing"]
    ];

    await Promise.all(
        consentTypes
            .filter(([field]) => req.body[field] === true)
            .map(([field, type]) =>
                ConsentRecord.create({
                    user: newUser._id,
                    type,
                    accepted: true,
                    version: policyVersion,
                    ip: req.ip || "",
                    userAgent: req.headers["user-agent"] || ""
                })
            )
    );

    // Account creation must succeed even when SMTP is unavailable. Test suites
    // intentionally simulate delivery; development and production use real SMTP.
    const emailDeliverySkipped = process.env.NODE_ENV === "test";
    let emailSent = emailDeliverySkipped;

    if (!emailDeliverySkipped) {
        try {
            await sendVerificationEmail({
                email,
                fullName: newUser.fullName,
                token: verificationToken
            });
            emailSent = true;
        } catch (emailError) {
            emailSent = false;
        }
    }

    await logActivity(req, {
        action: "USER_REGISTERED",
        entityType: "User",
        entityId: newUser._id,
        description: `New ${role} account registered`
    });

    return res.status(201).json({
        success: true,
        message: emailSent
            ? "Registration successful!"
            : "Account created, but we could not send the verification email. Please use Resend email.",
        emailSent,
        user: {
            id: newUser._id,
            fullName: newUser.fullName,
            email: newUser.email,
            role: newUser.role,
            isEmailVerified: newUser.isEmailVerified
        }
    });
});


// =====================================
// LOGIN EXISTING USER
// =====================================

const login = async (req, res, next) => {
    try {
        const { email, password } = req.body;

        // 1. Validate required fields
        if (!email || !password) {
            return res.status(400).json({
                success: false,
                message: "Please provide email and password."
            });
        }

        if (typeof email !== "string" || typeof password !== "string") {
            return res.status(400).json({
                success: false,
                message: "Invalid email or password."
            });
        }

        // 2. Normalize email
        const normalizedEmail = email.trim().toLowerCase();

        // 3. Find user and include hidden password
        const user = await User.findOne({
            email: normalizedEmail
        }).select("+password");

        if (!user) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password."
            });
        }

        // 4. Check account status
        if (!user.isActive) {
            return res.status(403).json({
                success: false,
                message: "Your account is inactive."
            });
        }

        // 5. Compare passwords
        const isPasswordCorrect = await bcrypt.compare(
            password,
            user.password
        );

        if (!isPasswordCorrect) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password."
            });
        }

        // Email format and MX checks cannot prove the inbox exists, so login
        // stays blocked until the verification link is used.
        if (!user.isEmailVerified) {
            return res.status(403).json({
                success: false,
                message: "Please verify your email before logging in.",
                code: "EMAIL_NOT_VERIFIED"
            });
        }

        // 6. Generate JWT token bound to the current token version
        const token = generateToken(
            user._id,
            user.role,
            user.tokenVersion ?? 0
        );

        // Set httpOnly auth cookie (Bearer header still supported as fallback).
        setAuthCookie(res, token);

        user.lastLoginAt = new Date();
        await user.save({ validateBeforeSave: false });

        // Attach actor context so activity logging attributes this login.
        req.user = { _id: user._id, role: user.role, fullName: user.fullName, email: user.email };

        await logActivity(req, {
            action: "USER_LOGIN",
            entityType: "User",
            entityId: user._id,
            description: `User signed in (${user.email})`
        });

        // 7. Success response
        return res.status(200).json({
            success: true,
            message: "Login successful!",
            token,
            user: {
                id: user._id,
                fullName: user.fullName,
                email: user.email,
                role: user.role,
                avatar: user.avatar || "",
                isEmailVerified: user.isEmailVerified,
                isActive: user.isActive
            }
        });

    } catch (error) {
        next(error);
    }
};


// =====================================
// FORGOT PASSWORD
// =====================================

const forgotPassword = async (req, res, next) => {
    try {
        const { email } = req.body;

        // 1. Validate email
        if (!email || typeof email !== "string") {
            return res.status(400).json({
                success: false,
                message: "Please provide your email address."
            });
        }

        const normalizedEmail = email.trim().toLowerCase();

        // 2. Find user
        const user = await User.findOne({
            email: normalizedEmail
        });

        // 3. Generic response for security (never reveal account existence)
        const successMessage =
            "If an account with this email exists, a password reset link has been sent.";

        if (!user || !user.isActive) {
            return res.status(200).json({
                success: true,
                message: successMessage
            });
        }

        // 4. Generate secure random token
        const resetToken = crypto.randomBytes(32).toString("hex");

        // 5. Hash token
        const hashedToken = crypto
            .createHash("sha256")
            .update(resetToken)
            .digest("hex");

        // 6. Save hashed token and expiry
        user.passwordResetToken = hashedToken;

        user.passwordResetExpires =
            Date.now() + 10 * 60 * 1000;

        await user.save({ validateBeforeSave: false });

        // 7. Create reset URL
        const frontendURL =
            process.env.FRONTEND_URL || "http://localhost:5173";

        const resetURL =
            `${frontendURL}/reset-password/${resetToken}`;

        // 8. Send email
        try {
            const { html, text } = buildPasswordResetEmail({
                fullName: user.fullName,
                resetURL
            });

            await sendEmail({
                email: user.email,
                subject: "EventSphere - Password Reset Request",
                message: html,
                text
            });

            console.log("Password Reset Email Sent Successfully!");

        } catch (emailError) {
            console.error("Email Sending Error:", emailError.message);

            // Clear the token and keep the response generic. The failure is
            // logged server-side only, so account existence is not disclosed.
            console.error("Password reset email failed:", emailError.message);

            user.passwordResetToken = null;
            user.passwordResetExpires = null;

            await user.save({ validateBeforeSave: false });
        }

        // 9. Success response
        return res.status(200).json({
            success: true,
            message: successMessage
        });

    } catch (error) {
        next(error);
    }
};


// =====================================
// RESET PASSWORD
// =====================================

const resetPassword = async (req, res, next) => {
    try {
        const { token } = req.params;
        const { password } = req.body;

        // 1. Validate password
        if (!password || typeof password !== "string") {
            return res.status(400).json({
                success: false,
                message: "Please provide your new password."
            });
        }

        if (password.length < 8) {
            return res.status(400).json({
                success: false,
                message: "Password must be at least 8 characters long."
            });
        }

        // 2. Validate token
        if (!token || typeof token !== "string") {
            return res.status(400).json({
                success: false,
                message: "Password reset token is missing."
            });
        }

        // 3. Hash received token
        const hashedToken = crypto
            .createHash("sha256")
            .update(token)
            .digest("hex");

        // 4. Find user with valid token
        const user = await User.findOne({
            passwordResetToken: hashedToken,
            passwordResetExpires: { $gt: Date.now() }
        });

        if (!user || !user.isActive) {
            return res.status(400).json({
                success: false,
                message: "Invalid or expired password reset token."
            });
        }

        // 5. Hash new password
        user.password = await bcrypt.hash(password, 12);

        // 6. Clear reset token and invalidate all existing sessions
        user.passwordResetToken = null;
        user.passwordResetExpires = null;
        user.tokenVersion = (user.tokenVersion ?? 0) + 1;

        // 7. Save updated password
        await user.save();

        // 8. Success response
        return res.status(200).json({
            success: true,
            message: "Password has been reset successfully. Please login with your new password."
        });

    } catch (error) {
        next(error);
    }
};


// =====================================
// CURRENT USER
// =====================================

const getMe = async (req, res, next) => {
    try {
        const user = await User.findById(req.user._id).select(
            "-password -passwordResetToken -emailVerificationToken -emailVerificationConsumedToken"
        );

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found."
            });
        }

        return res.status(200).json({
            success: true,
            user
        });
    } catch (error) {
        next(error);
    }
};

// =====================================
// LOGOUT (invalidates all issued JWTs for this user)
// =====================================

const logout = async (req, res, next) => {
    try {
        const user = await User.findById(req.user._id);

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found."
            });
        }

        user.tokenVersion = (user.tokenVersion ?? 0) + 1;
        await user.save({ validateBeforeSave: false });

        clearAuthCookie(res);

        await logActivity(req, {
            action: "USER_LOGOUT",
            entityType: "User",
            entityId: user._id,
            description: "User signed out"
        });

        return res.status(200).json({
            success: true,
            message: "Logged out successfully."
        });
    } catch (error) {
        next(error);
    }
};

// =====================================
// EMAIL VERIFICATION
// =====================================

const verifyEmail = async (req, res, next) => {
    try {
        const { token } = req.params;

        if (!token || typeof token !== "string") {
            return res.status(400).json({
                success: false,
                message: "Verification token is missing."
            });
        }

        const hashedToken = crypto
            .createHash("sha256")
            .update(token)
            .digest("hex");

        const user = await User.findOne({
            $or: [
                { emailVerificationToken: hashedToken },
                { emailVerificationConsumedToken: hashedToken }
            ]
        });

        if (!user) {
            return res.status(400).json({
                success: false,
                message: "Invalid or expired verification token."
            });
        }

        if (user.isEmailVerified) {
            return res.status(200).json({
                success: true,
                message: "Email verified successfully."
            });
        }

        if (
            !user.emailVerificationExpires ||
            new Date(user.emailVerificationExpires).getTime() <= Date.now()
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid or expired verification token."
            });
        }

        user.isEmailVerified = true;
        user.emailVerificationToken = null;
        user.emailVerificationConsumedToken = hashedToken;
        user.emailVerificationExpires = null;
        await user.save({ validateBeforeSave: false });

        await logActivity(req, {
            action: "EMAIL_VERIFIED",
            entityType: "User",
            entityId: user._id,
            description: "Email address verified"
        });

        return res.status(200).json({
            success: true,
            message: "Email verified successfully."
        });
    } catch (error) {
        next(error);
    }
};

const resendVerification = async (req, res, next) => {
    try {
        // Signed-in profiles use req.user; the registration success screen and
        // unverified-login flow provide the email address instead.
        const bodyEmail =
            typeof req.body?.email === "string"
                ? req.body.email.trim().toLowerCase()
                : "";
        const user = req.user
            ? await User.findById(req.user._id)
            : bodyEmail
                ? await User.findOne({ email: bodyEmail })
                : null;

        if (!user) {
            // Avoid revealing whether an address has an account.
            return res.status(200).json({
                success: true,
                message: "If the account needs verification, a new email has been sent."
            });
        }

        if (user.isEmailVerified) {
            return res.status(200).json({
                success: true,
                message: "Email is already verified."
            });
        }

        const token = crypto.randomBytes(32).toString("hex");
        user.emailVerificationToken = crypto
            .createHash("sha256")
            .update(token)
            .digest("hex");
        user.emailVerificationExpires = Date.now() + 24 * 60 * 60 * 1000;
        await user.save({ validateBeforeSave: false });

        // Saving before delivery invalidates the previous token immediately.
        const emailDeliverySkipped = process.env.NODE_ENV === "test";
        let emailSent = emailDeliverySkipped;

        if (!emailDeliverySkipped) {
            try {
                await sendVerificationEmail({
                    email: user.email,
                    fullName: user.fullName,
                    token
                });
                emailSent = true;
            } catch (emailError) {
                emailSent = false;
            }
        }

        if (!emailSent) {
            return res.status(503).json({
                success: false,
                emailSent: false,
                message: "Email service is unavailable. Please try again later."
            });
        }

        return res.status(200).json({
            success: true,
            emailSent: true,
            message: emailDeliverySkipped
                ? "Verification email sent (test mode)."
                : "Verification email sent."
        });
    } catch (error) {
        next(error);
    }
};

// =====================================
// PROFILE AND PRIVACY
// =====================================

const updateMyProfile = async (req, res, next) => {
    const discardUploadedAvatar = () => {
        if (req.file?.filename) {
            removeLocalAvatar(`/uploads/avatars/${req.file.filename}`, req);
        }
    };

    try {
        const body = req.body || {};
        const currentUser = await User.findById(req.user._id).select("avatar");

        if (!currentUser) {
            discardUploadedAvatar();
            return res.status(404).json({
                success: false,
                message: "User not found."
            });
        }

        const allowed = ["fullName", "phone", "organization", "bio", "avatar"];
        const updates = {};

        for (const field of allowed) {
            if (Object.prototype.hasOwnProperty.call(body, field)) {
                updates[field] = body[field];
            }
        }

        // An uploaded file always takes priority over the Avatar URL field.
        if (req.file) {
            updates.avatar = avatarPublicUrl(req.file, req);
        }

        const user = await User.findByIdAndUpdate(
            req.user._id,
            { $set: updates },
            { new: true, runValidators: true }
        ).select("-password -passwordResetToken -emailVerificationToken -emailVerificationConsumedToken");

        if (req.file) {
            removeLocalAvatar(currentUser.avatar, req);
        }

        await logActivity(req, {
            action: "PROFILE_UPDATED",
            entityType: "User",
            entityId: req.user._id,
            description: "Profile details updated"
        });

        return res.status(200).json({
            success: true,
            message: "Profile updated successfully.",
            user
        });
    } catch (error) {
        discardUploadedAvatar();
        next(error);
    }
};

const updateConsent = async (req, res, next) => {
    try {
        const fields = [
            "privacyPolicyAccepted",
            "termsAccepted",
            "marketingConsent"
        ];
        const updates = {};

        for (const field of fields) {
            if (typeof req.body[field] === "boolean") {
                updates[field] = req.body[field];
            }
        }

        const user = await User.findByIdAndUpdate(
            req.user._id,
            { $set: updates },
            { new: true }
        ).select("-password -passwordResetToken -emailVerificationToken -emailVerificationConsumedToken");

        const consentTypes = {
            privacyPolicyAccepted: "PrivacyPolicy",
            termsAccepted: "Terms",
            marketingConsent: "Marketing"
        };

        await Promise.all(
            Object.entries(updates).map(([field, accepted]) =>
                ConsentRecord.create({
                    user: req.user._id,
                    type: consentTypes[field],
                    accepted,
                    ip: req.ip || "",
                    userAgent: req.headers["user-agent"] || ""
                })
            )
        );

        return res.status(200).json({
            success: true,
            message: "Privacy preferences saved.",
            user
        });
    } catch (error) {
        next(error);
    }
};

const getConsentRecords = async (req, res, next) => {
    try {
        const records = await ConsentRecord.find({ user: req.user._id }).sort({
            createdAt: -1
        });

        return res.status(200).json({
            success: true,
            count: records.length,
            records
        });
    } catch (error) {
        next(error);
    }
};

const accountRequestSubjects = {
    deactivate: "Account deactivation request",
    delete: "Account deletion request",
    export: "Data export request",
    other: "Account request"
};

// Requests are recorded as support tickets; no data is deleted here.
const requestAccountAction = async (req, res, next) => {
    try {
        const { action, reason } = req.body;

        if (!["deactivate", "delete", "export", "other"].includes(action)) {
            return res.status(400).json({
                success: false,
                message: "Action must be one of: deactivate, delete, export, other."
            });
        }

        const user = await User.findById(req.user._id);

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found."
            });
        }

        const ticket = await createTicketWithRetry(SupportTicket, {
            user: user._id,
            subject: accountRequestSubjects[action],
            description:
                String(reason || "No reason provided.").slice(0, 2000),
            category: "Account",
            priority: "High",
            status: "Open"
        });

        if (action === "delete") {
            user.deletionRequestedAt = new Date();
            user.deletionReason = String(reason || "").slice(0, 500);
            await user.save({ validateBeforeSave: false });
        }

        const admins = await User.find({ role: "Admin", isActive: true }).select(
            "_id"
        );
        await Promise.all(
            admins.map((admin) =>
                createNotification({
                    recipient: admin._id,
                    type: "System",
                    title: "Account request",
                    message: `${user.fullName} requested account ${action}.`,
                    data: { ticketId: ticket._id, action }
                })
            )
        );

        await logActivity(req, {
            action: "ACCOUNT_REQUEST",
            entityType: "SupportTicket",
            entityId: ticket._id,
            description: `Account ${action} request submitted`
        });

        return res.status(201).json({
            success: true,
            message:
                "Request submitted. An administrator will review it. No data has been deleted.",
            ticket
        });
    } catch (error) {
        next(error);
    }
};

// =====================================
// EXPORT CONTROLLER FUNCTIONS
// =====================================

module.exports = {
    register,
    login,
    getMe,
    logout,
    verifyEmail,
    resendVerification,
    updateMyProfile,
    updateConsent,
    getConsentRecords,
    requestAccountAction,
    forgotPassword,
    resetPassword
};
