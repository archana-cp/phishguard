import { classificationTone } from "../utils/format.js";

export default function ClassificationBadge({ classification, size = "md" }) {
  const tone = classificationTone(classification);

  return (
    <span className={`badge badge-${tone} badge-${size}`}>
      <span className="badge-dot" />
      {classification}
    </span>
  );
}
