import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";

import Icon from "./Icon.jsx";
import Logo from "./Logo.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { initialsOf } from "../utils/format.js";

const NAV_ITEMS = [
  { to: "/dashboard", label: "Dashboard", icon: "dashboard" },
  { to: "/scanner", label: "Scan email", icon: "scan" },
  { to: "/history", label: "History", icon: "history" },
  { to: "/profile", label: "Profile", icon: "user" }
];

const PAGE_TITLES = {
  "/dashboard": "Dashboard",
  "/scanner": "Email scanner",
  "/history": "Scan history",
  "/profile": "Profile"
};

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    document.body.classList.toggle("nav-open", mobileOpen);
    return () => document.body.classList.remove("nav-open");
  }, [mobileOpen]);

  const handleLogout = () => {
    logout();
    navigate("/login", { replace: true });
  };

  const pageTitle = location.pathname.startsWith("/scan/")
    ? "Scan result"
    : PAGE_TITLES[location.pathname] || "PhishGuard";

  return (
    <div className="app-shell">
      <button
        type="button"
        className={`nav-scrim ${mobileOpen ? "visible" : ""}`}
        onClick={() => setMobileOpen(false)}
        aria-label="Close navigation"
        tabIndex={mobileOpen ? 0 : -1}
      />

      <aside className={`sidebar ${mobileOpen ? "open" : ""}`}>
        <div className="sidebar-head">
          <Logo />
          <button
            type="button"
            className="icon-btn sidebar-close"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation"
          >
            <Icon name="close" size={18} />
          </button>
        </div>

        <nav className="sidebar-nav" aria-label="Main navigation">
          <p className="nav-caption">Workspace</p>
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}
            >
              <span className="nav-icon">
                <Icon name={item.icon} size={19} />
              </span>
              <span>{item.label}</span>
              <span className="nav-arrow">
                <Icon name="chevronRight" size={14} />
              </span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-insight">
          <span className="insight-icon">
            <Icon name="lock" size={17} />
          </span>
          <p>
            <strong>Private by design.</strong> Every scan is linked to your account only.
          </p>
        </div>

        <div className="sidebar-foot">
          <NavLink to="/profile" className="user-chip">
            <span className="avatar">{initialsOf(user?.name)}</span>
            <span className="user-chip-text">
              <strong>{user?.name || "PhishGuard user"}</strong>
              <small>{user?.email || ""}</small>
            </span>
          </NavLink>
          <button type="button" className="icon-btn logout-btn" onClick={handleLogout} title="Log out">
            <Icon name="logout" size={18} />
            <span className="sr-only">Log out</span>
          </button>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <button
            type="button"
            className="icon-btn"
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation"
          >
            <Icon name="menu" size={20} />
          </button>
          <span className="topbar-title">{pageTitle}</span>
          <span className="avatar avatar-sm">{initialsOf(user?.name)}</span>
        </header>

        <main className="page" id="main-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
