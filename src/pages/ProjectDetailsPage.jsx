import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "../services/supabase-client";
import { 
  FaArrowLeft, FaCalendarAlt, FaMapMarkerAlt, FaUsers, 
  FaClock, FaUtensils, FaSpinner, FaShareAlt, FaExternalLinkAlt 
} from "react-icons/fa";
import toast from "react-hot-toast";
import { sendNotification } from "../services/notificationService";
import { usePageMeta } from "../hooks/usePageMeta";

const ProjectDetailsPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [occurrences, setOccurrences] = useState([]);
  const [projectData, setProjectData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [dbUser, setDbUser] = useState(null);
  const [userRegistrations, setUserRegistrations] = useState([]);
  const [registeringEventId, setRegisteringEventId] = useState(null);

  usePageMeta({
    title: projectData?.title,
    description: projectData?.description,
    image: projectData?.bannerURL || projectData?.image_url,
  });

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);

        // Fetch all occurrences for this project
        const { data: eventsData, error: eventsError } = await supabase
          .schema("me_dataspace")
          .from("events")
          .select("*")
          .eq("parent_project_id", id)
          .order("fromDateTime", { ascending: true });

        if (eventsError) throw eventsError;
        
        if (eventsData && eventsData.length > 0) {
          setOccurrences(eventsData);
          setProjectData(eventsData[0]); // Use first occurrence for main details
        } else {
          setLoading(false);
          return; // No project found
        }

        // Fetch Current User & Registrations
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
            
            const eventIds = eventsData.map(e => e.eventID);
            const { data: regData } = await supabase
              .schema("me_dataspace")
              .from("event_participation")
              .select("event_id, registered_as")
              .eq("participant_id", userData.userID)
              .in("event_id", eventIds);

            if (regData) {
              const registeredIds = regData
                .filter(r => ["registered", "volunteer", "attended"].includes(r.registered_as))
                .map(r => r.event_id);
              setUserRegistrations(registeredIds);
            }
          }
        }
      } catch (err) {
        console.error("Error fetching project details:", err);
        toast.error("Failed to load project details.");
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [id]);

  const handleRegisterAsVolunteer = async (occ) => {
    if (!dbUser) return toast.error("Please sign in.");
    setRegisteringEventId(occ.eventID);

    try {
      const isRegistered = userRegistrations.includes(occ.eventID);

      if (isRegistered) {
        // Unregister
        const { error } = await supabase
          .schema("me_dataspace")
          .from("event_participation")
          .delete()
          .eq("participant_id", dbUser.userID)
          .eq("event_id", occ.eventID);

        if (error) throw error;
        setUserRegistrations(prev => prev.filter(eid => eid !== occ.eventID));
        toast.success("Successfully unregistered from this date!");
      } else {
        // Register
        const { error: insertError } = await supabase
          .schema("me_dataspace")
          .from("event_participation")
          .insert([{
            participant_id: dbUser.userID,
            event_id: occ.eventID,
            registered_as: "registered",
          }]);

        if (insertError) throw insertError;
        setUserRegistrations(prev => [...prev, occ.eventID]);
        toast.success("Successfully registered for this date!");

        await sendNotification({
          title: "New Project Registration",
          body: `${dbUser.firstName} ${dbUser.lastName} has registered as a volunteer for ${projectData.title} (Day).`,
          type: "broadcast",
          priority: "normal",
          target: "all",
          metadata: { eventID: occ.eventID, parent_project_id: id, volunteerName: `${dbUser.firstName} ${dbUser.lastName}` },
          createdBy: dbUser.emailID
        });
      }
    } catch (err) {
      console.error(err);
      toast.error("Registration action failed.");
    } finally {
      setRegisteringEventId(null);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FAF7F2] p-6 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#A64200]"></div>
      </div>
    );
  }

  if (!projectData) {
    return (
      <div className="min-h-screen bg-[#FAF7F2] flex flex-col items-center justify-center p-6 text-center">
        <h1 className="text-3xl font-bold text-[#7A3A00] mb-2">Project Not Found</h1>
        <p className="text-[#8A7060] mb-6">The project you are looking for does not exist.</p>
        <button onClick={() => navigate("/volunteer-profile")} className="text-white bg-[#C1622A] px-6 py-2 rounded-lg shadow-md hover:bg-[#A64200] transition font-medium">
          Back to Dashboard
        </button>
      </div>
    );
  }

  const registeredCount = userRegistrations.length;
  const bannerSrc = projectData.bannerURL || projectData.image_url;
  const agendaText = projectData.agenda || projectData.fullDetails;

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast.success("Project link copied!");
    } catch {
      toast.error("Could not copy link");
    }
  };

  const buildGoogleCalUrl = (occ) => {
    if (!occ?.fromDateTime) return null;
    const start = new Date(occ.fromDateTime);
    if (isNaN(start.getTime())) return null;
    const end = occ.toDateTime ? new Date(occ.toDateTime) : new Date(start.getTime() + 2 * 3600 * 1000);
    const validEnd = !isNaN(end.getTime()) ? end : new Date(start.getTime() + 2 * 3600 * 1000);
    const fmt = (d) => d.toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
    const locationStr = occ.venue
      ? occ.venue.replace(/\s*\|\s*/g, ", ")
      : (projectData.venue ? projectData.venue.replace(/\s*\|\s*/g, ", ") : (projectData.location || ""));
    const detailsParts = [
      projectData.description,
      agendaText,
      `Project link: ${window.location.href}`,
    ].filter(Boolean);

    const params = new URLSearchParams({
      action: "TEMPLATE",
      text: projectData.title || "Mind Empowered Project",
      dates: `${fmt(start)}/${fmt(validEnd)}`,
      details: detailsParts.join("\n\n"),
      location: locationStr,
    });
    return `https://calendar.google.com/calendar/render?${params.toString()}`;
  };

  const now = new Date();
  const nextOccurrence =
    occurrences.find((o) => new Date(o.toDateTime || o.fromDateTime) >= now) || occurrences[0];
  const nextGoogleCalUrl = buildGoogleCalUrl(nextOccurrence);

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
              Mind Empowered Project
            </p>
            <h1 className="font-display text-lg sm:text-xl font-bold text-[#461711] truncate">
              {projectData.title}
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
                    alt={projectData.bannerAltText || projectData.title}
                    className="w-full max-h-[430px] object-contain rounded-2xl shadow-md"
                  />
                </div>
              </div>
            )}

            <div className="lg:hidden block">
              <div className="flex flex-wrap gap-2 mb-3">
                <span className="px-3 py-1 bg-[#461711] text-[#ffdb5b] text-[11px] font-bold uppercase tracking-wider rounded-full">
                  Multi-Day Project · {occurrences.length} {occurrences.length === 1 ? "Date" : "Dates"}
                </span>
                {projectData.female_only && (
                  <span className="px-3 py-1 bg-pink-100 text-pink-700 text-xs font-bold uppercase tracking-wider rounded-full border border-pink-200">
                    Female Only
                  </span>
                )}
              </div>
              <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#461711] leading-tight tracking-tight">
                {projectData.title}
              </h1>
            </div>

            <div className="bg-white rounded-[24px] shadow-[0_10px_28px_-18px_rgba(70,23,17,0.16)] border border-[#eadfce] p-6 sm:p-8 md:p-10 space-y-7">
              {projectData.description && (
                <div>
                  <h3 className="font-display text-xl sm:text-2xl font-bold text-[#461711] mb-3">
                    About the Project
                  </h3>
                  <div className="text-[#5a4038] text-base sm:text-[17px] leading-relaxed whitespace-pre-wrap">
                    {projectData.description}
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
              {projectData.eventURL && (
                <div className="pt-4">
                  <a
                    href={projectData.eventURL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#f5efe2] hover:bg-[#ff7612] text-[#461711] hover:text-white font-semibold text-sm transition-colors border border-[#eadfce]"
                  >
                    <span>Visit Project Page</span>
                    <FaExternalLinkAlt size={12} />
                  </a>
                </div>
              )}
              {!projectData.description && !agendaText && (
                <p className="text-[#6f544b] italic text-center py-6">No additional details provided for this project.</p>
              )}
            </div>
          </div>

          <div className="lg:sticky lg:top-24 flex flex-col gap-5">
            <div className="bg-white border border-[#eadfce] rounded-[24px] shadow-[0_18px_44px_-18px_rgba(70,23,17,0.2)] overflow-hidden">
              {/* Top Dark-Cocoa Header Strip */}
              <div className="bg-gradient-to-r from-[#461711] to-[#2f0f0b] px-6 sm:px-7 py-6 text-white">
                <div className="flex flex-wrap gap-2 mb-3">
                  <span className="px-3 py-0.5 bg-[#ffdb5b] text-[#461711] text-[10px] font-extrabold uppercase tracking-[0.16em] rounded-full">
                    Project · {occurrences.length} {occurrences.length === 1 ? "Date" : "Dates"}
                  </span>
                  {projectData.female_only && (
                    <span className="px-3 py-0.5 bg-pink-500/20 text-pink-200 border border-pink-300/30 text-[10px] font-bold uppercase tracking-wider rounded-full">
                      Female Only
                    </span>
                  )}
                </div>
                <h2 className="font-display text-2xl sm:text-[26px] font-bold leading-snug text-white">
                  {projectData.title}
                </h2>
              </div>

              <div className="p-6 sm:p-7">
              <div className="space-y-5 mb-6">
                <div className="flex items-start gap-3.5">
                  <div className="p-2.5 bg-[#f5efe2] text-[#ff7612] rounded-xl flex-shrink-0 border border-[#eadfce]">
                    <FaMapMarkerAlt size={16} />
                  </div>
                  <div>
                    <p className="text-[11px] font-bold text-[#6f544b] uppercase tracking-wider mb-0.5">Location</p>
                    {projectData.venue ? (
                      projectData.venue.split(" | ").map((v, i) => (
                        <div key={i} className="mb-2 last:mb-0">
                          <p className="text-[#461711] font-semibold text-sm sm:text-base">{v}</p>
                          {projectData.venue_url?.split(" | ")[i] && (
                            <a
                              href={projectData.venue_url.split(" | ")[i]}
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
                      <p className="text-[#461711] font-semibold text-sm sm:text-base">{projectData.location || "TBD"}</p>
                    )}
                  </div>
                </div>

                {projectData.meetingPoint && (
                  <div className="flex items-start gap-3.5">
                    <div className="p-2.5 bg-[#f5efe2] text-[#ff7612] rounded-xl flex-shrink-0 border border-[#eadfce]">
                      <FaUsers size={16} />
                    </div>
                    <div>
                      <p className="text-[11px] font-bold text-[#6f544b] uppercase tracking-wider mb-0.5">Meeting Point</p>
                      <p className="text-[#461711] font-medium text-sm leading-relaxed">{projectData.meetingPoint}</p>
                    </div>
                  </div>
                )}
                
                {projectData.is_food_available && (
                  <div className="flex items-center gap-2.5 px-3.5 py-2.5 bg-green-50 border border-green-200 rounded-xl">
                    <FaUtensils className="text-green-600" size={14} />
                    <span className="font-bold text-green-700 text-xs uppercase tracking-wider">Food Provided</span>
                  </div>
                )}
              </div>

              {/* Registration Occurrences */}
              <div className="border-t border-[#f0e7d8] pt-5">
                <div className="flex justify-between items-center mb-3.5">
                  <h3 className="font-bold text-[#461711] text-sm">Select Dates ({occurrences.length})</h3>
                  {registeredCount > 0 && (
                    <span className="text-xs font-semibold text-green-700 bg-green-50 border border-green-200 px-2.5 py-0.5 rounded-full">
                      Registered for {registeredCount}
                    </span>
                  )}
                </div>

                <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                  {occurrences.map((occ, idx) => {
                    const isOccRegistered = userRegistrations.includes(occ.eventID);
                    const occCalUrl = buildGoogleCalUrl(occ);
                    return (
                      <div
                        key={occ.eventID}
                        className={`flex items-center justify-between p-3 rounded-xl border transition ${
                          isOccRegistered ? "border-green-200 bg-green-50/40 shadow-sm" : "border-[#eadfce] bg-[#fdfbf5] hover:bg-[#f5efe2]/60"
                        }`}
                      >
                        <label className="flex items-center gap-3 cursor-pointer select-none flex-1 min-w-0">
                          <input
                            type="checkbox"
                            checked={isOccRegistered}
                            disabled={registeringEventId === occ.eventID || occ.status === "cancelled"}
                            onChange={() => handleRegisterAsVolunteer(occ)}
                            className="w-5 h-5 accent-[#ff7612] cursor-pointer rounded border-gray-300 shrink-0"
                          />
                          <div className="flex flex-col min-w-0">
                            <span className="font-semibold text-sm text-[#461711] flex flex-wrap items-center gap-1.5">
                              <span>Day {idx + 1}: {new Date(occ.fromDateTime).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", weekday: "short" })}</span>
                              {occ.status && occ.status !== "published" && (
                                <span
                                  className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                                    occ.status === "postponed"
                                      ? "bg-yellow-100 text-yellow-700 border border-yellow-200"
                                      : occ.status === "cancelled"
                                        ? "bg-red-100 text-red-600 border border-red-200"
                                        : "bg-gray-100 text-gray-600 border border-gray-200"
                                  }`}
                                >
                                  {occ.status.charAt(0).toUpperCase() + occ.status.slice(1)}
                                </span>
                              )}
                            </span>
                            <span className="text-xs text-[#6f544b] mt-0.5 flex items-center gap-1">
                              <FaClock size={10} className="text-[#ff7612]" />
                              {new Date(occ.fromDateTime).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} – {occ.toDateTime ? new Date(occ.toDateTime).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : 'TBD'}
                            </span>
                          </div>
                        </label>
                        <div className="flex items-center gap-2 shrink-0 ml-2">
                          {occCalUrl && (
                            <a
                              href={occCalUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              title={`Add Day ${idx + 1} to Google Calendar`}
                              aria-label={`Add Day ${idx + 1} to Google Calendar`}
                              className="p-2 rounded-lg bg-white border border-[#eadfce] text-[#ff7612] hover:bg-[#ff7612] hover:text-white transition"
                            >
                              <FaCalendarAlt size={12} />
                            </a>
                          )}
                          {registeringEventId === occ.eventID && (
                            <FaSpinner className="animate-spin text-[#ff7612]" size={14} />
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {nextGoogleCalUrl && (
                  <a
                    href={nextGoogleCalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-4 inline-flex items-center justify-center gap-2 w-full py-2.5 rounded-xl border border-[#eadfce] bg-[#fdfbf5] hover:bg-[#f5efe2] text-xs font-semibold text-[#461711] transition"
                  >
                    <FaCalendarAlt size={12} className="text-[#ff7612]" />
                    Add Next Session to Google Calendar
                  </a>
                )}
              </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProjectDetailsPage;
