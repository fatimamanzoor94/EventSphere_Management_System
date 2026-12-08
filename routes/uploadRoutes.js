const express = require("express");
const router = express.Router();

const {
    uploadSingleImage,
    uploadSingleDocument
} = require("../controllers/uploadController");
const { protect } = require("../middleware/authMiddleware");

router.use(protect);

router.post("/image", uploadSingleImage);
router.post("/document", uploadSingleDocument);

module.exports = router;
