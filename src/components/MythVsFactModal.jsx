import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { FaTimes, FaExternalLinkAlt, FaGamepad } from "react-icons/fa";

const GAME_URL = "https://myth-vs-fact.vercel.app/";

const MythVsFactModal = ({ isOpen, onClose }) => {
  const [iframeLoaded, setIframeLoaded] = useState(false);
  const [sessionKey, setSessionKey] = useState(() => Date.now());
  const [dims, setDims] = useState({ width: 0, height: 0 });
  const containerRef = useRef(null);

  useEffect(() => {
    if (!isOpen) {
      setIframeLoaded(false);
      setDims({ width: 0, height: 0 });
      return;
    }
    setSessionKey(Date.now());

    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = "";
    };
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen) return;
    const el = containerRef.current;
    if (!el) return;

    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setDims({
          width: Math.round(rect.width),
          height: Math.round(rect.height),
        });
      }
    };

    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, [isOpen]);

  if (!isOpen) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] bg-[#2f0f0b]/80 backdrop-blur-sm flex items-center justify-center p-2 sm:p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Myth or Fact? QPR Mini Game"
    >
      <div className="w-[96vw] max-w-6xl h-[92dvh] sm:h-[94vh] bg-[#fdfbf5] rounded-[20px] sm:rounded-[22px] overflow-hidden shadow-2xl border border-[#eadfce] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-2.5 bg-[#461711] text-white shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#ff7612] text-white flex items-center justify-center shrink-0 shadow-sm">
              <FaGamepad size={18} />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-lg font-bold leading-tight truncate">
                Myth or Fact?
              </h2>
              <p className="text-[11px] text-[#ffdb5b] truncate">
                QPR Mini Game · Mind Empowered
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <a
              href={GAME_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold text-white transition"
            >
              <span className="hidden sm:inline">Open in New Tab</span>
              <FaExternalLinkAlt size={11} />
            </a>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close game"
              className="p-2 rounded-xl text-white/80 hover:text-white hover:bg-white/15 transition"
            >
              <FaTimes size={16} />
            </button>
          </div>
        </div>

        {/* Embedded Game */}
        <div
          ref={containerRef}
          className="relative flex-1 min-h-0 bg-[#0b3b24] overflow-hidden"
        >
          {!iframeLoaded && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#fdfbf5] z-10">
              <div className="animate-spin rounded-full h-9 w-9 border-2 border-[#ff7612] border-t-transparent" />
              <p className="text-xs font-semibold text-[#461711]">
                Loading Myth or Fact?...
              </p>
            </div>
          )}
          {dims.width > 0 && dims.height > 0 && (
            <iframe
              key={sessionKey}
              src={`${GAME_URL}?v=${sessionKey}`}
              title="Myth or Fact? | QPR Mini Game"
              width={dims.width}
              height={dims.height}
              style={{
                width: `${dims.width}px`,
                height: `${dims.height}px`,
                border: 0,
                display: "block",
              }}
              onLoad={() => setIframeLoaded(true)}
            />
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};

export default MythVsFactModal;
