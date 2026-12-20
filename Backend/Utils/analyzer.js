/**
 * PhishGuard rule-based phishing analyzer.
 *
 * This module is intentionally free of Express/MongoDB code so it can be
 * explained, reused and unit-tested on its own. It takes an email subject and
 * body, applies transparent rules, and returns a risk score plus the reasons
 * behind that score.
 *
 * Scoring model:
 *   - Each rule adds a fixed weight when it matches.
 *   - One rule cannot be farmed by repeating the same phrase; repeated
 *     phrases inside a rule only add a small bonus.
 *   - URL risk is capped per link and overall.
 *   - Total score is capped at 100.
 *
 * Classification:
 *   0 - 9    -> Safe
 *   10 - 29  -> Suspicious
 *   30 - 100 -> Phishing
 */

const PHISHING_PHRASE_RULES = [
  {
    code: "credential-request",
    category: "Credential theft",
    title: "Asks you to verify or confirm account details",
    weight: 14,
    severity: "high",
    phrases: [
      "verify your account",
      "confirm your account",
      "confirm your identity",
      "update your details",
      "update your information",
      "re-enter your password",
      "confirm your password",
      "validate your account",
      "reactivate your account",
      "login to continue",
      "sign in to verify",
      "unlock your account",
      "verify your identity",
      "confirm your billing information"
    ]
  },
  {
    code: "account-threat",
    category: "Account threat",
    title: "Threatens that your account is blocked or suspended",
    weight: 14,
    severity: "high",
    phrases: [
      "account blocked",
      "account suspended",
      "account has been suspended",
      "account will be closed",
      "account has been limited",
      "unauthorized login",
      "unusual activity",
      "unusual sign-in",
      "suspended",
      "locked out",
      "access will be terminated",
      "permanently deleted"
    ]
  },
  {
    code: "urgency",
    category: "Pressure tactic",
    title: "Creates urgency or a deadline",
    weight: 9,
    severity: "medium",
    phrases: [
      "urgent",
      "immediately",
      "within 24 hours",
      "within 48 hours",
      "act now",
      "last warning",
      "final notice",
      "expires today",
      "expires soon",
      "limited time",
      "right away",
      "don't delay"
    ]
  },
  {
    code: "financial",
    category: "Financial bait",
    title: "Refers to money, banking or payment",
    weight: 10,
    severity: "high",
    phrases: [
      "bank account",
      "credit card",
      "debit card",
      "wire transfer",
      "gift card",
      "bitcoin",
      "crypto wallet",
      "payment failed",
      "payment declined",
      "refund",
      "invoice attached",
      "billing problem",
      "net banking",
      "upi id"
    ]
  },
  {
    code: "click-bait",
    category: "Link bait",
    title: "Pushes you to click a link or open an attachment",
    weight: 8,
    severity: "medium",
    phrases: [
      "click here",
      "click the link",
      "click below",
      "click on the link",
      "open attachment",
      "open the attachment",
      "download the attachment",
      "download attached",
      "verify now",
      "follow this link"
    ]
  },
  {
    code: "prize-bait",
    category: "Too good to be true",
    title: "Promises a prize, reward or refund",
    weight: 10,
    severity: "high",
    phrases: [
      "you have won",
      "you are a winner",
      "lottery",
      "claim your prize",
      "free gift",
      "cash reward",
      "you have been selected",
      "exclusive offer",
      "guaranteed",
      "risk free"
    ]
  },
  {
    code: "sensitive-data",
    category: "Sensitive data request",
    title: "Asks for sensitive personal information",
    weight: 13,
    severity: "high",
    phrases: [
      "social security",
      "aadhaar",
      "aadhar",
      "pan card",
      "one-time password",
      "one time password",
      "otp",
      "pin number",
      "cvv",
      "mother's maiden name",
      "passport number",
      "date of birth",
      "full name and address"
    ]
  },
  {
    code: "secrecy",
    category: "Social engineering",
    title: "Asks you to keep the message secret or act off-channel",
    weight: 10,
    severity: "high",
    phrases: [
      "do not tell",
      "don't tell anyone",
      "keep this confidential",
      "confidential matter",
      "between us",
      "do not contact",
      "reply privately",
      "send it to this address"
    ]
  }
];

