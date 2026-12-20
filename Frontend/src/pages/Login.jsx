import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";

import Alert from "../components/Alert.jsx";
import Icon from "../components/Icon.jsx";
import Logo from "../components/Logo.jsx";
import { Spinner } from "../components/Loading.jsx";
import { useToast } from "../components/Toast.jsx";
import { useAuth } from "../context/AuthContext.jsx";

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();

  const [form, setForm] = useState({ email: "", password: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const update = (field) => (event) => {
    setForm((current) => ({ ...current, [field]: event.target.value }));
    if (error) setError("");
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting) return;

    setError("");
    setSubmitting(true);

    try {
      const user = await login(form.email.trim(), form.password);
      toast.push(`Welcome back, ${user.name.split(" ")[0]}!`, "success");

      const destination = location.state?.from?.pathname || "/dashboard";
      navigate(destination, { replace: true });
    } catch (loginError) {
      setError(loginError.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-shell">
      <aside className="auth-brand">
        <Logo to="/login" />
        <div className="auth-brand-body">
          <p className="eyebrow">Phishing email detection</p>
          <h1>
            Stop phishing before it reaches your <span>inbox.</span>
          </h1>
          <p className="auth-lead">
            Paste any suspicious email. PhishGuard inspects the language and every
            link, then explains exactly why it is safe or risky.
          </p>
          <ul className="auth-features">
            <li>
              <span className="feature-icon">
                <Icon name="target" size={18} />
              </span>
              <div>
                <strong>Rule-based detection</strong>
                <p>Weighted phrases, link tricks and impersonation checks.</p>
              </div>
            </li>
            <li>
              <span className="feature-icon">
                <Icon name="file" size={18} />
              </span>
              <div>
                <strong>Explainable results</strong>
                <p>See the score, each finding and what to do next.</p>
              </div>
            </li>
            <li>
              <span className="feature-icon">
                <Icon name="lock" size={18} />
              </span>
              <div>
                <strong>Private history</strong>
                <p>Your scans are visible only to your account.</p>
              </div>
            </li>
          </ul>
        </div>
        <p className="auth-brand-foot">MongoDB · Express · React · Node.js</p>
      </aside>

      <main className="auth-main">
        <div className="auth-card">
          <div className="auth-mobile-brand">
            <Logo to="/login" />
          </div>

          <p className="eyebrow">Secure sign in</p>
          <h2>Welcome back</h2>
          <p className="auth-subtitle">
            Log in to scan emails and review your detection history.
          </p>

          {error && <Alert variant="error">{error}</Alert>}

          <form onSubmit={handleSubmit} noValidate>
            <div className="field">
              <label htmlFor="email">Email address</label>
              <div className="input-wrap">
                <Icon name="mail" size={17} />
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={form.email}
                  onChange={update("email")}
                  required
                />
              </div>
            </div>

            <div className="field">
              <label htmlFor="password">Password</label>
              <div className="input-wrap">
                <Icon name="lock" size={17} />
                <input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={form.password}
                  onChange={update("password")}
                  required
                />
                <button
                  type="button"
                  className="toggle-visibility"
                  onClick={() => setShowPassword((value) => !value)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  <Icon name={showPassword ? "eyeOff" : "eye"} size={17} />
                </button>
              </div>
            </div>

            <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
              {submitting ? (
                <>
                  <Spinner size={17} /> Signing in…
                </>
              ) : (
                <>
                  Sign in <Icon name="arrowRight" size={17} />
                </>
              )}
            </button>
          </form>

          <p className="auth-switch">
            New to PhishGuard? <Link to="/register">Create an account</Link>
          </p>

          <div className="auth-note">
            <Icon name="shield" size={15} />
            Passwords are hashed with bcrypt. Your session uses a signed JWT.
          </div>
        </div>
      </main>
    </div>
  );
}
