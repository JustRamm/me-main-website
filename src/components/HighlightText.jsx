/**
 * Renders a phrase with a warm hand-drawn SVG underline or highlighter brushstroke in #ffdb5b.
 */
const HighlightText = ({ children, variant = "underline", className = "" }) => {
  if (variant === "brush") {
    return (
      <span className={`relative inline-block px-1 ${className}`}>
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0.5 h-[42%] -rotate-[0.6deg] rounded-sm bg-[#ffdb5b]/55"
        />
        <span className="relative z-10">{children}</span>
      </span>
    );
  }

  return (
    <span className={`relative inline-block ${className}`}>
      <span className="relative z-10">{children}</span>
      <svg
        aria-hidden="true"
        viewBox="0 0 200 14"
        preserveAspectRatio="none"
        className="pointer-events-none absolute left-0 -bottom-1 w-full h-[0.26em] text-[#ffdb5b]"
      >
        <path
          d="M2,10 C48,3 142,2 198,9"
          fill="none"
          stroke="currentColor"
          strokeWidth="6"
          strokeLinecap="round"
        />
      </svg>
    </span>
  );
};

/**
 * Splits `text` on the first matching phrase in `phrases` and wraps it in <HighlightText>.
 */
export const renderWithHighlight = (text, phrases = [], variant = "underline") => {
  if (!text || !phrases.length) return text;
  const escaped = phrases.map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const regex = new RegExp(`(${escaped.join("|")})`, "i");
  const parts = String(text).split(regex);
  if (parts.length === 1) return text;

  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <HighlightText key={i} variant={variant}>
        {part}
      </HighlightText>
    ) : (
      part
    )
  );
};

export default HighlightText;
