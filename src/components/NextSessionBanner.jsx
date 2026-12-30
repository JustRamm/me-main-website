import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../services/supabase-client";

const NextSessionBanner = ({ language, onContactClick }) => {
  const [nextEvent, setNextEvent] = useState(null);
  const isMl = language === "ml";
  const headingClass = isMl ? "font-ml" : "font-display";

  useEffect(() => {
    let cancelled = false;
    const fetchNextEvent = async () => {
      try {
        const nowIso = new Date().toISOString();
        const { data, error } = await supabase
          .schema("me_dataspace")
          .from("events")
          .select("eventID, title, fromDateTime, toDateTime, venue, status")
          .eq("status", "published")
          .or("is_project.eq.false,is_project.is.null")
          .gte("fromDateTime", nowIso)
          .order("fromDateTime", { ascending: true })
          .limit(1);

        if (!cancelled && !error && data && data.length > 0) {
          setNextEvent(data[0]);
        }
      } catch {
        // Gracefully fall back to the weekly Saturday session
      }
    };

    fetchNextEvent();
    return () => {
      cancelled = true;
    };
  }, []);

  const formattedDate = nextEvent?.fromDateTime
    ? new Date(nextEvent.fromDateTime).toLocaleDateString(
        isMl ? "ml-IN" : "en-IN",
        { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }
      )
    : null;

  return (
    <div className="bg-[#fdfbf5] px-5 sm:px-8 lg:px-12 xl:px-16 pt-8 pb-2">
      <div className="relative overflow-hidden rounded-[22px] bg-gradient-to-r from-[#461711] via-[#3b120d] to-[#2f0f0b] text-[#fdfbf5] border border-[#ffdb5b]/30 shadow-[0_18px_42px_-16px_rgba(70,23,17,0.45)] p-5 sm:p-7">
        {/* Top gradient bar & warm ambient glow */}
        <div className="absolute top-0 left-0 right-0 h-[3px] bg-gradient-to-r from-[#ff7612] via-[#ffdb5b] to-[#ff7612]" />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-12 -right-12 w-48 h-48 rounded-full bg-[#ff7612]/20 blur-2xl"
        />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="flex items-start sm:items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-[#ff7612] text-white flex items-center justify-center flex-shrink-0 shadow-[0_8px_20px_-6px_rgba(255,118,18,0.6)] ring-2 ring-[#ffdb5b]/35">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2.5 mb-1.5">
                <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-[#ffdb5b] text-[#461711] text-[10px] font-extrabold uppercase tracking-[0.16em] shadow-sm">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#e45a00] animate-pulse" />
                  {nextEvent
                    ? (isMl ? "അടുത്ത പരിപാടി" : "Upcoming Event")
                    : (isMl ? "അടുത്ത സെഷൻ" : "Next Live Session")}
                </span>
                <span className={`text-xs font-semibold text-[#ffdb5b] ${isMl ? "font-ml" : ""}`}>
                  {formattedDate ||
                    (isMl
                      ? "എല്ലാ ശനിയാഴ്ചയും · വൈകിട്ട് 4:00 – 5:00 IST"
                      : "Every Saturday · 4:00 PM – 5:00 PM IST · Free & Anonymous")}
                </span>
                {nextEvent?.venue && (
                  <span className="text-xs font-medium text-[#fdfbf5]/80">
                    · {nextEvent.venue}
                  </span>
                )}
              </div>

              <h3 className={`${headingClass} text-lg sm:text-xl font-bold text-white leading-snug`}>
                {nextEvent
                  ? nextEvent.title
                  : (isMl
                      ? "പ്രതിവാര മാനസികാരോഗ്യ വെബിനാർ — വിദഗ്ദ്ധരുമായി സംവദിക്കൂ"
                      : "Weekly Youth Mental Health Webinar with Experts")}
              </h3>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 flex-shrink-0">
            {nextEvent ? (
              <Link
                to={`/event/${nextEvent.eventID}`}
                className={`me-btn-primary px-5 py-2.5 text-xs sm:text-sm ${isMl ? "font-ml" : ""}`}
              >
                {isMl ? "വിവരങ്ങൾ കാണുക" : "View Event"}
              </Link>
            ) : (
              <button
                type="button"
                onClick={onContactClick}
                className={`me-btn-primary px-5 py-2.5 text-xs sm:text-sm ${isMl ? "font-ml" : ""}`}
              >
                {isMl ? "പങ്കെടുക്കാൻ ബന്ധപ്പെടുക" : "Join Next Session"}
              </button>
            )}
            <Link
              to="/register"
              className={`inline-flex items-center justify-center rounded-xl border border-white/25 bg-white/10 hover:bg-white hover:text-[#461711] text-white font-semibold px-4 py-2.5 text-xs sm:text-sm transition-colors ${isMl ? "font-ml" : ""}`}
            >
              {isMl ? "രജിസ്റ്റർ ചെയ്യുക" : "Volunteer Sign Up"}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default NextSessionBanner;