const GENERIC_GREETING = /\b(dear (customer|user|account holder|valued customer|client|member)|dear sir\/madam)\b/i;
const EMBEDDED_ACTIVE_CONTENT = /<(script|iframe|form|object|embed)\b/i;
const CREDENTIAL_PATH = /\b(login|log-in|signin|sign-in|verify|verification|secure|security|account|update|password|banking|wallet|recover)\b/gi;

const URL_SHORTENERS = new Set([
  "bit.ly", "tinyurl.com", "t.co", "goo.gl", "ow.ly", "is.gd", "buff.ly",
  "cutt.ly", "rb.gy", "shorturl.at", "tiny.cc", "lnkd.in", "s.id", "rebrand.ly",
  "t.ly", "bl.ink", "shorte.st", "v.gd", "clck.ru"
]);

const SUSPICIOUS_TLDS = new Set([
  "zip", "mov", "xyz", "top", "club", "work", "click", "link", "live", "buzz",
  "icu", "tk", "ml", "ga", "cf", "gq", "rest", "cam", "monster", "quest",
  "support", "help", "security", "verify", "account", "loan", "win"
]);

const MULTI_PART_TLDS = new Set([
  "co.uk", "org.uk", "ac.uk", "gov.uk", "com.au", "net.au", "org.au",
  "co.in", "net.in", "org.in", "ac.in", "gov.in", "co.nz", "co.za",
  "com.br", "com.sg", "com.my", "co.jp"
]);

// Brand name -> official registrable domains. Used to spot look-alike hosts.
const PROTECTED_BRANDS = [
  { name: "paypal", domains: ["paypal.com", "paypal.me"] },
  { name: "amazon", domains: ["amazon.com", "amazon.in", "amazon.co.uk", "amazonaws.com"] },
  { name: "google", domains: ["google.com", "google.co.in", "gmail.com", "googleusercontent.com"] },
  { name: "microsoft", domains: ["microsoft.com", "office.com", "live.com", "outlook.com", "microsoftonline.com"] },
  { name: "apple", domains: ["apple.com", "icloud.com"] },
  { name: "netflix", domains: ["netflix.com"] },
  { name: "facebook", domains: ["facebook.com", "fb.com"] },
  { name: "instagram", domains: ["instagram.com"] },
  { name: "whatsapp", domains: ["whatsapp.com", "wa.me"] },
  { name: "linkedin", domains: ["linkedin.com", "lnkd.in"] },
  { name: "sbi", domains: ["onlinesbi.sbi", "sbi.co.in", "onlinesbi.com"] },
  { name: "hdfc", domains: ["hdfcbank.com"] },
  { name: "icici", domains: ["icicibank.com"] },
  { name: "axis", domains: ["axisbank.com"] },
  { name: "kotak", domains: ["kotak.com"] },
  { name: "flipkart", domains: ["flipkart.com"] },
  { name: "irctc", domains: ["irctc.co.in", "irctc.com"] },
  { name: "epfo", domains: ["epfindia.gov.in"] }
];

const EXTRA_TEXT_SIGNALS = [
  {
    code: "generic-greeting",
    category: "Impersonal greeting",
    title: "Uses a generic greeting instead of your name",
    weight: 5,
    severity: "low",
    test: (subject, body) => GENERIC_GREETING.test(body)
  },
  {
    code: "active-content",
    category: "Embedded content",
    title: "Contains embedded scripts or forms",
    weight: 12,
    severity: "high",
    test: (subject, body) => EMBEDDED_ACTIVE_CONTENT.test(body)
  },
  {
    code: "shouting-subject",
    category: "Formatting",
    title: "Subject is written mostly in capital letters",
    weight: 5,
    severity: "low",
    test: (subject) => {
      const letters = subject.replace(/[^a-z]/gi, "");
      if (letters.length < 12) return false;
      const upper = subject.replace(/[^A-Z]/g, "").length;
      return upper / letters.length >= 0.7;
    }
  },
  {
    code: "excessive-punctuation",
    category: "Formatting",
    title: "Uses excessive exclamation marks",
    weight: 3,
    severity: "low",
    test: (subject, body) => (body.match(/!/g) || []).length >= 3
  }
];

