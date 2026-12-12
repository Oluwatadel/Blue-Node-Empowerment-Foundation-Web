import { useEffect, useMemo, useState } from "react";
import {
  EVENTS_STORAGE_KEY,
  PROGRAMS_STORAGE_KEY,
  PORTFOLIOS_STORAGE_KEY,
  SOCIAL_LINKS_STORAGE_KEY,
  USERS_STORAGE_KEY
} from "./content/siteContent.js";
import { defaultVolunteerCardTemplates } from "./content/volunteerCardTemplates.js";
import {
  createAdminSession,
  createMessage,
  createVolunteer,
  deleteMessage,
  deleteVolunteer,
  endAdminSession,
  fetchAdminSession,
  fetchMessages,
  fetchSiteContent,
  fetchVolunteers,
  fetchVolunteerCardTemplates,
  deleteVolunteerCardTemplate,
  saveSiteContent,
  saveVolunteerCardTemplate,
  updateMessage,
  updateVolunteer,
  updateVolunteerStatus
} from "./lib/contentApi.js";
import {
  getActiveNavRoute,
  getCardsPerView,
  getRouteFromPath,
  getSelectedEvent,
  getImminentEvents,
  isUpcomingEvent,
  getSelectedProgram,
  navigateTo,
  readStoredEvents,
  readStoredPrograms,
  readStoredPortfolios,
  readStoredUsers,
  readStoredSocialLinks,
  normalizePortfolioCategories,
  normalizeUserEntries
} from "./lib/siteUtils.js";
import { SiteHeader, SocialFooter } from "./components/layout.jsx";
import { SiteLoadingScreen } from "./components/shared.jsx";
import { ChatWidget } from "./components/chatbot.jsx";
import { AdminDashboard, AdminLogin } from "./components/admin.jsx";
import {
  AboutPage,
  ContactPage,
  EventDetailPage,
  EventsPage,
  EventAlertBanner,
  HomePage,
  ImpactPage,
  ProgramGallery,
  ProgramsPage,
  TeamPage,
  SocialsPage,
  VolunteerPage,
  VolunteerIdDownloadPage,
  VolunteerProfilePage
} from "./components/publicPages.jsx";

const TEAM_PAGE_ACCESS_KEY = "bluenode-team-page-access";

