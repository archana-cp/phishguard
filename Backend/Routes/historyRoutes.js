const express = require("express");

const router = express.Router();

const {
  getHistory,
  getScanById,
  deleteScan
} = require("../Controllers/historyController");
const protect = require("../Middleware/authMiddleware");

// Every history route requires a valid JWT.
router.use(protect);

router.get("/", getHistory);
router.get("/:id", getScanById);
router.delete("/:id", deleteScan);

module.exports = router;