/** Escape a string so it can be used safely inside a RegExp. */
function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Whole-word / whole-phrase match. Prevents "urgent" matching inside an
 * unrelated longer word while still allowing punctuation around the phrase.
 */
function containsPhrase(text, phrase) {
  const pattern = new RegExp(
    `(^|[^a-z0-9])${escapeRegExp(phrase)}([^a-z0-9]|$)`,
    "i"
  );
  return pattern.test(text);
}

/** Return the registrable domain, e.g. login.verify.paypal.com -> paypal.com */
function getRootDomain(hostname) {
  const labels = hostname.toLowerCase().split(".").filter(Boolean);
  if (labels.length <= 2) return labels.join(".");
  const lastTwo = labels.slice(-2).join(".");
  const lastThree = labels.slice(-3).join(".");
  if (MULTI_PART_TLDS.has(lastTwo)) return lastThree;
  if (MULTI_PART_TLDS.has(lastThree)) return lastThree;
  return lastTwo;
}

function isIpAddress(hostname) {
  return /^\d{1,3}(\.\d{1,3}){3}$/.test(hostname);
}

function severityFor(weight) {
  if (weight >= 15) return "critical";
  if (weight >= 10) return "high";
  if (weight >= 6) return "medium";
  return "low";
}

/**
 * Pull every link out of raw email text. Supports explicit http(s) links,
 * www-prefixed links, and the href values of HTML anchor tags.
 */
