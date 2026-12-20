const express = require("express");

const router = express.Router();

const { getDashboardStats } = require("../Controllers/dashboardController");
const protect = require("../Middleware/authMiddleware");

router.get("/stats", protect, getDashboardStats);

module.exports = router;
