import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import Alert from "../components/Alert.jsx";
import Icon from "../components/Icon.jsx";
import Logo from "../components/Logo.jsx";
import { Spinner } from "../components/Loading.jsx";
import { useToast } from "../components/Toast.jsx";
import { useAuth } from "../context/AuthContext.jsx";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function getStrength(password) {
  let score = 0;
  if (password.length >= 8) score += 1;
  if (password.length >= 12) score += 1;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score += 1;
  if (/\d/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;

  if (!password) return { score: 0, label: "Enter a password", tone: "empty" };
  if (score <= 2) return { score: 1, label: "Weak password", tone: "weak" };
  if (score <= 3) return { score: 2, label: "Fair password", tone: "fair" };
  return { score: 3, label: "Strong password", tone: "strong" };
}

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();

  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    confirm: ""
  });
  const [errors, setErrors] = useState({});
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const strength = useMemo(() => getStrength(form.password), [form.password]);

  const update = (field) => (event) => {
    setForm((current) => ({ ...current, [field]: event.target.value }));
    setErrors((current) => ({ ...current, [field]: "" }));
    if (serverError) setServerError("");
  };

  const validate = () => {
    const next = {};

    if (form.name.trim().length < 2) {
      next.name = "Please enter your full name (at least 2 characters).";
    }
    if (!EMAIL_REGEX.test(form.email.trim())) {
      next.email = "Please enter a valid email address.";
    }
    if (form.password.length < 8) {
      next.password = "Password must be at least 8 characters long.";
    }
    if (form.confirm !== form.password) {
      next.confirm = "Passwords do not match.";
    }

    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting) return;
    if (!validate()) return;

    setServerError("");
    setSubmitting(true);

    try {
      const user = await register({
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password
      });
      toast.push(`Account created. Welcome, ${user.name.split(" ")[0]}!`, "success");
      navigate("/dashboard", { replace: true });
    } catch (error) {
      setServerError(error.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-shell">
      <aside className="auth-brand">
        <Logo to="/register" />
        <div className="auth-brand-body">
          <p className="eyebrow">Create your account</p>
          <h1>
            Your inbox deserves a <span>second opinion.</span>
          </h1>
          <p className="auth-lead">
            Build a private history of every email you check and learn to spot the
            tricks attackers rely on.
          </p>

          <div className="auth-stats">
            <div>
              <strong>3</strong>
              <span>risk levels</span>
            </div>
            <div>
              <strong>20+</strong>
              <span>detection rules</span>
            </div>
            <div>
              <strong>100%</strong>
              <span>explainable</span>
            </div>
          </div>

          <ul className="auth-features compact">
            <li>
              <span className="feature-icon">
                <Icon name="scan" size={18} />
              </span>
              <div>
                <strong>Analyze subject, body and links</strong>
                <p>Every scan ends with a clear recommendation.</p>
              </div>
            </li>
            <li>
              <span className="feature-icon">
                <Icon name="history" size={18} />
              </span>
              <div>
                <strong>Keep a searchable history</strong>
                <p>Filter by risk level and revisit past results.</p>
              </div>
            </li>
          </ul>
        </div>
        <p className="auth-brand-foot">Built with the MERN stack</p>
      </aside>

      <main className="auth-main">
        <div className="auth-card">
          <div className="auth-mobile-brand">
            <Logo to="/register" />
          </div>

          <p className="eyebrow">Get started</p>
          <h2>Create an account</h2>
          <p className="auth-subtitle">
            It takes less than a minute. No email verification needed for this project.
          </p>

          {serverError && <Alert variant="error">{serverError}</Alert>}

          <form onSubmit={handleSubmit} noValidate>
            <div className="field">
              <label htmlFor="name">Full name</label>
              <div className={`input-wrap ${errors.name ? "has-error" : ""}`}>
                <Icon name="user" size={17} />
                <input
                  id="name"
                  name="name"
                  type="text"
                  autoComplete="name"
                  placeholder="Archana Sharma"
                  value={form.name}
                  onChange={update("name")}
                  aria-invalid={Boolean(errors.name)}
                  required
                />
              </div>
              {errors.name && <span className="field-error">{errors.name}</span>}
            </div>

            <div className="field">
              <label htmlFor="email">Email address</label>
              <div className={`input-wrap ${errors.email ? "has-error" : ""}`}>
                <Icon name="mail" size={17} />
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={form.email}
                  onChange={update("email")}
                  aria-invalid={Boolean(errors.email)}
                  required
                />
              </div>
              {errors.email && <span className="field-error">{errors.email}</span>}
            </div>

            <div className="field">
              <label htmlFor="password">Password</label>
              <div className={`input-wrap ${errors.password ? "has-error" : ""}`}>
                <Icon name="lock" size={17} />
                <input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  placeholder="At least 8 characters"
                  value={form.password}
                  onChange={update("password")}
                  aria-invalid={Boolean(errors.password)}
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
              {errors.password && <span className="field-error">{errors.password}</span>}

              <div className={`strength strength-${strength.tone}`}>
                <div className="strength-bar">
                  {[1, 2, 3].map((step) => (
                    <span key={step} className={strength.score >= step ? "filled" : ""} />
                  ))}
                </div>
                <span>{strength.label}</span>
              </div>
            </div>

            <div className="field">
              <label htmlFor="confirm">Confirm password</label>
              <div className={`input-wrap ${errors.confirm ? "has-error" : ""}`}>
                <Icon name="lock" size={17} />
                <input
                  id="confirm"
                  name="confirm"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  placeholder="Re-enter your password"
                  value={form.confirm}
                  onChange={update("confirm")}
                  aria-invalid={Boolean(errors.confirm)}
                  required
                />
              </div>
              {errors.confirm && <span className="field-error">{errors.confirm}</span>}
            </div>

            <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
              {submitting ? (
                <>
                  <Spinner size={17} /> Creating account…
                </>
              ) : (
                <>
                  Create account <Icon name="arrowRight" size={17} />
                </>
              )}
            </button>
          </form>

          <p className="auth-switch">
            Already have an account? <Link to="/login">Sign in</Link>
          </p>

          <div className="auth-note">
            <Icon name="lock" size={15} />
            Your password is hashed before it is stored. Plain passwords are never saved.
          </div>
        </div>
      </main>
    </div>
  );
}
