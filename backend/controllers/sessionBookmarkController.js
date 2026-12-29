
const mongoose = require("mongoose");
const Session = require("../models/Session");
const SessionBookmark = require("../models/SessionBookmark");
const Expo = require("../models/Expo");

// =====================================
// ADD SESSION BOOKMARK
// =====================================

const addBookmark = async (req, res, next) => {
    try {
        const { sessionId } = req.params;

        if (!mongoose.Types.ObjectId.isValid(sessionId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid session ID."
            });
        }

        const session = await Session.findById(sessionId);

        if (!session) {
            return res.status(404).json({
                success: false,
                message: "Session not found."
            });
        }

        const existingBookmark = await SessionBookmark.findOne({
            session: sessionId,
            attendee: req.user._id
        });

        if (existingBookmark) {
            return res.status(409).json({
                success: false,
                message: "You have already bookmarked this session."
            });
        }

        const bookmark = await SessionBookmark.create({
            session: sessionId,
            attendee: req.user._id
        });

        return res.status(201).json({
            success: true,
            message: "Session bookmarked successfully.",
            bookmark
        });

    } catch (error) {
        next(error);
    }
};

// =====================================
// GET MY BOOKMARKS
// =====================================

const getMyBookmarks = async (req, res, next) => {
    try {
        const bookmarks = await SessionBookmark.find({
            attendee: req.user._id
        })
            .populate({
                path: "session",
                populate: [
                    { path: "speaker", select: "fullName designation organization" },
                    { path: "expo", select: "title venue city startDate endDate" }
                ]
            })
            .sort({ bookmarkedAt: -1 });

        return res.status(200).json({
            success: true,
            totalBookmarks: bookmarks.length,
            bookmarks
        });

    } catch (error) {
        next(error);
    }
};

// =====================================
// REMOVE SESSION BOOKMARK
// =====================================

const removeBookmark = async (req, res, next) => {
    try {
        const { bookmarkId } = req.params;

        if (!mongoose.Types.ObjectId.isValid(bookmarkId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid bookmark ID."
            });
        }

        const bookmark = await SessionBookmark.findOne({
            _id: bookmarkId,
            attendee: req.user._id
        });

        if (!bookmark) {
            return res.status(404).json({
                success: false,
                message: "Bookmark not found."
            });
        }

        await bookmark.deleteOne();

        return res.status(200).json({
            success: true,
            message: "Bookmark removed successfully."
        });

    } catch (error) {
        next(error);
    }
};

module.exports = {
    addBookmark,
    getMyBookmarks,
    removeBookmark
};
