import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import ConfirmDialog from "../components/ConfirmDialog.jsx";
import Icon from "../components/Icon.jsx";
import PageHeader from "../components/PageHeader.jsx";
import { useToast } from "../components/Toast.jsx";
import { api } from "../api/client.js";
import { useAuth } from "../context/AuthContext.jsx";
import { formatShortDate, initialsOf } from "../utils/format.js";

export default function Profile() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();

  const [stats, setStats] = useState(null);
  const [logoutOpen, setLogoutOpen] = useState(false);

  useEffect(() => {
    let active = true;

    api
      .getStats()
      .then((response) => {
        if (active) setStats(response.stats);
      })
      .catch(() => {
        // Profile still works if statistics cannot be loaded.
      });

    return () => {
      active = false;
    };
  }, []);

  const handleLogout = () => {
    logout();
    toast.push("You have been logged out.", "info");
    navigate("/login", { replace: true });
  };

  return (
    <>
      <PageHeader
        eyebrow="Account"
        title="Your profile"
        description="Manage your PhishGuard session and review account details."
        actions={
          <Link to="/scanner" className="btn btn-primary">
            <Icon name="scan" size={18} /> Scan an email
          </Link>
        }
      />

      <div className="profile-grid">
        <section className="panel profile-card">
          <div className="profile-banner" />
          <div className="profile-body">
            <span className="avatar avatar-lg">{initialsOf(user?.name)}</span>
            <div className="profile-identity">
              <h2>{user?.name || "PhishGuard user"}</h2>
              <p>{user?.email}</p>
              <span className="profile-tag">
                <Icon name="shield" size={13} /> Protected account
              </span>
            </div>
          </div>

          <dl className="detail-list profile-details">
            <div>
              <dt>Member since</dt>
              <dd>{formatShortDate(user?.createdAt) || "—"}</dd>
            </div>
            <div>
              <dt>Account ID</dt>
              <dd className="mono">{user?.id?.slice(-10) || "—"}</dd>
            </div>
            <div>
              <dt>Session</dt>
              <dd>JWT · expires in 1 day</dd>
            </div>
          </dl>

          <button
            type="button"
            className="btn btn-ghost btn-block logout-outline"
            onClick={() => setLogoutOpen(true)}
          >
            <Icon name="logout" size={17} /> Log out of PhishGuard
          </button>
        </section>

        <div className="profile-side">
          <section className="stats-grid profile-stats">
            <article className="stat-card tone-accent">
              <div className="stat-icon"><Icon name="activity" size={20} /></div>
              <div className="stat-body">
                <p className="stat-label">Total scans</p>
                <p className="stat-value">{stats?.totalScans ?? "—"}</p>
              </div>
            </article>
            <article className="stat-card tone-phishing">
              <div className="stat-icon"><Icon name="alert" size={20} /></div>
              <div className="stat-body">
                <p className="stat-label">Phishing found</p>
                <p className="stat-value">{stats?.phishingCount ?? "—"}</p>
              </div>
            </article>
            <article className="stat-card tone-suspicious">
              <div className="stat-icon"><Icon name="target" size={20} /></div>
              <div className="stat-body">
                <p className="stat-label">Average risk</p>
                <p className="stat-value">{stats ? `${stats.averageRiskScore}/100` : "—"}</p>
              </div>
            </article>
          </section>

          <section className="panel">
            <div className="panel-head">
              <div>
                <h2>Security details</h2>
                <p>How your account is protected</p>
              </div>
            </div>

            <ul className="security-list">
              <li>
                <span className="security-icon"><Icon name="lock" size={17} /></span>
                <div>
                  <strong>Password hashing</strong>
                  <p>Passwords are hashed with bcrypt (10 salt rounds) and never stored as plain text.</p>
                </div>
              </li>
              <li>
                <span className="security-icon"><Icon name="key" size={17} /></span>
                <div>
                  <strong>Signed sessions</strong>
                  <p>Your login uses a JWT that expires after one day. Logging out removes it from this browser.</p>
                </div>
              </li>
              <li>
                <span className="security-icon"><Icon name="shield" size={17} /></span>
                <div>
                  <strong>Private scans</strong>
                  <p>Every history query is filtered by your user ID, so other users cannot see your records.</p>
                </div>
              </li>
            </ul>
          </section>
        </div>
      </div>

      <ConfirmDialog
        open={logoutOpen}
        title="Log out?"
        message="You will need to sign in again to scan emails or view your history."
        confirmLabel="Log out"
        tone="primary"
        onConfirm={handleLogout}
        onCancel={() => setLogoutOpen(false)}
      />
    </>
  );
}
