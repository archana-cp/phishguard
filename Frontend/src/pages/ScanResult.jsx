import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";

import Alert from "../components/Alert.jsx";
import ClassificationBadge from "../components/ClassificationBadge.jsx";
import ConfirmDialog from "../components/ConfirmDialog.jsx";
import EmptyState from "../components/EmptyState.jsx";
import Icon from "../components/Icon.jsx";
import { PageLoader } from "../components/Loading.jsx";
import RiskGauge from "../components/RiskGauge.jsx";
import { useToast } from "../components/Toast.jsx";
import { api } from "../api/client.js";
import {
  classificationTone,
  formatDate,
  severityLabel,
  timeAgo
} from "../utils/format.js";

const HEADLINES = {
  Phishing: "This email is very likely phishing",
  Suspicious: "This email looks suspicious",
  Safe: "No strong phishing signals found"
};

export default function ScanResult() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const toast = useToast();

  const [scan, setScan] = useState(location.state?.scan || null);
  const [loading, setLoading] = useState(!location.state?.scan);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [copiedIndex, setCopiedIndex] = useState(-1);

  const fromHistory = searchParams.get("from") === "history";
  const backTarget = fromHistory ? "/history" : "/scanner";
  const backLabel = fromHistory ? "Back to history" : "Scan another email";

  useEffect(() => {
    let active = true;

    if (!scan) setLoading(true);

    api
      .getScan(id)
      .then((response) => {
        if (!active) return;
        setScan(response.scan);
        setError("");
      })
      .catch((loadError) => {
        if (!active) return;
        // If we already have data from navigation state, keep showing it.
        if (!location.state?.scan) setError(loadError.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, reloadKey]);

  const tone = classificationTone(scan?.classification);
  const findings = useMemo(() => scan?.findings || [], [scan]);
  const recommendations = scan?.recommendations || [];
  const matchedPhrases = scan?.detectedWords || [];
  const urls = scan?.extractedUrls || [];

  const copyUrl = async (url, index) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedIndex(index);
      window.setTimeout(() => setCopiedIndex(-1), 1600);
    } catch {
      toast.push("Could not copy the link. You can select it manually.", "error");
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await api.deleteScan(scan._id);
      toast.push("Scan deleted from your history.", "success");
      navigate("/history", { replace: true });
    } catch (deleteError) {
      toast.push(deleteError.message, "error");
      setDeleting(false);
      setDeleteOpen(false);
    }
  };

  if (loading && !scan) {
    return <PageLoader label="Loading scan result…" />;
  }

  if (error && !scan) {
    return (
      <div className="panel error-panel">
        <Alert variant="error" title="Could not load this scan">
          {error}
        </Alert>
        <div className="error-actions">
          <button type="button" className="btn btn-primary" onClick={() => setReloadKey((key) => key + 1)}>
            <Icon name="refresh" size={16} /> Retry
          </button>
          <Link to={backTarget} className="btn btn-ghost">
            <Icon name="arrowLeft" size={16} /> {backLabel}
          </Link>
        </div>
      </div>
    );
  }

  if (!scan) return null;

  return (
    <>
      <div className="result-back">
        <Link to={backTarget} className="link-inline">
          <Icon name="arrowLeft" size={15} /> {backLabel}
        </Link>
        <span className="result-scan-id">Scan #{scan._id.slice(-8)}</span>
      </div>

      <section className={`result-hero tone-${tone}`}>
        <div className="result-gauge">
          <RiskGauge score={scan.riskScore} classification={scan.classification} size={196} />
        </div>

        <div className="result-body">
          <div className="result-topline">
            <ClassificationBadge classification={scan.classification} />
            <span className="result-date">
              <Icon name="clock" size={14} /> {formatDate(scan.createdAt)}
            </span>
          </div>

          <h1>{HEADLINES[scan.classification] || "Analysis complete"}</h1>
          <p className="result-summary">{scan.summary}</p>

          <div className="result-meta">
            <span>
              <strong>{findings.length}</strong> findings
            </span>
            <span>
              <strong>{matchedPhrases.length}</strong> matched phrases
            </span>
            <span>
              <strong>{urls.length}</strong> links
            </span>
            <span>
              <strong>{scan.riskScore}</strong>/100 risk
            </span>
          </div>

          <div className="result-actions">
            <Link to="/scanner" className="btn btn-primary btn-sm">
              <Icon name="scan" size={16} /> Scan another email
            </Link>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setDeleteOpen(true)}>
              <Icon name="trash" size={16} /> Delete scan
            </button>
          </div>
        </div>
      </section>

      <div className="result-grid">
        <div className="result-col">
          <section className="panel">
            <div className="panel-head">
              <div>
                <h2>What you should do</h2>
                <p>Recommended next steps</p>
              </div>
            </div>

            <ul className="recommendation-list">
              {recommendations.map((recommendation, index) => (
                <li key={`${recommendation.slice(0, 24)}-${index}`}>
                  <span className="recommendation-icon">
                    <Icon name={scan.classification === "Safe" ? "checkCircle" : "shield"} size={16} />
                  </span>
                  <span>{recommendation}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="panel">
            <div className="panel-head">
              <div>
                <h2>Detection findings</h2>
                <p>Each rule that contributed to the score, strongest first</p>
              </div>
              <span className="panel-chip">{findings.length} signals</span>
            </div>

            {findings.length === 0 ? (
              <EmptyState
                icon="checkCircle"
                title="No suspicious rules matched"
                message="The email did not trigger any of the current detection rules."
              />
            ) : (
              <ul className="finding-list">
                {findings.map((finding, index) => (
                  <li
                    key={`${finding.code}-${index}`}
                    className={`finding severity-${finding.severity || "low"}`}
                  >
                    <div className="finding-head">
                      <span className={`severity-pill ${finding.severity || "low"}`}>
                        {severityLabel(finding.severity)}
                      </span>
                      <strong>{finding.title}</strong>
                      <span className="finding-weight">+{finding.weight}</span>
                    </div>
                    <p>{finding.description}</p>
                    {finding.evidence?.length > 0 && (
                      <div className="evidence-chips">
                        {finding.evidence.slice(0, 5).map((item, evidenceIndex) => (
                          <span key={`${item}-${evidenceIndex}`} className="evidence-chip" title={item}>
                            {item}
                          </span>
                        ))}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="panel">
            <div className="panel-head">
              <div>
                <h2>Email content</h2>
                <p>Rendered as plain text — embedded HTML never runs</p>
              </div>
            </div>

            <div className="email-preview">
              <div className="email-subject-line">
                <span>Subject</span>
                <strong>{scan.subject}</strong>
              </div>
              <pre className="email-body">{scan.emailBody}</pre>
            </div>
          </section>
        </div>

        <aside className="result-col">
          <section className="panel">
            <div className="panel-head">
              <div>
                <h2>Links found</h2>
                <p>Shown as plain text on purpose</p>
              </div>
              <span className="panel-chip">{urls.length}</span>
            </div>

            {urls.length === 0 ? (
              <EmptyState icon="link" title="No links detected" message="This email contains no HTTP or www links." />
            ) : (
              <>
                <Alert variant="warning" title="Do not click unknown links">
                  A link can look harmless and still point to a phishing page. Copy it only if you
                  need to inspect it in a safe environment.
                </Alert>

                <ul className="url-list">
                  {urls.map((url, index) => (
                    <li key={`${url}-${index}`}>
                      <div className="url-row">
                        <Icon name="link" size={15} />
                        <span className="url-text">{url}</span>
                        <button
                          type="button"
                          className="icon-btn url-copy"
                          onClick={() => copyUrl(url, index)}
                          aria-label="Copy link"
                          title="Copy link"
                        >
                          <Icon name={copiedIndex === index ? "check" : "copy"} size={15} />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>

          <section className="panel">
            <div className="panel-head">
              <div>
                <h2>Matched phrases</h2>
                <p>Text patterns behind the score</p>
              </div>
              <span className="panel-chip">{matchedPhrases.length}</span>
            </div>

            {matchedPhrases.length === 0 ? (
              <p className="muted-text">No suspicious phrases were detected.</p>
            ) : (
              <div className="phrase-cloud">
                {matchedPhrases.map((phrase, index) => (
                  <span key={`${phrase}-${index}`} className="phrase-chip">
                    {phrase}
                  </span>
                ))}
              </div>
            )}
          </section>

          <section className="panel">
            <div className="panel-head">
              <div>
                <h2>Scan details</h2>
                <p>Stored privately for your account</p>
              </div>
            </div>

            <dl className="detail-list">
              <div>
                <dt>Scanned</dt>
                <dd>{formatDate(scan.createdAt)}</dd>
              </div>
              <div>
                <dt>Last updated</dt>
                <dd>{timeAgo(scan.updatedAt || scan.createdAt)}</dd>
              </div>
              <div>
                <dt>Classification</dt>
                <dd>{scan.classification}</dd>
              </div>
              <div>
                <dt>Risk score</dt>
                <dd>{scan.riskScore}/100</dd>
              </div>
              <div>
                <dt>Engine</dt>
                <dd>PhishGuard rules v2</dd>
              </div>
            </dl>
          </section>
        </aside>
      </div>

      <ConfirmDialog
        open={deleteOpen}
        title="Delete this scan?"
        message={`"${scan.subject}" will be permanently removed from your history. This cannot be undone.`}
        confirmLabel="Delete scan"
        busy={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteOpen(false)}
      />
    </>
  );
}
