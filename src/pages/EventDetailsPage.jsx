import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "../services/supabase-client";
import { 
  FaArrowLeft, FaCalendarAlt, FaMapMarkerAlt, FaUsers, 
  FaClock, FaExclamationCircle, FaTimes, FaUtensils, FaShareAlt, FaExternalLinkAlt 
} from "react-icons/fa";
import toast from "react-hot-toast";
import { sendNotification } from "../services/notificationService";
import { usePageMeta } from "../hooks/usePageMeta";

const EventDetailsPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [dbUser, setDbUser] = useState(null);
  const [isRegistered, setIsRegistered] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [cancelReason, setCancelReason] = useState("");

  usePageMeta({
    title: event?.title,
    description: event?.description,
    image: event?.bannerURL || event?.image_url,
  });

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);

        // Fetch Event Details
        const { data: eventData, error: eventError } = await supabase
          .schema("me_dataspace")
          .from("events")
          .select("*")
          .eq("eventID", id)
          .single();

        if (eventError) throw eventError;
        setEvent(eventData);

        // Fetch Current User
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          const { data: userData } = await supabase
            .schema("me_dataspace")
            .from("users")
            .select("userID, emailID, firstName, lastName, preferences")
            .eq("emailID", user.email)
            .single();

          if (userData) {
            setDbUser(userData);

            // Fetch Registration Status
            const { data: regData } = await supabase
              .schema("me_dataspace")
              .from("event_participation")
              .select("registered_as")
              .eq("participant_id", userData.userID)
              .eq("event_id", id)
              .single();

            if (regData && ["registered", "volunteer", "attended"].includes(regData.registered_as)) {
              setIsRegistered(true);
            }
          }
        }
      } catch (err) {
        console.error("Error fetching event details:", err);
        toast.error("Failed to load event details.");
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [id]);

  const handleRegister = async () => {
    if (!dbUser) return toast.error("Please sign in.");
    setActionLoading(true);
    try {
      const { data: existingReg } = await supabase
        .schema("me_dataspace")
        .from("event_participation")
        .select("id")
        .eq("participant_id", dbUser.userID)
        .eq("event_id", event.eventID)
        .maybeSingle();

      if (existingReg) {
        const { error } = await supabase
          .schema("me_dataspace")
          .from("event_participation")
          .update({ registered_as: "registered" })
          .eq("id", existingReg.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .schema("me_dataspace")
          .from("event_participation")
          .insert({
            participant_id: dbUser.userID,
            event_id: event.eventID,
            registered_as: "registered",
          });
        if (error) throw error;
      }
      setIsRegistered(true);
      toast.success("Successfully registered for the event!");

      await sendNotification({
        title: "New Event Registration",
        body: `${dbUser.firstName} ${dbUser.lastName} has registered as a volunteer for ${event.title}.`,
        type: "broadcast",
        priority: "normal",
        target: "all",
        metadata: { eventID: event.eventID, volunteerName: `${dbUser.firstName} ${dbUser.lastName}` },
        createdBy: dbUser.emailID
      });
    } catch (err) {
      console.error(err);
      toast.error("Registration failed.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleCancel = async () => {
    if (!cancelReason.trim()) return toast.error("Please provide a reason for cancelling.");
    setActionLoading(true);
    try {
      // 1. Update participation to cancelled
      const { error: partError } = await supabase
        .schema("me_dataspace")
        .from("event_participation")
        .update({ registered_as: "cancelled" })
        .eq("participant_id", dbUser.userID)
        .eq("event_id", event.eventID);

      if (partError) throw partError;

      // 2. Update user preferences cancel stats
      const currentPrefs = dbUser.preferences || {};
      const newCancelCount = (currentPrefs.cancelCount || 0) + 1;
      const newCancelHistory = [
        ...(currentPrefs.cancellationHistory || []),
        { eventId: event.eventID, title: event.title, reason: cancelReason, date: new Date().toISOString() }
      ];

      const newPrefs = { ...currentPrefs, cancelCount: newCancelCount, cancellationHistory: newCancelHistory };
      
      const { error: userError } = await supabase
        .schema("me_dataspace")
        .from("users")
        .update({ preferences: newPrefs })
        .eq("userID", dbUser.userID);

      if (userError) throw userError;

      setIsRegistered(false);
      setShowCancelModal(false);
      setCancelReason("");
      toast.success("Registration cancelled successfully.");
    } catch (err) {
      console.error(err);
      toast.error("Cancellation failed.");
    } finally {
      setActionLoading(false);
    }
  };

  const isCancellationAllowed = () => {
    if (!event) return false;
    const eventDate = new Date(event.fromDateTime);
    const now = new Date();
    // Calculate difference in hours
    const diffTime = eventDate.getTime() - now.getTime();
    const diffHours = diffTime / (1000 * 60 * 60);
    // Disallow if less than 24 hours away (day before)
    return diffHours > 24;
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FAF7F2] p-6 lg:p-12 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#A64200]"></div>
      </div>
    );
  }

  if (!event) {
    return (
      <div className="min-h-screen bg-[#FAF7F2] flex flex-col items-center justify-center p-6 text-center">
        <h1 className="text-3xl font-bold text-[#7A3A00] mb-2">Event Not Found</h1>
        <p className="text-[#8A7060] mb-6">The event you are looking for does not exist or has been removed.</p>
        <button onClick={() => navigate("/volunteer-profile")} className="text-white bg-[#C1622A] px-6 py-2 rounded-lg shadow-md hover:bg-[#A64200] transition font-medium">
          Back to Dashboard
        </button>
      </div>
    );
  }

  const startDate = new Date(event.fromDateTime);
  const endDate = event.toDateTime ? new Date(event.toDateTime) : null;
  const now = new Date();
  const timeStatus =
    startDate > now ? "Upcoming" : endDate && endDate >= now ? "Ongoing" : "Completed";

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast.success("Event link copied!");
    } catch {
      toast.error("Could not copy link");
    }
  };

  const googleCalUrl = (() => {
    if (isNaN(startDate.getTime())) return null;
    const fmt = (d) => d.toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
    const validEnd = endDate && !isNaN(endDate.getTime()) ? endDate : new Date(startDate.getTime() + 2 * 3600 * 1000);
    const locationStr = event.venue
      ? event.venue.replace(/\s*\|\s*/g, ", ")
      : (event.location || "");
    const detailsParts = [
      event.description,
      event.agenda,
      `Event link: ${window.location.href}`,
    ].filter(Boolean);

    const params = new URLSearchParams({
      action: "TEMPLATE",
      text: event.title || "Mind Empowered Event",
      dates: `${fmt(startDate)}/${fmt(validEnd)}`,
      details: detailsParts.join("\n\n"),
      location: locationStr,
    });
    return `https://calendar.google.com/calendar/render?${params.toString()}`;
  })();

  const bannerSrc = event.bannerURL || event.image_url;
  const agendaText = event.agenda || event.fullDetails;

  return (
    <div className="min-h-screen bg-[#fdfbf5] font-sans pb-16">
      {/* Header Bar */}
      <div className="bg-[#fdfbf5]/90 backdrop-blur-md sticky top-0 z-40 border-b border-[#eadfce] px-4 sm:px-8 lg:px-12 py-3.5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <button 
            onClick={() => navigate(-1)} 
            aria-label="Go back"
            className="p-2.5 bg-white border border-[#eadfce] hover:border-[#ff7612] hover:text-[#ff7612] rounded-xl transition text-[#461711] shadow-sm"
          >
            <FaArrowLeft size={15} />
          </button>
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#ff7612]">
              Mind Empowered Event
            </p>
            <h1 className="font-display text-lg sm:text-xl font-bold text-[#461711] truncate">
              {event.title}
            </h1>
          </div>
        </div>
        <button
          type="button"
          onClick={handleShare}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-[#eadfce] hover:border-[#ff7612] text-xs font-semibold text-[#461711] hover:text-[#ff7612] transition shadow-sm shrink-0"
        >
          <FaShareAlt size={12} />
          <span className="hidden sm:inline">Share</span>
        </button>
      </div>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 mt-8">
        <div className="grid lg:grid-cols-[1.45fr_1fr] gap-8 xl:gap-10 items-start">
          
          {/* Main Content Column */}
          <div className="flex flex-col gap-7">
            {/* Full-Visibility Banner (blurred backdrop + uncropped poster) */}
            {bannerSrc && (
              <div className="relative w-full rounded-[24px] overflow-hidden border border-[#eadfce] bg-[#f5efe2] shadow-[0_18px_44px_-18px_rgba(70,23,17,0.22)]">
                <img
                  src={bannerSrc}
                  alt=""
                  aria-hidden="true"
                  className="absolute inset-0 w-full h-full object-cover blur-2xl scale-110 opacity-40"
                />
                <div className="relative z-10 p-3 sm:p-5 flex items-center justify-center">
                  <img
                    src={bannerSrc}
                    alt={event.bannerAltText || event.title}
                    className="w-full max-h-[430px] object-contain rounded-2xl shadow-md"
                  />
                </div>
              </div>
            )}

            {/* Mobile Title (Hidden on Desktop) */}
            <div className="lg:hidden block">
              <div className="flex flex-wrap gap-2 mb-3">
                <span className="px-3 py-1 bg-[#461711] text-[#ffdb5b] text-[11px] font-bold uppercase tracking-wider rounded-full">
                  {timeStatus}
                </span>
                {event.female_only && (
                  <span className="px-3 py-1 bg-pink-100 text-pink-700 text-xs font-bold uppercase tracking-wider rounded-full border border-pink-200">
                    Female Only
                  </span>
                )}
                {event.is_project && (
                  <span className="px-3 py-1 bg-blue-100 text-blue-700 text-xs font-bold uppercase tracking-wider rounded-full border border-blue-200">
                    Project Event
                  </span>
                )}
              </div>
              <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#461711] leading-tight tracking-tight">
                {event.title}
              </h1>
            </div>

            {/* Content Card */}
            <div className="bg-white rounded-[24px] shadow-[0_10px_28px_-18px_rgba(70,23,17,0.16)] border border-[#eadfce] p-6 sm:p-8 md:p-10 space-y-7">
              {event.description && (
                <div>
                  <h3 className="font-display text-xl sm:text-2xl font-bold text-[#461711] mb-3">
                    About the Event
                  </h3>
                  <div className="text-[#5a4038] text-base sm:text-[17px] leading-relaxed whitespace-pre-wrap">
                    {event.description}
                  </div>
                </div>
              )}
              
              {agendaText && (
                <div className="pt-6 border-t border-[#f0e7d8]">
                  <h3 className="font-display text-xl sm:text-2xl font-bold text-[#461711] mb-3">
                    Schedule &amp; Agenda
                  </h3>
                  <div className="text-[#5a4038] text-[15px] leading-relaxed whitespace-pre-wrap bg-[#fdfbf5] p-5 sm:p-6 rounded-2xl border border-[#eadfce]">
                    {agendaText}
                  </div>
                </div>
              )}

              {event.eventURL && (
                <div className="pt-4">
                  <a
                    href={event.eventURL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#f5efe2] hover:bg-[#ff7612] text-[#461711] hover:text-white font-semibold text-sm transition-colors border border-[#eadfce]"
                  >
                    <span>Visit Event Page</span>
                    <FaExternalLinkAlt size={12} />
                  </a>
                </div>
              )}
              
              {!event.description && !agendaText && (
                <p className="text-[#6f544b] italic text-center py-6">No additional details provided for this event.</p>
              )}
            </div>
          </div>

          {/* Sticky Sidebar Column */}
          <div className="lg:sticky lg:top-24 flex flex-col gap-5">
            <div className="bg-white border border-[#eadfce] rounded-[24px] shadow-[0_18px_44px_-18px_rgba(70,23,17,0.2)] overflow-hidden">
              {/* Top Dark-Cocoa Header Strip */}
              <div className="bg-gradient-to-r from-[#461711] to-[#2f0f0b] px-6 sm:px-7 py-6 text-white">
                <div className="flex flex-wrap gap-2 mb-3">
                  <span className="px-3 py-0.5 bg-[#ffdb5b] text-[#461711] text-[10px] font-extrabold uppercase tracking-[0.16em] rounded-full">
                    {timeStatus}
                  </span>
                  {event.female_only && (
                    <span className="px-3 py-0.5 bg-pink-500/20 text-pink-200 border border-pink-300/30 text-[10px] font-bold uppercase tracking-wider rounded-full">
                      Female Only
                    </span>
                  )}
                  {event.is_project && (
                    <span className="px-3 py-0.5 bg-white/15 text-white border border-white/20 text-[10px] font-bold uppercase tracking-wider rounded-full">
                      Project Event
                    </span>
                  )}
                </div>
                <h2 className="font-display text-2xl sm:text-[26px] font-bold leading-snug text-white">
                  {event.title}
                </h2>
              </div>

              <div className="p-6 sm:p-7">
              {/* Key Details List */}
              <div className="space-y-5 mb-7">
                <div className="flex items-start gap-3.5">
                  <div className="p-2.5 bg-[#f5efe2] text-[#ff7612] rounded-xl flex-shrink-0 border border-[#eadfce]">
                    <FaCalendarAlt size={16} />
                  </div>
                  <div>
                    <p className="text-[11px] font-bold text-[#6f544b] uppercase tracking-wider mb-0.5">Date</p>
                    <p className="text-[#461711] font-semibold text-sm sm:text-base">
                      {startDate.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}
                    </p>
                    {endDate && startDate.toDateString() !== endDate.toDateString() && (
                      <p className="text-[#6f544b] text-xs mt-0.5">
                        to {endDate.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-start gap-3.5">
                  <div className="p-2.5 bg-[#f5efe2] text-[#ff7612] rounded-xl flex-shrink-0 border border-[#eadfce]">
                    <FaClock size={16} />
                  </div>
                  <div>
                    <p className="text-[11px] font-bold text-[#6f544b] uppercase tracking-wider mb-0.5">Time</p>
                    <p className="text-[#461711] font-semibold text-sm sm:text-base">
                      {startDate.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
                      {endDate ? ` – ${endDate.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}` : ""}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3.5">
                  <div className="p-2.5 bg-[#f5efe2] text-[#ff7612] rounded-xl flex-shrink-0 border border-[#eadfce]">
                    <FaMapMarkerAlt size={16} />
                  </div>
                  <div>
                    <p className="text-[11px] font-bold text-[#6f544b] uppercase tracking-wider mb-0.5">Location</p>
                    {event.venue ? (
                      event.venue.split(" | ").map((v, i) => (
                        <div key={i} className="mb-2 last:mb-0">
                          <p className="text-[#461711] font-semibold text-sm sm:text-base">{v}</p>
                          {event.venue_url?.split(" | ")[i] && (
                            <a
                              href={event.venue_url.split(" | ")[i]}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 mt-1 px-2.5 py-0.5 rounded-full bg-[#fff3e8] text-[11px] font-bold text-[#ff7612] hover:bg-[#ff7612] hover:text-white transition"
                            >
                              <FaMapMarkerAlt size={9} />
                              Open in Maps
                            </a>
                          )}
                        </div>
                      ))
                    ) : (
                      <p className="text-[#461711] font-semibold text-sm sm:text-base">{event.location || "TBD"}</p>
                    )}
                  </div>
                </div>

                {event.meetingPoint && (
                  <div className="flex items-start gap-3.5">
                    <div className="p-2.5 bg-[#f5efe2] text-[#ff7612] rounded-xl flex-shrink-0 border border-[#eadfce]">
                      <FaUsers size={16} />
                    </div>
                    <div>
                      <p className="text-[11px] font-bold text-[#6f544b] uppercase tracking-wider mb-0.5">Meeting Point</p>
                      <p className="text-[#461711] font-medium text-sm leading-relaxed">{event.meetingPoint}</p>
                    </div>
                  </div>
                )}
                
                {event.is_food_available && (
                  <div className="flex items-center gap-2.5 px-3.5 py-2.5 bg-green-50 border border-green-200 rounded-xl">
                    <FaUtensils className="text-green-600" size={14} />
                    <span className="font-bold text-green-700 text-xs uppercase tracking-wider">Food Provided</span>
                  </div>
                )}
              </div>

              {/* Registration CTA */}
              <div className="border-t border-[#f0e7d8] pt-6 flex flex-col items-center gap-3">
                {isRegistered ? (
                  <div className="w-full text-center">
                    <div className="inline-flex items-center justify-center gap-2 w-full py-3.5 bg-green-50 border border-green-200 text-green-700 rounded-xl font-bold text-base mb-3 shadow-sm">
                      <span className="w-2.5 h-2.5 bg-green-500 rounded-full animate-pulse"></span>
                      You're Registered!
                    </div>
                    
                    <div className="mt-2 flex flex-col items-center justify-center">
                      {!isCancellationAllowed() ? (
                        <div className="flex flex-col items-center gap-2 text-red-500 text-xs bg-red-50 p-3 rounded-xl border border-red-100">
                          <FaExclamationCircle size={16} />
                          <span className="text-center font-medium">Cancellations are not permitted less than 24 hours before the event starts.</span>
                        </div>
                      ) : (
                        <button
                          onClick={() => setShowCancelModal(true)}
                          className="text-gray-500 hover:text-red-600 font-semibold text-sm transition underline underline-offset-4"
                        >
                          Cancel Registration
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <button
                    onClick={handleRegister}
                    disabled={actionLoading}
                    className={`w-full py-3.5 rounded-xl font-bold text-white text-base tracking-wide transition-all shadow-[0_10px_24px_-10px_rgba(255,118,18,0.6)] hover:-translate-y-0.5 active:translate-y-0 ${
                      actionLoading ? "bg-gray-400 cursor-not-allowed" : "bg-[#ff7612] hover:bg-[#e45a00]"
                    }`}
                  >
                    {actionLoading ? "Processing..." : "Register as Volunteer"}
                  </button>
                )}

                {googleCalUrl && (
                  <a
                    href={googleCalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 w-full py-2.5 rounded-xl border border-[#eadfce] bg-[#fdfbf5] hover:bg-[#f5efe2] text-xs font-semibold text-[#461711] transition"
                  >
                    <FaCalendarAlt size={12} className="text-[#ff7612]" />
                    Add to Google Calendar
                  </a>
                )}
              </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Cancellation Modal */}
      {showCancelModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-[2rem] shadow-2xl max-w-md w-full p-8 relative">
            <button 
              onClick={() => setShowCancelModal(false)}
              className="absolute top-6 right-6 text-gray-400 hover:text-gray-600 transition"
            >
              <FaTimes size={20} />
            </button>
            
            <h3 className="text-2xl font-bold text-[#461711] mb-2">Cancel Registration</h3>
            <p className="text-gray-600 text-sm mb-6">
              Are you sure you want to cancel? This action will be recorded. Please provide a reason so we can let the admins know.
            </p>
            
            <textarea
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="Why are you cancelling?"
              className="w-full border border-gray-200 rounded-xl p-4 min-h-[120px] focus:ring-2 focus:ring-[#C1622A] focus:border-transparent transition resize-none mb-6 text-gray-800"
            />
            
            <div className="flex gap-4">
              <button
                onClick={() => setShowCancelModal(false)}
                className="flex-1 py-3 bg-gray-100 text-gray-700 font-bold rounded-xl hover:bg-gray-200 transition"
              >
                Keep Registration
              </button>
              <button
                onClick={handleCancel}
                disabled={actionLoading || !cancelReason.trim()}
                className="flex-1 py-3 bg-red-600 text-white font-bold rounded-xl hover:bg-red-700 transition disabled:opacity-50"
              >
                {actionLoading ? "Cancelling..." : "Confirm Cancel"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default EventDetailsPage;
