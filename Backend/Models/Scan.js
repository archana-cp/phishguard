const mongoose = require("mongoose");

// One finding represents one rule that fired during analysis. Keeping findings
// structured (instead of only a flat list of strings) lets the React app show
// a clear, weighted explanation of the risk score.
const findingSchema = new mongoose.Schema(
  {
    code: { type: String, required: true },
    category: { type: String, default: "General" },
    title: { type: String, required: true },
    description: { type: String, required: true },
    weight: { type: Number, required: true },
    severity: {
      type: String,
      enum: ["low", "medium", "high", "critical"],
      default: "low"
    },
    evidence: { type: [String], default: [] }
  },
  { _id: false }
);

const scanSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },

    subject: {
      type: String,
      required: true,
      trim: true
    },

    emailBody: {
      type: String,
      required: true
    },

    riskScore: {
      type: Number,
      required: true,
      min: 0,
      max: 100
    },

    classification: {
      type: String,
      enum: ["Safe", "Suspicious", "Phishing"],
      required: true,
      index: true
    },

    // Legacy-friendly fields (still written and still used by the UI).
    detectedWords: {
      type: [String],
      default: []
    },

    extractedUrls: {
      type: [String],
      default: []
    },

    explanations: {
      type: [String],
      default: []
    },

    // Structured analysis results.
    findings: {
      type: [findingSchema],
      default: []
    },

    recommendations: {
      type: [String],
      default: []
    },

    summary: {
      type: String,
      default: ""
    }
  },
  {
    timestamps: true
  }
);

// Speeds up the most common query: a user's scans, newest first.
scanSchema.index({ userId: 1, createdAt: -1 });

const Scan = mongoose.model("Scan", scanSchema);

module.exports = Scan;
