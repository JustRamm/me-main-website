import { useState, useEffect, useRef } from "react";

/**
 * Smoothly animates the first number found inside `text` (e.g. "1,000+ Reached", "500+ Girls", "49")
 * when the element scrolls into view, while preserving commas and surrounding text.
 */
const CountUpText = ({ text, duration = 1200, className = "" }) => {
  const str = String(text ?? "");
  const match = str.match(/(\d[\d,]*)/);
  const target = match ? parseInt(match[1].replace(/,/g, ""), 10) : null;
  const hasComma = match ? match[1].includes(",") : false;

  const [displayVal, setDisplayVal] = useState(0);
  const [hasStarted, setHasStarted] = useState(false);
  const elRef = useRef(null);

  useEffect(() => {
    if (target === null) return;

    const prefersReduced =
      window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ||
      document.documentElement.classList.contains("reduced-motion");

    if (prefersReduced) {
      setDisplayVal(target);
      setHasStarted(true);
      return;
    }

    const node = elRef.current;
    if (!node) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setHasStarted(true);
          observer.disconnect();
        }
      },
      { threshold: 0.2 }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [target]);

  useEffect(() => {
    if (!hasStarted || target === null) return;

    let rafId;
    const startTime = performance.now();

    const tick = (now) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / duration);
      // Ease-out cubic
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayVal(Math.round(target * eased));

      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [hasStarted, target, duration]);

  if (target === null || !match) {
    return <span className={className}>{str}</span>;
  }

  const formattedNum = hasComma
    ? displayVal.toLocaleString("en-US")
    : String(displayVal);
  const idx = match.index;
  const before = str.slice(0, idx);
  const after = str.slice(idx + match[1].length);

  return (
    <span ref={elRef} className={`tabular-nums ${className}`}>
      {before}
      {formattedNum}
      {after}
    </span>
  );
};

export default CountUpText;
