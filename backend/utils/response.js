
// ============================================
// CONSISTENT API RESPONSE ENVELOPE
// ============================================

/**
 * Every venue endpoint uses this envelope. Extra keys are retained so older
 * clients that still read `hall`, `booth`, `halls` or `booths` keep working.
 */
const sendSuccess = (res, payload = {}, fallbackStatus = 200) => {
    const { message, data, status, ...legacy } = payload;

    return res.status(status || fallbackStatus).json({
        success: true,
        message,
        data,
        errors: null,
        ...legacy
    });
};

const sendFailure = (res, status, message, errors = null) =>
    res.status(status).json({
        success: false,
        message,
        data: null,
        errors
    });

module.exports = { sendSuccess, sendFailure };
