import Icon from "./Icon.jsx";

export function Spinner({ size = 18 }) {
  return <span className="spinner" style={{ width: size, height: size }} aria-hidden="true" />;
}

export function PageLoader({ label = "Loading PhishGuard…" }) {
  return (
    <div className="page-loading" role="status" aria-live="polite">
      <div className="loader-shield">
        <Icon name="shield" size={34} />
        <span className="loader-ring" />
      </div>
      <p>{label}</p>
    </div>
  );
}

export function InlineLoader({ label = "Loading…" }) {
  return (
    <div className="inline-loading" role="status" aria-live="polite">
      <Spinner size={20} />
      <span>{label}</span>
    </div>
  );
}
