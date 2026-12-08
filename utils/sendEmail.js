const nodemailer = require("nodemailer");

// =====================================
// EMAIL SERVICE
// =====================================

let transporter = null;

const positiveInt = (value, fallback) => {
    const parsed = Number.parseInt(value || "", 10);
    return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
};

const getSmtpPort = () =>
    positiveInt(
        process.env.EMAIL_PORT,
        process.env.EMAIL_SECURE === "true" ? 465 : 587
    );

const getTransporter = () => {
    if (transporter) {
        return transporter;
    }

    const port = getSmtpPort();

    transporter = nodemailer.createTransport({
        host: process.env.EMAIL_HOST || "smtp.gmail.com",
        port,
        secure: process.env.EMAIL_SECURE === "true" || port === 465,
        auth: {
            user: process.env.EMAIL_USER,
            pass: process.env.EMAIL_PASS
        },
        // Prevent a misconfigured SMTP server from hanging a request.
        connectionTimeout: positiveInt(process.env.EMAIL_TIMEOUT, 8000),
        greetingTimeout: positiveInt(process.env.EMAIL_TIMEOUT, 8000),
        socketTimeout: positiveInt(process.env.EMAIL_TIMEOUT, 10000)
    });

    return transporter;
};

const getFromAddress = () => process.env.EMAIL_FROM || process.env.EMAIL_USER || "";

const getFrontendUrl = () => {
    const configured =
        process.env.FRONTEND_URL ||
        String(process.env.CLIENT_URL || "").split(",")[0] ||
        "http://localhost:5173";

    return configured.trim().replace(/\/+$/, "");
};

const describeEmailError = (error) => {
    const code = String(error?.code || error?.responseCode || "");
    const rawMessage = String(error?.message || "");
    const response = String(error?.response || "");
    const text = `${code} ${rawMessage} ${response}`.toLowerCase();

    if (
        code === "EAUTH" ||
        code === "535" ||
        /invalid login|authentication failed|bad credentials/.test(text)
    ) {
        return "SMTP authentication failed (EAUTH/535). Check EMAIL_USER and EMAIL_PASS; Gmail needs an App Password with 2-Step Verification enabled.";
    }

    if (
        code === "534" ||
        /application-specific password required|app password/.test(text)
    ) {
        return "Gmail rejected the password (534). Generate a new Gmail App Password after enabling 2-Step Verification.";
    }

    if (
        /invalid sender|sender address rejected|mail from|from address|553 /.test(text) ||
        (code === "550" && /sender|from/.test(text))
    ) {
        return "The sender was rejected. EMAIL_FROM must match the authenticated EMAIL_USER or be an approved alias.";
    }

    if (
        /daily sending limit|rate limit|too many messages|message limit|421 |454 /.test(text) ||
        code === "421" ||
        code === "454"
    ) {
        return "The email provider is rate-limiting sends (421/454/daily limit). Check the provider dashboard or switch provider for development.";
    }

    if (
        /econnection|etimedout|esocket|enotfound|econnreset|eai_again/.test(text)
    ) {
        return "SMTP connection failed. Check EMAIL_HOST, EMAIL_PORT and EMAIL_SECURE, plus any firewall or network blocking.";
    }

    if (code === "550") {
        return "The recipient or sender was rejected by the SMTP server (550). Check EMAIL_FROM and the destination address.";
    }

    return rawMessage || "Unknown SMTP error.";
};

const logEmailError = (context, error) => {
    const code = error?.code || error?.responseCode || "NO_CODE";
    const response = error?.response
        ? String(error.response).replace(/\s+/g, " ").trim().slice(0, 500)
        : "none";
    const message = String(error?.message || "Unknown error");

    console.error(`${context}: ${describeEmailError(error)}`);
    console.error(`${context} details: code=${code}; response=${response}; message=${message}`);
};

const verifyEmailService = async () => {
    if (process.env.NODE_ENV === "test") {
        console.log("Email service delivery skipped in test environment.");
        return false;
    }

    if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
        console.error("Email service FAILED: EMAIL_USER or EMAIL_PASS is not set.");
        return false;
    }

    try {
        await getTransporter().verify();
        console.log("Email service ready");
        return true;
    } catch (error) {
        logEmailError("Email service FAILED", error);
        return false;
    }
};