function extractUrls(text) {
  const found = new Map();

  const directRegex = /\b(?:https?:\/\/|www\.)[^\s<>"'`]+/gi;
  const directMatches = text.match(directRegex) || [];

  for (const rawMatch of directMatches) {
    const cleaned = rawMatch.replace(/[),.;:!?\]}'"]+$/g, "");
    if (!cleaned) continue;

    // The visible text may contain an @ or trailing slash; normalise the key
    // so the same link is not counted twice.
    const key = cleaned.toLowerCase().replace(/\/+$/, "");
    if (!found.has(key)) {
      found.set(key, {
        display: cleaned,
        href: cleaned,
        linkText: null
      });
    }
  }

  const anchorRegex = /<a\b[^>]*href\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let anchor;
  while ((anchor = anchorRegex.exec(text)) !== null) {
    const href = anchor[1].trim();
    const linkText = anchor[2].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    if (!/^https?:\/\//i.test(href)) continue;

    const key = href.toLowerCase().replace(/\/+$/, "");
    if (!found.has(key)) {
      found.set(key, {
        display: href,
        href,
        linkText: linkText || null
      });
    } else if (linkText && !found.get(key).linkText) {
      // The same URL may already have been found as plain text. Attach the
      // anchor text so the mismatch check can run.
      found.get(key).linkText = linkText;
    }
  }

  return Array.from(found.values());
}

/** Analyze one link and return its risk reasons. */
function analyzeSingleUrl(urlEntry) {
  const rawHref = urlEntry.href;
  const hasExplicitProtocol = /^https?:\/\//i.test(rawHref);
  const candidate = hasExplicitProtocol ? rawHref : `http://${rawHref}`;

  let parsed;
  try {
    parsed = new URL(candidate);
  } catch {
    return {
      url: urlEntry.display,
      reasons: ["Link is malformed and could not be parsed."],
      score: 6
    };
  }

  const hostname = parsed.hostname.toLowerCase();
  const rootDomain = getRootDomain(hostname);
  const reasons = [];
  let score = 0;

  if (hasExplicitProtocol && parsed.protocol === "http:") {
    score += 10;
    reasons.push("Uses unencrypted HTTP instead of HTTPS.");
  }

  if (isIpAddress(hostname)) {
    score += 14;
    reasons.push("Uses a raw IP address instead of a domain name.");
  }

  if (URL_SHORTENERS.has(rootDomain)) {
    score += 12;
    reasons.push("Uses a link shortener that hides the real destination.");
  }

  const tld = hostname.split(".").pop();
  if (SUSPICIOUS_TLDS.has(tld)) {
    score += 10;
    reasons.push(`Uses the high-risk ".${tld}" domain extension.`);
  }

  if (rawHref.includes("@")) {
    score += 18;
    reasons.push("Contains an '@' character that can disguise the real destination.");
  }

  if (hostname.includes("xn--")) {
    score += 14;
    reasons.push("Uses punycode, which can imitate a trusted brand with look-alike characters.");
  }

  const labels = hostname.split(".").filter(Boolean);
  if (labels.length >= 4 && !isIpAddress(hostname)) {
    score += 8;
    reasons.push("Uses an unusually deep subdomain chain.");
  }

  if (rawHref.replace(/^https?:\/\//i, "").length > 90) {
    score += 5;
    reasons.push("Link is unusually long.");
  }

  if (!isIpAddress(hostname) && hostname.includes("-")) {
    score += 5;
    reasons.push("Domain contains hyphens, a common look-alike trick.");
  }

  if (parsed.port && parsed.port !== "80" && parsed.port !== "443") {
    score += 6;
    reasons.push(`Uses a non-standard network port (${parsed.port}).`);
  }

  const encodedCount = (rawHref.match(/%[0-9a-f]{2}/gi) || []).length;
  if (encodedCount >= 3) {
    score += 5;
    reasons.push("Contains heavily encoded characters.");
  }

  // Brand impersonation: brand appears in the host, but this is not the
  // brand's official domain.
  for (const brand of PROTECTED_BRANDS) {
    if (!hostname.includes(brand.name)) continue;
    const isOfficial = brand.domains.some(
      (domain) => rootDomain === domain || rootDomain.endsWith(`.${domain}`)
    );
    if (!isOfficial) {
      score += 16;
      reasons.push(`Imitates the "${brand.name}" brand on a different domain.`);
      break;
    }
  }

  // Credential-related words in the path are common on phishing pages.
  const pathMatches = (parsed.pathname.match(CREDENTIAL_PATH) || []);
  if (pathMatches.length >= 2) {
    score += 8;
    reasons.push("URL path contains several credential-related words.");
  } else if (pathMatches.length === 1) {
    score += 5;
    reasons.push("URL path contains a credential-related word.");
  }

  // Anchor text mismatch: the visible text looks like one site, but the link
  // actually points somewhere else.
  if (urlEntry.linkText) {
    const textLooksLikeUrl = /^(https?:\/\/)?([a-z0-9-]+\.)+[a-z]{2,}(\/\S*)?$/i.test(urlEntry.linkText);
    if (textLooksLikeUrl) {
      const displayHost = urlEntry.linkText
        .replace(/^https?:\/\//i, "")
        .split("/")[0]
        .toLowerCase();
      const displayRoot = getRootDomain(displayHost);
      if (displayRoot && displayRoot !== rootDomain) {
        score += 20;
        reasons.push(
          `Displayed link text "${urlEntry.linkText}" points to a different domain (${rootDomain}).`
        );
      }
    }
  }

  const cappedScore = Math.min(score, 30);

  return {
    url: urlEntry.display,
    href: rawHref,
    hostname,
    reasons,
    score: cappedScore
  };
}

/** Main entry point used by the controller. */
function analyzeEmailContent({ subject, body }) {
  const safeSubject = String(subject || "");
  const safeBody = String(body || "");
  const fullText = `${safeSubject}\n${safeBody}`;
  const lowerText = fullText.toLowerCase();

  const findings = [];
  const detectedWords = [];
  const seenWords = new Set();

  // ---------- Text phrase rules ----------
  for (const rule of PHISHING_PHRASE_RULES) {
    const matches = rule.phrases.filter((phrase) => containsPhrase(lowerText, phrase));
    if (matches.length === 0) continue;

    for (const match of matches) {
      if (!seenWords.has(match)) {
        seenWords.add(match);
        detectedWords.push(match);
      }
    }

    const repetitionBonus = Math.min(matches.length - 1, 2) * 2;
    const weight = rule.weight + repetitionBonus;

    findings.push({
      code: rule.code,
      category: rule.category,
      title: rule.title,
      description: `${rule.title}. Matched phrase${matches.length > 1 ? "s" : ""}: ${matches
        .map((m) => `"${m}"`)
        .join(", ")}.`,
      weight,
      severity: severityFor(weight),
      evidence: matches
    });
  }

  // ---------- Extra text signals ----------
  for (const signal of EXTRA_TEXT_SIGNALS) {
    if (!signal.test(safeSubject, safeBody)) continue;

    let evidence = [];
    if (signal.code === "generic-greeting") {
      const match = safeBody.match(GENERIC_GREETING);
      if (match) evidence = [match[0].toLowerCase()];
    }

    findings.push({
      code: signal.code,
      category: signal.category,
      title: signal.title,
      description: `${signal.title}.`,
      weight: signal.weight,
      severity: severityFor(signal.weight),
      evidence
    });
  }

  // ---------- Links ----------
  const extractedUrls = extractUrls(fullText);
  const urlAnalyses = extractedUrls.map(analyzeSingleUrl);

  let urlScore = 0;
  for (const analysis of urlAnalyses) {
    if (analysis.reasons.length === 0) continue;

    // Each risky URL contributes at most 30 points, and all links together
    // contribute at most 55, so one noisy link cannot decide the result alone.
    const weight = analysis.score;
    urlScore += weight;

    findings.push({
      code: "risky-url",
      category: "Suspicious link",
      title: `Risky link found (${analysis.reasons.length} signal${analysis.reasons.length > 1 ? "s" : ""})`,
      description: `The link "${analysis.url}" shows ${analysis.reasons.length} warning sign${
        analysis.reasons.length > 1 ? "s" : ""
      }: ${analysis.reasons.join(" ")}`,
      weight,
      severity: severityFor(weight),
      evidence: [analysis.url, ...analysis.reasons]
    });
  }

  // Too many links is a mild signal on its own.
  if (extractedUrls.length >= 5) {
    findings.push({
      code: "link-heavy",
      category: "Link-heavy email",
      title: "Contains an unusually large number of links",
      description: `The email contains ${extractedUrls.length} links.`,
      weight: 5,
      severity: "low",
      evidence: []
    });
  }

  const cappedUrlScore = Math.min(urlScore, 55);
  const textAndExtraScore = findings
    .filter((finding) => finding.code !== "risky-url")
    .reduce((sum, finding) => sum + finding.weight, 0);

  const riskScore = Math.min(100, textAndExtraScore + cappedUrlScore);

  let classification = "Safe";
  if (riskScore >= 30) classification = "Phishing";
  else if (riskScore >= 10) classification = "Suspicious";

  // Sort strongest finding first so the UI can explain the score clearly.
  findings.sort((a, b) => b.weight - a.weight);

  let summary;
  if (classification === "Phishing") {
    summary = `This email is highly likely to be phishing. It scored ${riskScore}/100 with ${findings.length} warning signal${findings.length === 1 ? "" : "s"}. Do not reply, click links, or open attachments.`;
  } else if (classification === "Suspicious") {
    summary = `This email looks suspicious and scored ${riskScore}/100. Verify the sender through an official channel before acting on it.`;
  } else {
    summary = `No strong phishing indicators were found. The email scored ${riskScore}/100. Stay cautious with unexpected requests.`;
  }

  const recommendations = buildRecommendations(classification, lowerText);

  return {
    riskScore,
    classification,
    detectedWords,
    extractedUrls: extractedUrls.map((entry) => entry.display),
    urlAnalyses,
    findings,
    explanations: findings.map((finding) => finding.description),
    recommendations,
    summary
  };
}

function buildRecommendations(classification, lowerText) {
  const recommendations = [];

  if (classification === "Phishing") {
    recommendations.push(
      "Do not click any link, download attachments, or reply to this email."
    );
    recommendations.push(
      "Report the email to your organisation's IT/security team and then delete it."
    );
    recommendations.push(
      "If you already entered credentials, change that password immediately and enable two-factor authentication."
    );
  } else if (classification === "Suspicious") {
    recommendations.push(
      "Do not use the links in this email. Open the company's website manually if you need to check your account."
    );
    recommendations.push(
      "Confirm the request with the sender using a phone number or address you already trust."
    );
  } else {
    recommendations.push(
      "No action is required, but never share passwords or OTPs over email."
    );
  }

  if (lowerText.includes("otp") || lowerText.includes("one-time password")) {
    recommendations.push(
      "Never share an OTP with anyone, even someone claiming to be from your bank."
    );
  }

  recommendations.push(
    "Treat unexpected attachments and shortened links as unsafe until verified."
  );

  return recommendations;
}

module.exports = {
  analyzeEmailContent,
  extractUrls,
  analyzeSingleUrl,
  getRootDomain,
  containsPhrase
};
