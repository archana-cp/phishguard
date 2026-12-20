import { classificationTone } from "../utils/format.js";

export default function RiskGauge({ score = 0, classification = "Safe", size = 190 }) {
  const tone = classificationTone(classification);
  const radius = 76;
  const circumference = 2 * Math.PI * radius;
  const safeScore = Math.max(0, Math.min(100, Number(score) || 0));
  const offset = circumference * (1 - safeScore / 100);

  return (
    <div
      className={`gauge tone-${tone}`}
      style={{ width: size, height: size }}
      role="img"
      aria-label={`Risk score ${safeScore} out of 100, classified as ${classification}`}
    >
      <svg viewBox="0 0 180 180" className="gauge-svg">
        <defs>
          <linearGradient id={`gauge-gradient-${tone}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="currentColor" stopOpacity="0.75" />
            <stop offset="100%" stopColor="currentColor" stopOpacity="1" />
          </linearGradient>
        </defs>
        <circle className="gauge-track" cx="90" cy="90" r={radius} />
        <circle
          className="gauge-value"
          cx="90"
          cy="90"
          r={radius}
          stroke={`url(#gauge-gradient-${tone})`}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          transform="rotate(-90 90 90)"
        />
      </svg>
      <div className="gauge-center">
        <span className="gauge-score">{safeScore}</span>
        <span className="gauge-max">/ 100</span>
        <span className="gauge-label">risk score</span>
      </div>
    </div>
  );
}
