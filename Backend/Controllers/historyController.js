const mongoose = require("mongoose");
const Scan = require("../Models/Scan");

const LIST_FIELDS = "subject riskScore classification summary detectedWords extractedUrls createdAt updatedAt";

const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// GET /api/history?page=1&limit=10&classification=Phishing&q=invoice
const getHistory = async (req, res) => {
  try {
    const parsedPage = Number.parseInt(req.query.page, 10);
    const parsedLimit = Number.parseInt(req.query.limit, 10);

    const page = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;
    const limit = Number.isFinite(parsedLimit)
      ? Math.min(Math.max(parsedLimit, 1), 50)
      : 10;

    const filter = { userId: req.user._id };

    const classification = String(req.query.classification || "").trim();
    if (classification) {
      const normalised = classification.charAt(0).toUpperCase() + classification.slice(1).toLowerCase();
      if (!["Safe", "Suspicious", "Phishing"].includes(normalised)) {
        return res.status(400).json({
          success: false,
          message: "Classification filter must be Safe, Suspicious or Phishing."
        });
      }
      filter.classification = normalised;
    }

    const search = String(req.query.q || "").trim();
    if (search) {
      if (search.length > 100) {
        return res.status(400).json({
          success: false,
          message: "Search term must be 100 characters or fewer."
        });
      }
      const regex = new RegExp(escapeRegExp(search), "i");
      filter.$or = [{ subject: regex }, { emailBody: regex }];
    }

    const total = await Scan.countDocuments(filter);
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const safePage = Math.min(page, totalPages);

    const scans = await Scan.find(filter)
      .select(LIST_FIELDS)
      .sort({ createdAt: -1 })
      .skip((safePage - 1) * limit)
      .limit(limit)
      .lean();

    return res.status(200).json({
      success: true,
      scans,
      pagination: {
        page: safePage,
        limit,
        total,
        totalPages
      }
    });
  } catch (error) {
    console.error("History error:", error);
    return res.status(500).json({
      success: false,
      message: "Could not load scan history."
    });
  }
};

// GET /api/history/:id
const getScanById = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid scan id."
      });
    }

    // The userId condition is what makes records private: even if a user
    // guesses another user's scan id, the query returns nothing.
    const scan = await Scan.findOne({
      _id: req.params.id,
      userId: req.user._id
    }).lean();

    if (!scan) {
      return res.status(404).json({
        success: false,
        message: "Scan not found."
      });
    }

    return res.status(200).json({ success: true, scan });
  } catch (error) {
    console.error("Scan detail error:", error);
    return res.status(500).json({
      success: false,
      message: "Could not load this scan."
    });
  }
};

// DELETE /api/history/:id
const deleteScan = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid scan id."
      });
    }

    const deleted = await Scan.findOneAndDelete({
      _id: req.params.id,
      userId: req.user._id
    });

    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: "Scan not found."
      });
    }

    return res.status(200).json({
      success: true,
      message: "Scan deleted successfully.",
      id: deleted._id
    });
  } catch (error) {
    console.error("Delete scan error:", error);
    return res.status(500).json({
      success: false,
      message: "Could not delete this scan."
    });
  }
};

module.exports = {
  getHistory,
  getScanById,
  deleteScan
};
