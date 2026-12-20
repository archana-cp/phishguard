import { useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";

import Alert from "../components/Alert.jsx";
import ClassificationBadge from "../components/ClassificationBadge.jsx";
import ConfirmDialog from "../components/ConfirmDialog.jsx";
import EmptyState from "../components/EmptyState.jsx";
import Icon from "../components/Icon.jsx";
import { InlineLoader } from "../components/Loading.jsx";
import PageHeader from "../components/PageHeader.jsx";
import { useToast } from "../components/Toast.jsx";
import { api } from "../api/client.js";
import { formatDate, truncate } from "../utils/format.js";

const FILTERS = ["All", "Safe", "Suspicious", "Phishing"];

export default function History() {
  const location = useLocation();
  const toast = useToast();

  const [classification, setClassification] = useState("All");
  const [searchInput, setSearchInput] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const flashMessage = location.state?.flash;

  // Debounce the search box so we do not call the API on every keystroke.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setQuery(searchInput.trim());
      setPage(1);
    }, 350);

    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");

    api
      .getHistory({
        page,
        limit: 8,
        classification: classification === "All" ? "" : classification,
        q: query
      })
      .then((response) => {
        if (active) setData(response);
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
  }, [page, classification, query, reloadKey]);

  const scans = data?.scans || [];
  const pagination = data?.pagination;

  const activeFilters = useMemo(
    () => FILTERS.map((filter) => ({ filter, active: filter === classification })),
    [classification]
  );

  const handleFilterChange = (filter) => {
    setClassification(filter);
    setPage(1);
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);

    try {
      await api.deleteScan(deleteTarget._id);
      toast.push("Scan deleted from your history.", "success");
      setDeleteTarget(null);

      if (scans.length === 1 && page > 1) {
        setPage((current) => current - 1);
      } else {
        setReloadKey((key) => key + 1);
      }
    } catch (deleteError) {
      toast.push(deleteError.message, "error");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <PageHeader
        eyebrow="Scan history"
        title="Your analyzed emails"
        description="Search, filter and revisit every email you have checked with PhishGuard."
        actions={
          <Link to="/scanner" className="btn btn-primary">
            <Icon name="scan" size={18} /> New scan
          </Link>
        }
      />

      {flashMessage && <Alert variant="success">{flashMessage}</Alert>}

      {error && (
        <Alert variant="error" title="Could not load your history">
          {error}{" "}
          <button type="button" className="link-btn" onClick={() => setReloadKey((key) => key + 1)}>
            Try again
          </button>
        </Alert>
      )}

      <section className="panel history-panel">
        <div className="history-toolbar">
          <div className="filter-pills" role="group" aria-label="Filter by classification">
            {activeFilters.map((item) => (
              <button
                key={item.filter}
                type="button"
                className={`filter-pill ${item.active ? "active" : ""}`}
                onClick={() => handleFilterChange(item.filter)}
              >
                {item.filter}
              </button>
            ))}
          </div>

          <div className="input-wrap history-search">
            <Icon name="search" size={16} />
            <input
              type="search"
              placeholder="Search subject or body…"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              aria-label="Search scans"
            />
            {searchInput && (
              <button
                type="button"
                className="toggle-visibility"
                onClick={() => setSearchInput("")}
                aria-label="Clear search"
              >
                <Icon name="close" size={15} />
              </button>
            )}
          </div>
        </div>

        <div className={`history-results ${loading ? "is-loading" : ""}`}>
          {loading && !data ? (
            <div className="center-panel">
              <InlineLoader label="Loading scan history…" />
            </div>
          ) : scans.length === 0 ? (
            <EmptyState
              icon="history"
              title={query || classification !== "All" ? "No matching scans" : "Your history is empty"}
              message={
                query || classification !== "All"
                  ? "Try a different search term or filter."
                  : "Scan an email and it will appear here automatically."
              }
              action={
                <Link to="/scanner" className="btn btn-primary btn-sm">
                  <Icon name="scan" size={16} /> Scan an email
                </Link>
              }
            />
          ) : (
            <ul className="history-list">
              {scans.map((scan) => (
                <li key={scan._id}>
                  <article className="history-row">
                    <span className={`history-icon tone-${scan.classification.toLowerCase()}`}>
                      <Icon name="mail" size={18} />
                    </span>

                    <div className="history-main">
                      <Link to={`/scan/${scan._id}?from=history`} className="history-subject">
                        {truncate(scan.subject, 90)}
                      </Link>
                      <p className="history-summary">
                        {truncate(scan.summary || "Open this scan to see the full explanation.", 120)}
                      </p>
                      <div className="history-meta">
                        <span>
                          <Icon name="clock" size={13} /> {formatDate(scan.createdAt)}
                        </span>
                        <span>
                          <Icon name="link" size={13} /> {(scan.extractedUrls || []).length} links
                        </span>
                        <span>
                          <Icon name="alert" size={13} /> {(scan.detectedWords || []).length} phrases
                        </span>
                      </div>
                    </div>

                    <div className="history-side">
                      <ClassificationBadge classification={scan.classification} size="sm" />
                      <span className="score-chip">{scan.riskScore}/100</span>
                      <div className="history-actions">
                        <Link
                          to={`/scan/${scan._id}?from=history`}
                          className="icon-btn"
                          title="View details"
                          aria-label={`View scan: ${scan.subject}`}
                        >
                          <Icon name="eye" size={16} />
                        </Link>
                        <button
                          type="button"
                          className="icon-btn danger"
                          onClick={() => setDeleteTarget(scan)}
                          title="Delete scan"
                          aria-label={`Delete scan: ${scan.subject}`}
                        >
                          <Icon name="trash" size={16} />
                        </button>
                      </div>
                    </div>
                  </article>
                </li>
              ))}
            </ul>
          )}
        </div>

        {pagination && pagination.total > 0 && (
          <div className="pagination">
            <span className="pagination-info">
              Showing {(pagination.page - 1) * pagination.limit + 1}–
              {Math.min(pagination.page * pagination.limit, pagination.total)} of {pagination.total}
            </span>
            <div className="pagination-controls">
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setPage((current) => Math.max(1, current - 1))}
                disabled={pagination.page <= 1 || loading}
              >
                <Icon name="arrowLeft" size={15} /> Prev
              </button>
              <span className="page-number">
                Page {pagination.page} of {pagination.totalPages}
              </span>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setPage((current) => Math.min(pagination.totalPages, current + 1))}
                disabled={pagination.page >= pagination.totalPages || loading}
              >
                Next <Icon name="arrowRight" size={15} />
              </button>
            </div>
          </div>
        )}
      </section>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete this scan?"
        message={
          deleteTarget
            ? `"${deleteTarget.subject}" will be permanently removed from your history.`
            : ""
        }
        confirmLabel="Delete scan"
        busy={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </>
  );
}