// Dev-only safety net. Raw tokens must never be logged in production.
const logDevVerificationLink = (token, force = false) => {
    if (process.env.NODE_ENV === "production" || !token) {
        return;
    }

    if (!force && process.env.EMAIL_DEV_LOG !== "true") {
        return;
    }

    console.log(`DEV ONLY: verification link -> ${getFrontendUrl()}/verify-email/${token}`);
};

const textFromHtml = (html) =>
    String(html)
        .replace(/<br\s*\/?>/gi, "\n")
        .replace(/<\/(p|h[1-6]|div|li)>/gi, "\n")
        .replace(/<[^>]*>/g, "")
        .replace(/&nbsp;/g, " ")
        .replace(/\n{3,}/g, "\n\n")
        .trim();

const escapeHtml = (value) =>
    String(value || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");

// Password reset email template. All colors are taken from the EventSphere
// Tailwind theme / CSS variables so transactional mail matches the frontend.
const buildPasswordResetEmail = ({ fullName, resetURL }) => {
    const displayName = String(fullName || "").replace(/\s+/g, " ").trim() || "there";
    const safeName = escapeHtml(displayName);
    const safeResetURL = escapeHtml(String(resetURL || ""));
    const year = new Date().getFullYear();

    const html = `
<!doctype html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta http-equiv="X-UA-Compatible" content="IE=edge">
    <title>Reset your password</title>
</head>
<body style="margin:0;padding:0;background-color:#F5EAF4;font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#3B3857;">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;">We received a request to reset your EventSphere password.</div>
    <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background-color:#F5EAF4;border-collapse:collapse;">
        <tr>
            <td align="center" style="padding:32px 12px;">
                <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="max-width:600px;border-collapse:collapse;background-color:#FFFFFF;border:1px solid #E4DDF0;border-radius:16px;box-shadow:0 10px 30px rgba(48,36,92,0.10);">
                    <tr>
                        <td align="center" style="padding:30px 6% 24px;border-bottom:1px solid #E4DDF0;">
                            <div style="font-size:22px;font-weight:800;letter-spacing:-0.4px;line-height:1.2;">
                                <span style="color:#5B3FC4;">Event</span><span style="color:#D946A6;">Sphere</span>
                            </div>
                            <div style="margin-top:8px;font-size:10px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:#6B6889;">Account security</div>
                        </td>
                    </tr>
                    <tr>
                        <td align="center" style="padding:36px 6% 6px;">
                            <h1 style="margin:0;font-size:28px;line-height:1.25;font-weight:700;color:#15132D;">Reset your password</h1>
                        </td>
                    </tr>
                    <tr>
                        <td align="center" style="padding:12px 8% 0;font-size:16px;line-height:1.65;color:#3B3857;">
                            <p style="margin:0 0 16px;">Hello ${safeName},</p>
                            <p style="margin:0 0 24px;">We received a request to reset the password for your EventSphere account. Use the button below to choose a new one.</p>
                        </td>
                    </tr>
                    <tr>
                        <td align="center" style="padding:8px 6% 4px;">
                            <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;">
                                <tr>
                                    <td align="center" bgcolor="#5B3FC4" style="border-radius:999px;background-color:#5B3FC4;background-image:linear-gradient(135deg,#4C35B8 0%,#8064A8 55%,#D946A6 100%);box-shadow:0 8px 22px rgba(91,63,196,0.28);">
                                        <a href="${safeResetURL}" style="display:inline-block;padding:16px 34px;border-radius:999px;color:#FFFFFF;font-size:16px;font-weight:700;line-height:1;text-decoration:none;">Reset My Password</a>
                                    </td>
                                </tr>
                            </table>
                        </td>
                    </tr>
                    <tr>
                        <td align="center" style="padding:16px 6% 0;font-size:13px;line-height:1.5;color:#6B6889;">This link expires in 10 minutes.</td>
                    </tr>
                    <tr>
                        <td style="padding:28px 8% 0;font-size:13px;line-height:1.6;color:#6B6889;">
                            <p style="margin:0 0 8px;">If the button doesn't work, copy and paste this link into your browser:</p>
                            <p style="margin:0;font-size:12px;color:#6B6889;word-break:break-all;overflow-wrap:anywhere;">
                                <a href="${safeResetURL}" style="color:#5B3FC4;text-decoration:underline;">${safeResetURL}</a>
                            </p>
                        </td>
                    </tr>
                    <tr>
                        <td style="padding:24px 8% 32px;">
                            <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="border-collapse:collapse;background-color:#F5EAF4;border:1px solid #E4DDF0;border-radius:10px;">
                                <tr>
                                    <td style="padding:14px 16px;font-size:13px;line-height:1.6;color:#3B3857;">
                                        <strong style="color:#15132D;">Security note:</strong> If you didn't request a password reset, you can safely ignore this email. Your password will not change.
                                    </td>
                                </tr>
                            </table>
                        </td>
                    </tr>
                    <tr>
                        <td align="center" style="padding:20px 6% 28px;border-top:1px solid #E4DDF0;">
                            <p style="margin:0 0 6px;font-size:14px;font-weight:700;color:#15132D;">EventSphere Team</p>
                            <p style="margin:0;font-size:12px;line-height:1.6;color:#6B6889;">This email was sent because a password reset was requested for your account.</p>
                            <p style="margin:8px 0 0;font-size:11px;color:#6B6889;">&copy; ${year} EventSphere. All rights reserved.</p>
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
</body>
</html>
    `;

    const text = `Hello ${displayName},\n\n` +
        "We received a request to reset the password for your EventSphere account.\n\n" +
        `Reset My Password:\n${resetURL}\n\n` +
        "This link expires in 10 minutes.\n\n" +
        `If the button doesn't work, copy and paste this link into your browser:\n${resetURL}\n\n` +
        "If you didn't request a password reset, you can safely ignore this email. Your password will not change.\n\n" +
        "EventSphere Team\n" +
        "This email was sent because a password reset was requested for your account.\n" +
        `© ${year} EventSphere. All rights reserved.`;

    return { html, text };
};

const sendEmail = async (options) => {
    const from = getFromAddress();

    if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
        throw new Error("Email service is not configured. Set EMAIL_USER, EMAIL_PASS and optionally EMAIL_FROM.");
    }

    const html = options?.html || options?.message;

    if (!options?.email || !options?.subject || !html) {
        throw new Error("Email, subject and message are required.");
    }

    const mailOptions = {
        from: `"EventSphere" <${from}>`,
        replyTo: process.env.EMAIL_REPLY_TO || from,
        to: options.email,
        subject: options.subject,
        text: options.text || textFromHtml(html),
        html
    };

    try {
        return await getTransporter().sendMail(mailOptions);
    } catch (error) {
        logEmailError("Email send failed", error);
        throw error;
    }
};

