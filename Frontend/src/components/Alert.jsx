import Icon from "./Icon.jsx";

const ICON_BY_VARIANT = {
  error: "alert",
  success: "checkCircle",
  info: "help",
  warning: "alert"
};

export default function Alert({ variant = "info", title, children, onClose }) {
  return (
    <div className={`alert alert-${variant}`} role={variant === "error" ? "alert" : "status"}>
      <span className="alert-icon">
        <Icon name={ICON_BY_VARIANT[variant] || "help"} size={18} />
      </span>
      <div className="alert-body">
        {title && <p className="alert-title">{title}</p>}
        {children && <div className="alert-text">{children}</div>}
      </div>
      {onClose && (
        <button type="button" className="alert-close" onClick={onClose} aria-label="Dismiss message">
          <Icon name="close" size={16} />
        </button>
      )}
    </div>
  );
}
