const test = require("node:test");
const assert = require("node:assert/strict");

const {
  analyzeEmailContent,
  extractUrls,
  getRootDomain
} = require("../Utils/analyzer");

test("safe email scores below 10", () => {
  const result = analyzeEmailContent({
    subject: "Team meeting notes",
    body: "Hi team, the meeting is at 4 PM in room 12. Agenda is on https://example.com/agenda"
  });

  assert.equal(result.classification, "Safe");
  assert.ok(result.riskScore < 10);
  assert.equal(result.extractedUrls.length, 1);
});

test("a credential-verification phrase makes an email suspicious", () => {
  const result = analyzeEmailContent({
    subject: "Action needed",
    body: "Please verify your account today."
  });

  assert.equal(result.classification, "Suspicious");
  assert.ok(result.riskScore >= 10 && result.riskScore < 30);
  assert.ok(result.detectedWords.includes("verify your account"));
});

test("a classic phishing email scores as Phishing", () => {
  const result = analyzeEmailContent({
    subject: "URGENT: Your account is suspended",
    body:
      "Dear customer, your account has been suspended. Verify your account immediately. " +
      "Click here http://192.168.1.10/login/verify to update your details and bank account."
  });

  assert.equal(result.classification, "Phishing");
  assert.ok(result.riskScore >= 30);
  assert.ok(result.extractedUrls.length >= 1);
  assert.ok(result.findings.length >= 3);
  assert.ok(result.recommendations.length >= 2);
});

test("repeating the same phrase does not multiply the score", () => {
  const once = analyzeEmailContent({
    subject: "Hello",
    body: "Please verify your account."
  });
  const repeated = analyzeEmailContent({
    subject: "Hello",
    body: "Please verify your account. Verify your account. Verify your account."
  });

  assert.ok(repeated.riskScore - once.riskScore <= 4);
});

test("link text that hides a different domain is flagged", () => {
  const result = analyzeEmailContent({
    subject: "Security notice",
    body:
      'Confirm here: <a href="http://evil-example.tk/login">paypal.com</a>'
  });

  const urlFinding = result.findings.find((finding) => finding.code === "risky-url");
  assert.ok(urlFinding);
  assert.match(urlFinding.description, /different domain/i);
  assert.equal(result.classification, "Phishing");
});

test("URL extraction handles www links and ignores trailing punctuation", () => {
  const urls = extractUrls("Visit www.example.com/test, then http://site.test/a?b=1.");

  assert.equal(urls.length, 2);
  assert.equal(urls[0].href, "www.example.com/test");
  assert.equal(urls[1].href, "http://site.test/a?b=1");
});

test("root domain handles multi-part TLDs", () => {
  assert.equal(getRootDomain("login.secure.example.co.uk"), "example.co.uk");
  assert.equal(getRootDomain("a.b.example.com"), "example.com");
});
