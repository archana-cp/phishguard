import { Link } from "react-router-dom";

import Icon from "../components/Icon.jsx";
import Logo from "../components/Logo.jsx";
import { useAuth } from "../context/AuthContext.jsx";

export default function NotFound() {
  const { isAuthenticated } = useAuth();
  const target = isAuthenticated ? "/dashboard" : "/login";

  return (
    <div className="notfound-shell">
      <div className="notfound-glow" aria-hidden="true" />
      <Logo to={target} />
      <p className="notfound-code">404</p>
      <h1>This page slipped past the filter.</h1>
      <p className="notfound-text">
        The page you are looking for does not exist, or it may have been moved.
      </p>
      <Link to={target} className="btn btn-primary">
        <Icon name="arrowLeft" size={17} />
        {isAuthenticated ? "Back to dashboard" : "Go to sign in"}
      </Link>
    </div>
  );
}
