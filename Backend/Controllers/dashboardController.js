const mongoose = require("mongoose");
const Scan = require("../Models/Scan");

const LIST_FIELDS = "subject riskScore classification summary createdAt";

/**
 * GET /api/dashboard/stats
 *
 * Returns the numbers shown on the dashboard:
 *  - totals per classification
 *  - average risk score
 *  - threat rate (Suspicious + Phishing)
 *  - last 7 days trend (days with no scans are filled with zeroes)
 *  - five most recent scans
 */
const getDashboardStats = async (req, res) => {
  try {
    const userId = new mongoose.Types.ObjectId(String(req.user._id));

    const startOfToday = new Date();
    startOfToday.setUTCHours(0, 0, 0, 0);

    const trendStart = new Date(startOfToday);
    trendStart.setUTCDate(trendStart.getUTCDate() - 6);

    const [summaryRows, trendRows] = await Promise.all([
      Scan.aggregate([
        { $match: { userId } },
        {
          $group: {
            _id: null,
            totalScans: { $sum: 1 },
            safeCount: {
              $sum: { $cond: [{ $eq: ["$classification", "Safe"] }, 1, 0] }
            },
            suspiciousCount: {
              $sum: { $cond: [{ $eq: ["$classification", "Suspicious"] }, 1, 0] }
            },
            phishingCount: {
              $sum: { $cond: [{ $eq: ["$classification", "Phishing"] }, 1, 0] }
            },
            averageRiskScore: { $avg: "$riskScore" },
            lastScanAt: { $max: "$createdAt" }
          }
        }
      ]),
      Scan.aggregate([
        { $match: { userId, createdAt: { $gte: trendStart } } },
        {
          $group: {
            _id: {
              $dateToString: {
                format: "%Y-%m-%d",
                date: "$createdAt",
                timezone: "UTC"
              }
            },
            total: { $sum: 1 },
            safe: {
              $sum: { $cond: [{ $eq: ["$classification", "Safe"] }, 1, 0] }
            },
            suspicious: {
              $sum: { $cond: [{ $eq: ["$classification", "Suspicious"] }, 1, 0] }
            },
            phishing: {
              $sum: { $cond: [{ $eq: ["$classification", "Phishing"] }, 1, 0] }
            }
          }
        }
      ])
    ]);

    const summary = summaryRows[0] || {
      totalScans: 0,
      safeCount: 0,
      suspiciousCount: 0,
      phishingCount: 0,
      averageRiskScore: 0,
      lastScanAt: null
    };

    // Build a complete 7-day series so the chart never has gaps.
    const trendMap = new Map(trendRows.map((row) => [row._id, row]));
    const trend = [];

    for (let offset = 0; offset < 7; offset += 1) {
      const day = new Date(trendStart);
      day.setUTCDate(trendStart.getUTCDate() + offset);
      const key = day.toISOString().slice(0, 10);
      const row = trendMap.get(key);

      trend.push({
        date: key,
        total: row ? row.total : 0,
        safe: row ? row.safe : 0,
        suspicious: row ? row.suspicious : 0,
        phishing: row ? row.phishing : 0
      });
    }

    const recentScans = await Scan.find({ userId })
      .select(LIST_FIELDS)
      .sort({ createdAt: -1 })
      .limit(5)
      .lean();

    const totalScans = summary.totalScans || 0;
    const threatRate =
      totalScans === 0
        ? 0
        : Math.round(
            ((summary.suspiciousCount + summary.phishingCount) / totalScans) * 100
          );

    return res.status(200).json({
      success: true,
      stats: {
        totalScans,
        safeCount: summary.safeCount || 0,
        suspiciousCount: summary.suspiciousCount || 0,
        phishingCount: summary.phishingCount || 0,
        averageRiskScore: Math.round(summary.averageRiskScore || 0),
        threatRate,
        lastScanAt: summary.lastScanAt,
        trend,
        recentScans
      }
    });
  } catch (error) {
    console.error("Dashboard stats error:", error);
    return res.status(500).json({
      success: false,
      message: "Could not load dashboard statistics."
    });
  }
};

module.exports = { getDashboardStats };
