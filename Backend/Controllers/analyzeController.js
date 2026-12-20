const Scan = require("../Models/Scan");
const { analyzeEmailContent } = require("../Utils/analyzer");

const MAX_SUBJECT_LENGTH = 300;
const MAX_BODY_LENGTH = 20000;

const analyzeEmail = async (req, res) => {
  try {
    const { subject, emailBody } = req.body || {};

    // Strong validation keeps the database clean and prevents huge payloads.
    if (typeof subject !== "string" || typeof emailBody !== "string") {
      return res.status(400).json({
        success: false,
        message: "Email subject and body must be text."
      });
    }

    const cleanSubject = subject.trim();
    const cleanBody = emailBody.trim();

    if (!cleanSubject || !cleanBody) {
      return res.status(400).json({
        success: false,
        message: "Email subject and body are required."
      });
    }

    if (cleanSubject.length > MAX_SUBJECT_LENGTH) {
      return res.status(400).json({
        success: false,
        message: `Subject must be ${MAX_SUBJECT_LENGTH} characters or fewer.`
      });
    }

    if (cleanBody.length > MAX_BODY_LENGTH) {
      return res.status(400).json({
        success: false,
        message: `Email body must be ${MAX_BODY_LENGTH} characters or fewer.`
      });
    }

    const analysis = analyzeEmailContent({
      subject: cleanSubject,
      body: cleanBody
    });

    const savedScan = await Scan.create({
      userId: req.user._id,
      subject: cleanSubject,
      emailBody: cleanBody,
      riskScore: analysis.riskScore,
      classification: analysis.classification,
      detectedWords: analysis.detectedWords,
      extractedUrls: analysis.extractedUrls,
      explanations: analysis.explanations,
      findings: analysis.findings,
      recommendations: analysis.recommendations,
      summary: analysis.summary
    });

    return res.status(201).json({
      success: true,
      message: "Email analyzed and scan saved successfully.",
      scan: savedScan
    });
  } catch (error) {
    console.error("Analyze error:", error);
    return res.status(500).json({
      success: false,
      message: "Email analysis failed. Please try again."
    });
  }
};

module.exports = { analyzeEmail };