const sendVerificationEmail = async ({ email, fullName, token }) => {
    const url = `${getFrontendUrl()}/verify-email/${token}`;
    const safeName = escapeHtml(fullName);

    const message = `
        <div style="font-family:Arial,sans-serif;color:#0f172a;line-height:1.5;">
            <h2 style="margin:0 0 16px;font-size:20px;">Verify your EventSphere email</h2>
            <p>Hello ${safeName},</p>
            <p>Thanks for registering. Please verify your email address to activate your EventSphere account.</p>
            <p style="margin:28px 0;">
                <a href="${url}" style="display:inline-block;padding:12px 22px;border-radius:999px;background:#2d6a99;color:#ffffff;font-weight:700;text-decoration:none;">
                    Verify email
                </a>
            </p>
            <p>If the button does not work, paste this link into your browser:</p>
            <p style="word-break:break-all;"><a href="${url}">${url}</a></p>
            <p>This link expires in 24 hours. If you did not create an EventSphere account, you can ignore this email.</p>
            <p>EventSphere Team</p>
        </div>
    `;

    const text = `Hello ${fullName || "there"},\n\n` +
        `Verify your EventSphere email by opening this link:\n${url}\n\n` +
        "This link expires in 24 hours. If you did not create an EventSphere account, you can ignore this email.\n\n" +
        "EventSphere Team";

    try {
        const result = await sendEmail({
            email,
            subject: "Verify your EventSphere email",
            message,
            text
        });
        logDevVerificationLink(token);
        return result;
    } catch (error) {
        logDevVerificationLink(token, true);
        throw error;
    }
};

// Keep the default export compatible with existing callers.
module.exports = sendEmail;
module.exports.sendEmail = sendEmail;
module.exports.sendVerificationEmail = sendVerificationEmail;
module.exports.buildPasswordResetEmail = buildPasswordResetEmail;
module.exports.verifyEmailService = verifyEmailService;
module.exports.logDevVerificationLink = logDevVerificationLink;
module.exports.logEmailError = logEmailError;
