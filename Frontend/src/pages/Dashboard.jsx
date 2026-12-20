import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import Alert from "../components/Alert.jsx";
import ClassificationBadge from "../components/ClassificationBadge.jsx";
import EmptyState from "../components/EmptyState.jsx";
import Icon from "../components/Icon.jsx";
import { InlineLoader } from "../components/Loading.jsx";
import PageHeader from "../components/PageHeader.jsx";
import StatCard from "../components/StatCard.jsx";
import { api } from "../api/client.js";
import { useAuth } from "../context/AuthContext.jsx";
import { timeAgo, truncate } from "../utils/format.js";

const CLASSIFICATIONS = [
  { key: "safe", label: "Safe", field: "safeCount", color: "var(--safe)" },
  { key: "suspicious", label: "Suspicious", field: "suspiciousCount", color: "var(--suspicious)" },
  { key: "phishing", label: "Phishing", field: "phishingCount", color: "var(--phishing)" }
];

function shortDay(dateString) {
  const date = new Date(`${dateString}T00:00:00Z`);
  return date.toLocaleDateString("en-IN", { weekday: "short" });
}

export default function Dashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");

    api
      .getStats()
      .then((response) => {
        if (active) setStats(response.stats);
      })
      .catch((loadError) => {
        if (active) setError(loadError.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [reloadKey]);

  const firstName = user?.name?.split(" ")[0] || "there";
  const total = stats?.totalScans || 0;
  const maxDay = Math.max(1, ...(stats?.trend || []).map((day) => day.total));

  return (
    <>
      <PageHeader
        eyebrow="Security overview"
        title={`Welcome back, ${firstName}`}
        description="Here is what PhishGuard has seen across your inbox so far."
        actions={
          <Link to="/scanner" className="btn btn-primary">
            <Icon name="scan" size={18} /> Scan an email
          </Link>
        }
      />

      {error && (
        <Alert
          variant="error"
          title="Could not load your dashboard"
          onClose={() => setError("")}
        >
          {error}{" "}
          <button type="button" className="link-btn" onClick={() => setReloadKey((key) => key + 1)}>
            Try again
          </button>
        </Alert>
      )}

      {loading && !stats ? (
        <div className="panel center-panel">
          <InlineLoader label="Loading your statistics…" />
        </div>
      ) : (
        stats && (
          <>
            <section className="stats-grid" aria-label="Key statistics">
              <StatCard
                icon="activity"
                label="Total scans"
                value={total}
                hint={total === 0 ? "Your first scan is waiting" : "Emails analyzed"}
                tone="accent"
              />
              <StatCard
                icon="alert"
                label="Phishing detected"
                value={stats.phishingCount}
                hint={`${stats.threatRate}% overall threat rate`}
                tone="phishing"
              />
              <StatCard
                icon="help"
                label="Suspicious"
                value={stats.suspiciousCount}
                hint="Worth a second look"
                tone="suspicious"
              />
              <StatCard
                icon="target"
                label="Average risk"
                value={`${stats.averageRiskScore}/100`}
                hint={stats.lastScanAt ? `Last scan ${timeAgo(stats.lastScanAt)}` : "No scans yet"}
                tone="safe"
              />
            </section>

            <div className="dash-grid">
              <div className="dash-col">
                <section className="panel chart-panel">
                  <div className="panel-head">
                    <div>
                      <h2>Scan activity</h2>
                      <p>Last 7 days</p>
                    </div>
                    <span className="panel-chip">{total} total</span>
                  </div>

                  <div className="trend-chart" role="img" aria-label="Scan activity for the last seven days">
                    {stats.trend.map((day) => (
                      <div className="trend-col" key={day.date} title={`${day.date}: ${day.total} scans`}>
                        <div className="trend-stack">
                          {day.total === 0 && <span className="trend-empty" />}
                          <span
                            className="trend-seg safe"
                            style={{ height: `${(day.safe / maxDay) * 132}px` }}
                          />
                          <span
                            className="trend-seg suspicious"
                            style={{ height: `${(day.suspicious / maxDay) * 132}px` }}
                          />
                          <span
                            className="trend-seg phishing"
                            style={{ height: `${(day.phishing / maxDay) * 132}px` }}
                          />
                        </div>
                        <span className="trend-label">{shortDay(day.date)}</span>
                      </div>
                    ))}
                  </div>

                  <div className="chart-legend">
                    {CLASSIFICATIONS.map((item) => (
                      <span key={item.key} className="legend-item">
                        <span className="legend-dot" style={{ background: item.color }} />
                        {item.label}
                      </span>
                    ))}
                  </div>
                </section>

                <section className="panel">
                  <div className="panel-head">
                    <div>
                      <h2>Recent scans</h2>
                      <p>Your latest analyzed emails</p>
                    </div>
                    <Link to="/history" className="link-inline">
                      View all <Icon name="arrowRight" size={14} />
                    </Link>
                  </div>

                  {stats.recentScans.length === 0 ? (
                    <EmptyState
                      icon="mail"
                      title="No emails scanned yet"
                      message="Run your first scan to see risk scores and explanations here."
                      action={
                        <Link to="/scanner" className="btn btn-primary btn-sm">
                          <Icon name="scan" size={16} /> Scan your first email
                        </Link>
                      }
                    />
                  ) : (
                    <ul className="recent-list">
                      {stats.recentScans.map((scan) => (
                        <li key={scan._id}>
                          <Link to={`/scan/${scan._id}`} className="recent-row">
                            <span className="recent-icon">
                              <Icon name="mail" size={17} />
                            </span>
                            <span className="recent-main">
                              <strong>{truncate(scan.subject, 64)}</strong>
                              <small>{timeAgo(scan.createdAt)}</small>
                            </span>
                            <ClassificationBadge classification={scan.classification} size="sm" />
                            <span className="score-chip">{scan.riskScore}</span>
                            <Icon name="chevronRight" size={15} className="recent-arrow" />
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              </div>

              <aside className="dash-col">
                <section className="panel">
                  <div className="panel-head">
                    <div>
                      <h2>Threat breakdown</h2>
                      <p>All-time classification</p>
                    </div>
                  </div>

                  <div className="dist-bar" aria-hidden="true">
                    {total > 0 &&
                      CLASSIFICATIONS.map((item) => {
                        const count = stats[item.field] || 0;
                        if (!count) return null;
                        return (
                          <span
                            key={item.key}
                            className={`dist-seg ${item.key}`}
                            style={{ width: `${(count / total) * 100}%` }}
                          />
                        );
                      })}
                    {total === 0 && <span className="dist-seg empty" />}
                  </div>

                  <ul className="dist-legend">
                    {CLASSIFICATIONS.map((item) => {
                      const count = stats[item.field] || 0;
                      const percent = total ? Math.round((count / total) * 100) : 0;
                      return (
                        <li key={item.key}>
                          <span className="legend-dot" style={{ background: item.color }} />
                          <span className="dist-label">{item.label}</span>
                          <strong>{count}</strong>
                          <span className="dist-percent">{percent}%</span>
                        </li>
                      );
                    })}
                  </ul>
                </section>

                <section className="panel scoring-panel">
                  <div className="panel-head">
                    <div>
                      <h2>How scoring works</h2>
                      <p>Transparent rules, no black box</p>
                    </div>
                  </div>

                  <ul className="score-rules">
                    <li>
                      <span className="score-range safe">0 – 9</span>
                      <div>
                        <strong>Safe</strong>
                        <p>No meaningful phishing signals.</p>
                      </div>
                    </li>
                    <li>
                      <span className="score-range suspicious">10 – 29</span>
                      <div>
                        <strong>Suspicious</strong>
                        <p>Some warning signs. Verify the sender.</p>
                      </div>
                    </li>
                    <li>
                      <span className="score-range phishing">30 – 100</span>
                      <div>
                        <strong>Phishing</strong>
                        <p>Strong signals. Do not interact.</p>
                      </div>
                    </li>
                  </ul>

                  <Link to="/scanner" className="btn btn-ghost btn-sm btn-block">
                    Try a scan <Icon name="arrowRight" size={15} />
                  </Link>
                </section>
              </aside>
            </div>
          </>
        )
      )}
    </>
  );
}
