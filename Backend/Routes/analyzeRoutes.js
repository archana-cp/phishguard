
const express = require("express");

const router = express.Router();

const { analyzeEmail } = require("../Controllers/analyzeController");
const protect = require("../Middleware/authMiddleware");

// Only logged-in users can analyze emails
router.post("/analyze", protect, analyzeEmail);

module.exports = router;
