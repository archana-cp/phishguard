import { Link } from "react-router-dom";

import Icon from "./Icon.jsx";

export default function Logo({ to = "/dashboard", compact = false }) {
  return (
    <Link to={to} className={`brand ${compact ? "brand-compact" : ""}`} aria-label="PhishGuard home">
      <span className="brand-mark">
        <Icon name="shield" size={22} strokeWidth={2} />
      </span>
      <span className="brand-text">
        <span className="brand-name">
          Phish<span>Guard</span>
        </span>
        {!compact && <span className="brand-tag">Email defense</span>}
      </span>
    </Link>
  );
}
