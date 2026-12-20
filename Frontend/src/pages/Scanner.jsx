import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

import Alert from "../components/Alert.jsx";
import Icon from "../components/Icon.jsx";
import PageHeader from "../components/PageHeader.jsx";
import { Spinner } from "../components/Loading.jsx";
import { useToast } from "../components/Toast.jsx";
import { api } from "../api/client.js";
import { countLinks } from "../utils/format.js";

const SAMPLES = {
  phishing: {
    subject: "URGENT: Your account has been suspended",
    body: `Dear customer,

We detected unusual activity on your bank account. Your account has been suspended and will be closed within 24 hours.

Verify your account immediately by clicking here:
http://192.168.10.24/secure-login/verify

You must update your details and confirm your password to restore access. This is a limited time security notice.

Account Security Team`
  },
  safe: {
    subject: "Team meeting notes — Friday 4 PM",
    body: `Hi everyone,

Quick reminder that our project review is on Friday at 4 PM in Seminar Hall 2. The agenda is available here: https://example.com/agenda

Please add your talking points before Thursday.

Thanks,
Priya`
  }
};

export default function Scanner() {
  const navigate = useNavigate();
  const toast = useToast();

  const [subject, setSubject] = useState("");
  const [emailBody, setEmailBody] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const linkCount = useMemo(
    () => countLinks(`${subject}\n${emailBody}`),
    [subject, emailBody]
  );

  const canSubmit = subject.trim().length > 0 && emailBody.trim().length > 0 && !submitting;

  const loadSample = (type) => {
    const sample = SAMPLES[type];
    setSubject(sample.subject);
    setEmailBody(sample.body);
    setError("");
  };

  const clearForm = () => {
    setSubject("");
    setEmailBody("");
    setError("");
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!canSubmit) return;

    setError("");
    setSubmitting(true);

    try {
      const response = await api.analyze({
        subject: subject.trim(),
        emailBody: emailBody.trim()
      });

      toast.push(`Scan complete: ${response.scan.classification} (${response.scan.riskScore}/100).`, response.scan.classification === "Phishing" ? "error" : "success");
      navigate(`/scan/${response.scan._id}`, {
        state: { scan: response.scan, from: "scanner" }
      });
    } catch (submitError) {
      setError(submitError.message);
      setSubmitting(false);
    }
  };

  return (
    <>
      <PageHeader
        eyebrow="Email scanner"
        title="Analyze a suspicious email"
        description="Paste the subject and body. PhishGuard will score the risk and explain every finding."
      />

      <div className="scanner-grid">
        <section className="panel scanner-panel">
          <div className="panel-head">
            <div>
              <h2>Email content</h2>
              <p>Paste the text exactly as you received it. Links are analyzed but never opened.</p>
            </div>
            <span className={`link-counter ${linkCount > 0 ? "has-links" : ""}`}>
              <Icon name="link" size={14} />
              {linkCount} link{linkCount === 1 ? "" : "s"}
            </span>
          </div>

          {error && (
            <Alert variant="error" title="Analysis failed" onClose={() => setError("")}>
              {error}
            </Alert>
          )}

          <div className="sample-bar">
            <span>Try a sample:</span>
            <button type="button" className="chip-btn" onClick={() => loadSample("phishing")}>
              <Icon name="alert" size={14} /> Phishing email
            </button>
            <button type="button" className="chip-btn" onClick={() => loadSample("safe")}>
              <Icon name="checkCircle" size={14} /> Safe email
            </button>
            <button type="button" className="chip-btn ghost" onClick={clearForm}>
              Clear
            </button>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="field">
              <div className="label-row">
                <label htmlFor="subject">Subject</label>
                <span className="char-count">{subject.length}/300</span>
              </div>
              <div className="input-wrap">
                <Icon name="mail" size={17} />
                <input
                  id="subject"
                  name="subject"
                  type="text"
                  maxLength={300}
                  placeholder="e.g. URGENT: Verify your account now"
                  value={subject}
                  onChange={(event) => setSubject(event.target.value)}
                  required
                />
              </div>
            </div>

            <div className="field">
              <div className="label-row">
                <label htmlFor="emailBody">Email body</label>
                <span className="char-count">{emailBody.length}/20000</span>
              </div>
              <textarea
                id="emailBody"
                name="emailBody"
                className="textarea"
                rows={14}
                maxLength={20000}
                placeholder="Paste the full email body here, including any links…"
                value={emailBody}
                onChange={(event) => setEmailBody(event.target.value)}
                required
              />
            </div>

            <div className="scanner-actions">
              <p className="safe-note">
                <Icon name="lock" size={15} />
                Your email is stored only in your private scan history.
              </p>
              <button type="submit" className="btn btn-primary" disabled={!canSubmit}>
                {submitting ? (
                  <>
                    <Spinner size={17} /> Analyzing…
                  </>
                ) : (
                  <>
                    <Icon name="scan" size={17} /> Analyze email
                  </>
                )}
              </button>
            </div>
          </form>
        </section>

        <aside className="scanner-side">
          <section className="panel">
            <div className="panel-head">
              <div>
                <h2>What we inspect</h2>
                <p>Every rule is visible in the result</p>
              </div>
            </div>

            <ul className="check-list">
              <li>
                <span className="check-icon"><Icon name="alert" size={16} /></span>
                <div>
                  <strong>Suspicious language</strong>
                  <p>Urgency, threats, credential and OTP requests.</p>
                </div>
              </li>
              <li>
                <span className="check-icon"><Icon name="link" size={16} /></span>
                <div>
                  <strong>Link tricks</strong>
                  <p>HTTP, raw IPs, shorteners, punycode and risky TLDs.</p>
                </div>
              </li>
              <li>
                <span className="check-icon"><Icon name="user" size={16} /></span>
                <div>
                  <strong>Brand impersonation</strong>
                  <p>Look-alike domains imitating known companies.</p>
                </div>
              </li>
              <li>
                <span className="check-icon"><Icon name="file" size={16} /></span>
                <div>
                  <strong>Hidden destinations</strong>
                  <p>Link text that displays one domain but points to another.</p>
                </div>
              </li>
            </ul>
          </section>

          <section className="panel safety-panel">
            <span className="safety-icon"><Icon name="shield" size={22} /></span>
            <h2>Links stay inert</h2>
            <p>
              PhishGuard never opens a link automatically. URLs in the result are shown as
              plain text so you can inspect them safely.
            </p>
            <div className="score-mini">
              <span className="score-mini-item safe">0–9 Safe</span>
              <span className="score-mini-item suspicious">10–29 Suspicious</span>
              <span className="score-mini-item phishing">30+ Phishing</span>
            </div>
          </section>
        </aside>
      </div>
    </>
  );
}
