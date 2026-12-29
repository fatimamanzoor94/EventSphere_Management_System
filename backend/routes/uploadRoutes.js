const express = require("express");
const router = express.Router();

const {
    uploadSingleImage,
    uploadSingleDocument,
    downloadDocument
} = require("../controllers/uploadController");
const { protect } = require("../middleware/authMiddleware");

router.use(protect);

router.post("/image", uploadSingleImage);
router.post("/document", uploadSingleDocument);
router.get("/document/:filename", downloadDocument);

module.exports = router;
