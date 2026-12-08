
const { validationResult } = require("express-validator");

// ============================================
// REQUEST VALIDATION HANDLER
// ============================================

const validateRequest = (req, res, next) => {
    const errors = validationResult(req);

    if (!errors.isEmpty()) {
        const groupedErrors = {};

        for (const error of errors.array()) {
            const field = error.path || "_body";

            if (!groupedErrors[field]) {
                groupedErrors[field] = [];
            }

            groupedErrors[field].push(error.msg);
        }

        return res.status(400).json({
            success: false,
            message:
                res.locals.validationMessage ||
                "Please correct the highlighted fields.",
            data: null,
            errors: groupedErrors
        });
    }

    next();
};

module.exports = validateRequest;
