const express = require("express");

const router = express.Router();

const { registerUser, loginUser, getMe } = require("../Controllers/authController");
const protect = require("../Middleware/authMiddleware");

// Public APIs
router.post("/register", registerUser);
router.post("/login", loginUser);

// Protected API: returns the logged-in user's profile.
router.get("/me", protect, getMe);

module.exports = router;