export default function App() {
  const [route, setRoute] = useState(() => {
    if (typeof window === "undefined") {
      return "home";
    }

    return getRouteFromPath(window.location.pathname);
  });
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [cardsPerView, setCardsPerView] = useState(() => {
    if (typeof window === "undefined") {
      return 3;
    }

    return getCardsPerView(window.innerWidth);
  });
  const [currentSlide, setCurrentSlide] = useState(0);
  const [events, setEvents] = useState(() => readStoredEvents());
  const [eventBannerNow, setEventBannerNow] = useState(() => Date.now());
  const [programs, setPrograms] = useState(() => readStoredPrograms());
  const [portfolios, setPortfolios] = useState(() => readStoredPortfolios());
  const [socialLinks, setSocialLinks] = useState(() => readStoredSocialLinks());
  const [users, setUsers] = useState(() => readStoredUsers());
  const [messages, setMessages] = useState([]);
  const [volunteers, setVolunteers] = useState([]);
  const [volunteerCardTemplates, setVolunteerCardTemplates] = useState(defaultVolunteerCardTemplates);
  const [isAdminAuthenticated, setIsAdminAuthenticated] = useState(false);
  const [installPrompt, setInstallPrompt] = useState(null);
  const [showInstallHelp, setShowInstallHelp] = useState(false);
  const [adminError, setAdminError] = useState("");
  const [saveError, setSaveError] = useState("");
  const [editingEvent, setEditingEvent] = useState(null);
  const [contentSource, setContentSource] = useState("local");
  const [isContentReady, setIsContentReady] = useState(false);

  useEffect(() => {
    function captureInstallPrompt(event) {
      event.preventDefault();
      setInstallPrompt(event);
    }
    function clearInstallPrompt() {
      setInstallPrompt(null);
    }
    window.addEventListener("beforeinstallprompt", captureInstallPrompt);
    window.addEventListener("appinstalled", clearInstallPrompt);
    return () => {
      window.removeEventListener("beforeinstallprompt", captureInstallPrompt);
      window.removeEventListener("appinstalled", clearInstallPrompt);
    };
  }, []);

  async function handleInstallAdminApp() {
    if (!installPrompt) {
      setShowInstallHelp((current) => !current);
      return;
    }
    await installPrompt.prompt();
    await installPrompt.userChoice;
    setInstallPrompt(null);
  }

  const selectedProgram = useMemo(() => getSelectedProgram(window.location.pathname, programs), [programs, route]);
  const selectedEvent = useMemo(() => {
    const selected = getSelectedEvent(window.location.pathname, events);
    return selected && isUpcomingEvent(selected) ? selected : null;
  }, [events, route]);
  const selectedVolunteerToken = route === "volunteer-profile"
    ? decodeURIComponent(window.location.pathname.replace(/^\/(?:member|volunteer)\//, ""))
    : "";
  const selectedVolunteerIdToken = route === "volunteer-id-download"
    ? decodeURIComponent(window.location.pathname.replace(/^\/(?:member-id|volunteer-id)\//, ""))
    : "";
  const activeNavRoute = getActiveNavRoute(route);
  const isAdminRoute = route === "admin";
  const imminentEvents = getImminentEvents(events, eventBannerNow);

  useEffect(() => {
    const timer = window.setInterval(() => setEventBannerNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);
  const isMobile = cardsPerView === 1;

  useEffect(() => {
    let active = true;
    fetchAdminSession()
      .then((session) => { if (active) setIsAdminAuthenticated(session.authenticated === true); })
      .catch(() => { if (active) setIsAdminAuthenticated(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    function handleResize() {
      setCardsPerView(getCardsPerView(window.innerWidth));
      if (window.innerWidth > 1280) {
        setMobileNavOpen(false);
      }
    }

    function handlePathChange() {
      setRoute(getRouteFromPath(window.location.pathname));
      setMobileNavOpen(false);
    }

    function handleDocumentClick(event) {
      if (event.defaultPrevented || event.button !== 0) {
        return;
      }

      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
        return;
      }

      const link = event.target.closest?.("a[href]");
      if (!link || link.target || link.hasAttribute("download")) {
        return;
      }

      const href = link.getAttribute("href");
      if (!href || !href.startsWith("/") || href.startsWith("//")) {
        return;
      }

      event.preventDefault();
      navigateTo(href);
      window.scrollTo({ top: 0 });
    }

    window.addEventListener("resize", handleResize);
    window.addEventListener("popstate", handlePathChange);
    document.addEventListener("click", handleDocumentClick);

    return () => {
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("popstate", handlePathChange);
      document.removeEventListener("click", handleDocumentClick);
    };
  }, []);

  useEffect(() => {
    if (route !== "team") {
      return;
    }

    const canAccessTeamPage = window.sessionStorage.getItem(TEAM_PAGE_ACCESS_KEY) === "true";
    if (!canAccessTeamPage) {
      navigateTo("/");
      setRoute("home");
    }
  }, [route]);

  useEffect(() => {
    let active = true;

    async function loadContent() {
      try {
        const content = await fetchSiteContent();

        if (!active) {
          return;
        }

        setEvents(Array.isArray(content.events) ? content.events : []);
        setPrograms(Array.isArray(content.programs) ? content.programs : []);
        const nextPortfolios = normalizePortfolioCategories(content.portfolios);
        setPortfolios(nextPortfolios);
        setSocialLinks(Array.isArray(content.socialLinks) ? content.socialLinks : []);
        setUsers(normalizeUserEntries(content.users, nextPortfolios));
        setContentSource("api");
      } catch {
        if (!active) {
          return;
        }

        setEvents([]);
        setPrograms(readStoredPrograms());
        setPortfolios(readStoredPortfolios());
        setSocialLinks(readStoredSocialLinks());
        setUsers(readStoredUsers());
        setContentSource("local");
      } finally {
        if (active) {
          setIsContentReady(true);
        }
      }
    }

    loadContent();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;

    async function loadMessages() {
      if (!isAdminAuthenticated) {
        setMessages([]);
        return;
      }
      try {
        const content = await fetchMessages();
        if (!active) {
          return;
        }

        setMessages(Array.isArray(content.messages) ? content.messages : []);
      } catch {
        if (active) {
          setMessages([]);
        }
      }
    }

    loadMessages();

    return () => {
      active = false;
    };
  }, [isAdminAuthenticated]);

  useEffect(() => {
    let active = true;

    async function loadVolunteers() {
      if (!isAdminAuthenticated) {
        setVolunteers([]);
        return;
      }
      try {
        const [content, templatesContent] = await Promise.all([
          fetchVolunteers(),
          fetchVolunteerCardTemplates().catch(() => null)
        ]);
        if (!active) {
          return;
        }

        setVolunteers(Array.isArray(content.volunteers) ? content.volunteers : []);
        if (Array.isArray(templatesContent?.templates) && templatesContent.templates.length) {
          setVolunteerCardTemplates(templatesContent.templates);
        }
      } catch {
        if (active) {
          setVolunteers([]);
        }
      }
    }

    loadVolunteers();

    return () => {
      active = false;
    };
  }, [isAdminAuthenticated]);

  useEffect(() => {
    if (!isContentReady) {
      return;
    }

    window.localStorage.setItem(EVENTS_STORAGE_KEY, JSON.stringify(events));
    window.localStorage.setItem(PROGRAMS_STORAGE_KEY, JSON.stringify(programs));
    window.localStorage.setItem(PORTFOLIOS_STORAGE_KEY, JSON.stringify(portfolios));
    window.localStorage.setItem(SOCIAL_LINKS_STORAGE_KEY, JSON.stringify(socialLinks));
    window.localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(users));
  }, [events, programs, portfolios, socialLinks, users, isContentReady]);

  async function persistContent(nextContent) {
    try {
      await saveSiteContent(nextContent);
      setContentSource("api");
      setSaveError("");
      return true;
    } catch (error) {
      console.error("Failed to save site content:", error);
      setSaveError(
        "We could not save your changes right now. Please try again in a moment."
      );
      return false;
    }
  }

  const maxSlide = Math.max(0, programs.length - cardsPerView);

  useEffect(() => {
    setCurrentSlide((prev) => Math.min(prev, maxSlide));
  }, [maxSlide]);

  useEffect(() => {
    if (route !== "programs" || maxSlide === 0) {
      return undefined;
    }

    const timer = window.setInterval(() => {
      setCurrentSlide((prev) => (prev >= maxSlide ? 0 : prev + 1));
    }, 4500);

    return () => window.clearInterval(timer);
  }, [maxSlide, route]);

  function goToSlide(index) {
    setCurrentSlide(index);
  }

  function showPrevious() {
    setCurrentSlide((prev) => (prev <= 0 ? maxSlide : prev - 1));
  }

  function showNext() {
    setCurrentSlide((prev) => (prev >= maxSlide ? 0 : prev + 1));
  }

  function toggleMobileNav() {
    setMobileNavOpen((open) => !open);
  }

  function openTeamPage() {
    window.sessionStorage.setItem(TEAM_PAGE_ACCESS_KEY, "true");
    navigateTo("/team");
  }

  async function handleAdminLogin(credentials) {
    try {
      await createAdminSession(credentials);
      setIsAdminAuthenticated(true);
      setAdminError("");
    } catch (error) {
      setAdminError(error instanceof Error ? error.message : "Admin sign-in failed.");
    }
  }

  async function handleAdminLogout() {
    await endAdminSession().catch(() => {});
    setIsAdminAuthenticated(false);
    setEditingEvent(null);
  }

  async function handleSaveEvent(event) {
    const nextEvents = events.some((item) => item.id === event.id)
      ? events.map((item) => (item.id === event.id ? event : item))
      : [...events, event];

    setEvents(nextEvents);
    return persistContent({
      events: nextEvents,
      programs,
      portfolios,
      socialLinks,
      users
    });
  }

  async function handleDeleteEvent(eventId) {
    const nextEvents = events.filter((item) => item.id !== eventId);

    setEvents(nextEvents);
    return persistContent({
      events: nextEvents,
      programs,
      portfolios,
      socialLinks,
      users
    });
  }

  async function handleSaveProgram(program) {
    const nextPrograms = programs.some((item) => (item.id || item.slug) === (program.id || program.slug))
      ? programs.map((item) => ((item.id || item.slug) === (program.id || program.slug) ? program : item))
      : [...programs, program];

    setPrograms(nextPrograms);
    return persistContent({
      events,
      programs: nextPrograms,
      portfolios,
      socialLinks,
      users
    });
  }

  async function handleDeleteProgram(programId) {
    const nextPrograms = programs.filter((item) => (item.id || item.slug) !== programId);

    setPrograms(nextPrograms);
    return persistContent({
      events,
      programs: nextPrograms,
      portfolios,
      socialLinks,
      users
    });
  }

  async function handleSaveSocialLink(link) {
    const nextSocialLinks = socialLinks.some((item) => item.id === link.id)
      ? socialLinks.map((item) => (item.id === link.id ? link : item))
      : [...socialLinks, link];

    setSocialLinks(nextSocialLinks);
    return persistContent({
      events,
      programs,
      portfolios,
      socialLinks: nextSocialLinks,
      users
    });
  }

  async function handleDeleteSocialLink(linkId) {
    const nextSocialLinks = socialLinks.filter((item) => item.id !== linkId);

    setSocialLinks(nextSocialLinks);
    return persistContent({
      events,
      programs,
      portfolios,
      socialLinks: nextSocialLinks,
      users
    });
  }

  async function handleSaveUser(userEntry) {
    const nextUsers = users.some((item) => (item.id || item.user?.name) === (userEntry.id || userEntry.user?.name))
      ? users.map((item) => ((item.id || item.user?.name) === (userEntry.id || userEntry.user?.name) ? userEntry : item))
      : [...users, userEntry];

    setUsers(nextUsers);
    return persistContent({
      events,
      programs,
      portfolios,
      socialLinks,
      users: nextUsers
    });
  }

  async function handleDeleteUser(userId) {
    const nextUsers = users.filter((item) => (item.id || item.user?.name) !== userId);

    setUsers(nextUsers);
    return persistContent({
      events,
      programs,
      portfolios,
      socialLinks,
      users: nextUsers
    });
  }

  async function handleReorderUsers(nextUsers) {
    setUsers(nextUsers);
    return persistContent({
      events,
      programs,
      portfolios,
      socialLinks,
      users: nextUsers
    });
  }

  async function handleSavePortfolio(portfolioEntry) {
    const nextPortfolios = portfolios.some((item) => item.id === portfolioEntry.id)
      ? portfolios.map((item) => (item.id === portfolioEntry.id ? portfolioEntry : item))
      : [...portfolios, portfolioEntry];

    const normalizedPortfolios = normalizePortfolioCategories(nextPortfolios);
    setPortfolios(normalizedPortfolios);
    return persistContent({
      events,
      programs,
      portfolios: normalizedPortfolios,
      socialLinks,
      users
    });
  }

  async function handleReorderPortfolios(nextPortfolios) {
    const normalizedPortfolios = normalizePortfolioCategories(nextPortfolios);
    setPortfolios(normalizedPortfolios);

    return persistContent({
      events,
      programs,
      portfolios: normalizedPortfolios,
      socialLinks,
      users
    });
  }

  async function handleDeletePortfolio(portfolioId) {
    if (portfolios.length <= 1) {
      return false;
    }

    const remainingPortfolios = portfolios.filter((item) => item.id !== portfolioId);
    const normalizedPortfolios = normalizePortfolioCategories(remainingPortfolios);
    const fallbackPortfolio = normalizedPortfolios[0];
    const nextUsers = users.map((entry) => {
      const user = entry.user ?? entry;
      if ((user.portfolioId || "") !== portfolioId) {
        return entry;
      }

      return {
        ...entry,
        user: {
          ...user,
          portfolioId: fallbackPortfolio?.id || "",
          portfolio: fallbackPortfolio?.label || user.portfolio
        }
      };
    });

    setPortfolios(normalizedPortfolios);
    setUsers(nextUsers);
    return persistContent({
      events,
      programs,
      portfolios: normalizedPortfolios,
      socialLinks,
      users: nextUsers
    });
  }

  async function handleSubmitMessage(message) {
    const created = await createMessage(message);
    const nextMessage = created.message;

    if (nextMessage) {
      setMessages((current) => [nextMessage, ...current.filter((item) => item.id !== nextMessage.id)]);
    }

    return nextMessage;
  }

  async function handleUpdateMessage(message) {
    const updated = await updateMessage(message);
    const nextMessage = updated.message;

    if (nextMessage) {
      setMessages((current) => current.map((item) => (item.id === nextMessage.id ? nextMessage : item)));
    } else if (message.status === "deleted") {
      setMessages((current) => current.filter((item) => item.id !== message.id));
    }

    return nextMessage;
  }

  async function handleDeleteMessage(messageId) {
    await deleteMessage(messageId);
    setMessages((current) => current.filter((item) => item.id !== messageId));
  }

  async function handleSubmitVolunteer(volunteer) {
    const created = await createVolunteer(volunteer);
    const nextVolunteer = created.volunteer;

    if (nextVolunteer) {
      setVolunteers((current) => [nextVolunteer, ...current.filter((item) => item.id !== nextVolunteer.id)]);
    }

    return created;
  }

  async function handleConvertVolunteer(volunteerId) {
    const updated = await updateVolunteerStatus({ id: volunteerId, status: "converted" });
    const nextVolunteer = updated.volunteer;

    if (nextVolunteer) {
      setVolunteers((current) => current.map((item) => (item.id === nextVolunteer.id ? nextVolunteer : item)));
    }

    return nextVolunteer;
  }

  async function handleUpdateVolunteer(volunteer) {
    const updated = await updateVolunteer(volunteer);
    if (updated.volunteer) {
      setVolunteers((current) => current.map((item) => item.id === updated.volunteer.id ? updated.volunteer : item));
    }
    return updated;
  }

  async function handleSaveVolunteerCardTemplate(template) {
    const result = await saveVolunteerCardTemplate(template);
    if (result.template) {
      setVolunteerCardTemplates((current) => {
        const withoutSaved = current.filter((item) => item.id !== result.template.id);
        return [...withoutSaved, result.template].sort((left, right) => left.name.localeCompare(right.name));
      });
    }
    return result;
  }

  async function handleDeleteVolunteerCardTemplate(templateId) {
    const result = await deleteVolunteerCardTemplate(templateId);
    if (result.deleted) {
      setVolunteerCardTemplates((current) => current.filter((template) => template.id !== templateId));
    }
    return result;
  }

  async function handleDeleteVolunteer(volunteerId) {
    await deleteVolunteer(volunteerId);
    setVolunteers((current) => current.filter((item) => item.id !== volunteerId));
  }

  function renderPage() {
    if (route === "program-gallery" && selectedProgram) {
      return <ProgramGallery program={selectedProgram} />;
    }

    if (route === "event-detail" && selectedEvent) {
      return <EventDetailPage event={selectedEvent} />;
    }

    if (route === "volunteer-profile") {
      return <VolunteerProfilePage profileToken={selectedVolunteerToken} />;
    }

    if (route === "volunteer-id-download") {
      return <VolunteerIdDownloadPage downloadToken={selectedVolunteerIdToken} />;
    }

    if (route === "admin") {
      return isAdminAuthenticated ? (
        <AdminDashboard
          installPrompt={installPrompt}
          showInstallHelp={showInstallHelp}
          onInstallApp={handleInstallAdminApp}
          events={events}
          programs={programs}
          socialLinks={socialLinks}
          users={users}
          onLogout={handleAdminLogout}
          onSaveEvent={handleSaveEvent}
          onEditEvent={setEditingEvent}
          onDeleteEvent={handleDeleteEvent}
          onSaveProgram={handleSaveProgram}
          onDeleteProgram={handleDeleteProgram}
          onSaveSocialLink={handleSaveSocialLink}
          onDeleteSocialLink={handleDeleteSocialLink}
          onSaveUser={handleSaveUser}
          onDeleteUser={handleDeleteUser}
          onReorderUsers={handleReorderUsers}
          portfolios={portfolios}
          onSavePortfolio={handleSavePortfolio}
          onDeletePortfolio={handleDeletePortfolio}
          onReorderPortfolios={handleReorderPortfolios}
          messages={messages}
          onUpdateMessage={handleUpdateMessage}
          onDeleteMessage={handleDeleteMessage}
          volunteers={volunteers}
          volunteerCardTemplates={volunteerCardTemplates}
          onSaveVolunteerCardTemplate={handleSaveVolunteerCardTemplate}
          onDeleteVolunteerCardTemplate={handleDeleteVolunteerCardTemplate}
          onConvertVolunteer={handleConvertVolunteer}
          onUpdateVolunteer={handleUpdateVolunteer}
          onDeleteVolunteer={handleDeleteVolunteer}
          editingEvent={editingEvent}
          setEditingEvent={setEditingEvent}
          saveError={saveError}
        />
      ) : (
        <AdminLogin
          onLogin={handleAdminLogin}
          error={adminError}
          installPrompt={installPrompt}
          showInstallHelp={showInstallHelp}
          onInstallApp={handleInstallAdminApp}
        />
      );
    }

    switch (route) {
      case "about":
        return <AboutPage users={users} portfolios={portfolios} />;
      case "team":
        return <TeamPage users={users} portfolios={portfolios} />;
      case "programs":
        return (
          <ProgramsPage
            programs={programs}
            cardsPerView={cardsPerView}
            currentSlide={currentSlide}
            maxSlide={maxSlide}
            goToSlide={goToSlide}
            showPrevious={showPrevious}
            showNext={showNext}
          />
        );
      case "events":
        return <EventsPage events={events} />;
      case "impact":
        return <ImpactPage />;
      case "contact":
        return <ContactPage onSubmitMessage={handleSubmitMessage} />;
      case "volunteer":
        return <VolunteerPage onSubmitVolunteer={handleSubmitVolunteer} />;
      case "socials":
        return <SocialsPage socialLinks={socialLinks} />;
      case "home":
      default:
        return <HomePage events={events} programs={programs} users={users} portfolios={portfolios} isMobile={isMobile} onOpenTeamPage={openTeamPage} />;
    }
  }

  if (!isContentReady && !isAdminRoute) {
    return <SiteLoadingScreen />;
  }

  return (
    <div className={`page page-${route} ${isAdminRoute ? "page-admin" : "page-public"}`}>
      <SiteHeader
        activeNavRoute={activeNavRoute}
        mobileNavOpen={mobileNavOpen}
        onToggleMobileNav={toggleMobileNav}
        isAdminRoute={isAdminRoute}
      />
      {isAdminRoute || !imminentEvents.length ? null : <EventAlertBanner events={imminentEvents} />}
      {renderPage()}
      {isAdminRoute ? null : <SocialFooter socialLinks={socialLinks} />}
      {isAdminRoute ? null : <ChatWidget programs={programs} events={events} socialLinks={socialLinks} />}
    </div>
  );
}
