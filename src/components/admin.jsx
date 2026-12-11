import { useEffect, useMemo, useRef, useState } from "react";
import {
  formatEventDate,
  getPortfolioCategoryByIdOrLabel,
  normalizePortfolioCategories,
  normalizePortfolioValue,
  normalizeTeamDisplayOrder,
  sortPortfolioCategories,
  sortTeamEntries,
  slugify
} from "../lib/siteUtils.js";
import { careerOptions, defaultPortfolioCategories, socialIconOptions } from "../content/siteContent.js";
import { defaultVolunteerCardTemplates } from "../content/volunteerCardTemplates.js";
import { ManagedImage, VolunteerIdCardSet } from "./shared.jsx";
import { fetchMemberCards, updateMemberCard, uploadFounderSignature } from "../lib/contentApi.js";

function ModalShell({ title, subtitle, onClose, children, footer }) {
  return (
    <div className="admin-modal-overlay" role="presentation" onClick={onClose}>
      <div className="admin-modal" role="dialog" aria-modal="true" onClick={(event) => event.stopPropagation()}>
        <div className="admin-modal-header">
          <div>
            <p className="admin-card-label">{subtitle}</p>
            <h3>{title}</h3>
          </div>
          <button type="button" className="admin-modal-close" onClick={onClose} aria-label="Close modal">
            ×
          </button>
        </div>
        {children}
        <div className="admin-modal-footer">{footer}</div>
      </div>
    </div>
  );
}

function TableCard({ title, subtitle, createLabel, onCreate, columns, children, tableClassName = "", headerActions = null }) {
  return (
    <article className="admin-content-card admin-table-card">
      <div className="admin-section-head">
        <div>
          <p className="admin-card-label">{subtitle}</p>
          <h3>{title}</h3>
        </div>
        <div className="admin-section-head-actions">
          {headerActions}
          {createLabel && onCreate ? (
            <button type="button" className="btn secondary" onClick={onCreate}>
              {createLabel}
            </button>
          ) : null}
        </div>
      </div>
      <div className="admin-table-wrap">
        <table className={tableClassName ? `admin-table ${tableClassName}` : "admin-table"}>
          <thead>
            <tr>
              {columns.map((column) => (
                <th key={column}>{column}</th>
              ))}
            </tr>
          </thead>
          <tbody>{children}</tbody>
        </table>
      </div>
    </article>
  );
}

function normalizeGalleryImageIds(value) {
  if (Array.isArray(value)) {
    return value.map((item) => String(item || "").trim()).filter(Boolean);
  }

  if (typeof value === "string") {
    return value
      .split(/\r?\n|,/)
      .map((item) => item.trim())
      .filter(Boolean);
  }

  return [];
}

function getEditableGalleryImageIds(value) {
  const galleryImageIds = normalizeGalleryImageIds(value);
  return galleryImageIds.length > 0 ? galleryImageIds : [""];
}

const adminIconPaths = {
  overview: ["M3 10.5 12 3l9 7.5V21H3z", "M9 21v-6h6v6"],
  analytics: ["M4 19V5M4 19h16", "M8 16v-4M12 16V8M16 16v-7"],
  events: ["M7 3v4M17 3v4M4 9h16M5 5h14a1 1 0 0 1 1 1v13H4V6a1 1 0 0 1 1-1z", "m8 13 2 2 5-5"],
  programs: ["M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"],
  gallery: ["M4 4h16v16H4z", "m5 16 4-4 3 3 3-5 4 6", "M9 9h.01"],
  users: ["M16 20v-1.5a4.5 4.5 0 0 0-4.5-4.5h-3A4.5 4.5 0 0 0 4 18.5V20z", "M10 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z", "M16 4.3a3.5 3.5 0 0 1 0 6.8M19 20v-1.5a4.5 4.5 0 0 0-3-4.25"],
  portfolios: ["m12 3 9 5-9 5-9-5z", "m3 12 9 5 9-5", "m3 16 9 5 9-5"],
  messages: ["M4 5h16v12H9l-5 4z", "M8 9h8M8 13h5"],
  volunteers: ["M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z", "M4 21a8 8 0 0 1 16 0", "m16 10 2 2 4-4"],
  socials: ["M10 13a5 5 0 0 0 7.5.5l2-2a5 5 0 0 0-7.1-7.1l-1.1 1.1", "M14 11a5 5 0 0 0-7.5-.5l-2 2a5 5 0 0 0 7.1 7.1l1.1-1.1"],
  templates: ["M4 5h16v14H4z", "M8 9h8M8 12h8M8 15h4"]
};

function AdminSectionIcon({ name }) {
  return (
    <svg className="admin-nav-icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      {(adminIconPaths[name] || adminIconPaths.overview).map((path) => <path d={path} key={path} />)}
    </svg>
  );
}

export function AdminLogin({ onLogin, error, installPrompt, showInstallHelp, onInstallApp }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  function handleSubmit(event) {
    event.preventDefault();
    onLogin({ username, password });
  }

  return (
    <main className="page-main admin-login-page">
      <section className="admin-login-stage">
        <div className="admin-login-shell">
          <div className="admin-login-panel admin-login-copy">
            <div className="admin-login-brand-row">
              <img src="/assets/images/logo.PNG" alt="Blue Node Foundation" className="admin-login-brand-mark" />
              <span className="admin-login-brand-pill">Secure access</span>
            </div>
            <p className="section-kicker admin-login-kicker">Admin dashboard</p>
            <h2>Sign in to manage the Blue Node website.</h2>
            <p className="page-intro">
              Access the content management area to publish events, update timelines, and keep the Blue Node website accurate.
            </p>

            <div className="admin-login-install-wrap">
              <button type="button" className="admin-login-install" onClick={onInstallApp}>
                {installPrompt ? "Install admin app" : "How to install admin app"}
              </button>
              {showInstallHelp ? (
                <p className="admin-login-install-help" role="status">
                  On iPhone or iPad, open this page in Safari, tap Share, choose <strong>Add to Home Screen</strong>, then tap <strong>Add</strong>. On other devices, use the browser menu and choose <strong>Install app</strong> or <strong>Add to Home Screen</strong>.
                </p>
              ) : null}
            </div>

            <div className="admin-login-highlights" aria-hidden="true">
              <span>Events</span>
              <span>Programs</span>
              <span>Users</span>
              <span>Social links</span>
            </div>

            <form className="admin-login-form" onSubmit={handleSubmit}>
              <label className="admin-login-field">
                <span className="admin-login-field-shell">
                  <span className="admin-login-field-icon" aria-hidden="true" />
                  <input
                    aria-label="Username"
                    placeholder="Username"
                    value={username}
                    onChange={(event) => setUsername(event.target.value)}
                  />
                </span>
              </label>
              <label className="admin-login-field">
                <span className="admin-login-field-shell">
                  <span className="admin-login-field-icon admin-login-field-icon-lock" aria-hidden="true" />
                  <input
                    aria-label="Password"
                    type={showPassword ? "text" : "password"}
                    placeholder="Password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                  />
                  <button
                    type="button"
                    className="admin-login-visibility-toggle"
                    onClick={() => setShowPassword((current) => !current)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? "Hide" : "Show"}
                  </button>
                </span>
              </label>
              <p className="admin-login-help">Forgot password?</p>
              {error ? <p className="admin-error">{error}</p> : null}
              <button type="submit" className="admin-login-submit">
                Sign in
              </button>
              <p className="admin-login-note">Need access? Contact the website administrator.</p>
            </form>
          </div>

          <div className="admin-login-art" aria-hidden="true">
            <div className="admin-login-art-glow" />
            <div className="admin-login-aside-card admin-login-aside-card-primary">
              <p className="admin-login-aside-label">Workspace</p>
              <h3>Content operations</h3>
              <p>
                Manage public updates from one place with a calm, focused workflow built for the Blue Node team.
              </p>
            </div>
            <div className="admin-login-metrics">
              <div className="admin-login-aside-card">
                <p className="admin-login-aside-label">Publishing</p>
                <strong>Events and countdowns</strong>
              </div>
              <div className="admin-login-aside-card">
                <p className="admin-login-aside-label">Access</p>
                <strong>Restricted to administrators</strong>
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}

export function AdminDashboard({
  events,
  programs,
  portfolios,
  socialLinks,
  users,
  messages,
  volunteers,
  volunteerCardTemplates = defaultVolunteerCardTemplates,
  onLogout,
  onSaveEvent,
  onEditEvent,
  onDeleteEvent,
  onSaveProgram,
  onDeleteProgram,
  onSaveSocialLink,
  onDeleteSocialLink,
  onSaveUser,
  onDeleteUser,
  onReorderUsers,
  onSavePortfolio,
  onDeletePortfolio,
  onReorderPortfolios,
  onUpdateMessage,
  onDeleteMessage,
  onConvertVolunteer,
  onUpdateVolunteer,
  onDeleteVolunteer,
  onSaveVolunteerCardTemplate,
  onDeleteVolunteerCardTemplate,
  editingEvent,
  setEditingEvent,
  saveError,
  installPrompt,
  onInstallApp,
  showInstallHelp = false
}) {
  const emptyEventForm = {
    id: "",
    title: "",
    location: "",
    dateTime: "",
    description: "",
    flyerImage: "",
    bannerEnabled: true,
    bannerMessage: "",
    bannerInfo: "",
    bannerCtaLabel: "",
    bannerCtaUrl: "",
    bannerDaysBefore: 15
  };
  const emptyProgramForm = {
    id: "",
    slug: "",
    title: "",
    body: "",
    imageId: "",
    galleryImageIds: ["", ""]
  };
  const portfolioChoices = sortPortfolioCategories(
    normalizePortfolioCategories(portfolios?.length ? portfolios : defaultPortfolioCategories)
  );
  const emptyUserForm = {
    id: "",
    name: "",
    portfolioId: portfolioChoices[0]?.id || "",
    displayOrder: "",
    imageUrl: "",
    phoneNumber: "",
    email: "",
    career: careerOptions[0],
    careerOther: ""
  };
  const emptyPortfolioForm = {
    id: "",
    label: "",
    displayOrder: ""
  };
  const emptySocialForm = {
    id: "",
    name: "",
    href: "",
    icon: socialIconOptions[0],
    handle: "",
    description: ""
  };

  const [activeSection, setActiveSection] = useState("overview");
  const [eventFormState, setEventFormState] = useState(emptyEventForm);
  const [programFormState, setProgramFormState] = useState(emptyProgramForm);
  const [userFormState, setUserFormState] = useState(emptyUserForm);
  const [portfolioFormState, setPortfolioFormState] = useState(emptyPortfolioForm);
  const [socialFormState, setSocialFormState] = useState(emptySocialForm);
  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [programModalOpen, setProgramModalOpen] = useState(false);
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [portfolioModalOpen, setPortfolioModalOpen] = useState(false);
  const [socialModalOpen, setSocialModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [editingProgram, setEditingProgram] = useState(null);
  const [editingUser, setEditingUser] = useState(null);
  const [convertingVolunteer, setConvertingVolunteer] = useState(null);
  const [editingVolunteer, setEditingVolunteer] = useState(null);
  const [volunteerFormState, setVolunteerFormState] = useState({ volunteerCode: "", position: "", status: "pending", cardTemplate: "classic", about: "", occupation: "", birthDay: "", birthMonth: "", birthYear: "", address: "", socialLinks: {} });
  const [volunteerNotice, setVolunteerNotice] = useState("");
  const [volunteerModalOpen, setVolunteerModalOpen] = useState(false);
  const [volunteerLinkCopied, setVolunteerLinkCopied] = useState(false);
  const [volunteerSearch, setVolunteerSearch] = useState("");
  const [volunteerStatusFilter, setVolunteerStatusFilter] = useState("all");
  const [volunteerPage, setVolunteerPage] = useState(1);
  const [idManagementSearch, setIdManagementSearch] = useState("");
  const [idManagementFilter, setIdManagementFilter] = useState("all");
  const [idManagementPage, setIdManagementPage] = useState(1);
  const [idManagementBusyId, setIdManagementBusyId] = useState("");
  const [idManagementNotices, setIdManagementNotices] = useState({});
  const [idCardMembers, setIdCardMembers] = useState([]);
  const [idManagementCodeDrafts, setIdManagementCodeDrafts] = useState({});
  const [idCardLoadError, setIdCardLoadError] = useState("");
  const [cardTemplateForm, setCardTemplateForm] = useState(defaultVolunteerCardTemplates[0]);
  const [editingCardTemplateId, setEditingCardTemplateId] = useState("");
  const [cardTemplateNotice, setCardTemplateNotice] = useState("");
  const [isSavingCardTemplate, setIsSavingCardTemplate] = useState(false);
  const [isUploadingFounderSignature, setIsUploadingFounderSignature] = useState(false);
  const [editingPortfolio, setEditingPortfolio] = useState(null);
  const [editingSocialLink, setEditingSocialLink] = useState(null);
  const [galleryEditorProgram, setGalleryEditorProgram] = useState(null);
  const [galleryEditorState, setGalleryEditorState] = useState(null);
  const [galleryAddDraft, setGalleryAddDraft] = useState("");
  const [galleryModalOpen, setGalleryModalOpen] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const [pendingUserOrder, setPendingUserOrder] = useState(null);
  const [isSavingUserOrder, setIsSavingUserOrder] = useState(false);
  const [userSaveMessage, setUserSaveMessage] = useState("");
  const [pendingPortfolioOrder, setPendingPortfolioOrder] = useState(null);
  const [isSavingPortfolioOrder, setIsSavingPortfolioOrder] = useState(false);
  const [portfolioSaveMessage, setPortfolioSaveMessage] = useState("");
  const profileMenuRef = useRef(null);

  useEffect(() => {
    let active = true;
    fetchMemberCards()
      .then((result) => {
        if (active) {
          setIdCardMembers(Array.isArray(result.members) ? result.members : []);
          setIdCardLoadError("");
        }
      })
      .catch((error) => {
        if (active) setIdCardLoadError(error instanceof Error ? error.message : "Could not load member cards.");
      });
    return () => { active = false; };
  }, [volunteers, users]);

  useEffect(() => {
    if (!userSaveMessage) {
      return undefined;
    }

    const timer = window.setTimeout(() => setUserSaveMessage(""), 4000);
    return () => window.clearTimeout(timer);
  }, [userSaveMessage]);

  useEffect(() => {
    if (!portfolioSaveMessage) {
      return undefined;
    }

    const timer = window.setTimeout(() => setPortfolioSaveMessage(""), 4000);
    return () => window.clearTimeout(timer);
  }, [portfolioSaveMessage]);

  useEffect(() => {
    setPendingPortfolioOrder(null);
  }, [portfolios]);

  useEffect(() => {
    setPendingUserOrder(null);
  }, [users]);

  const sortedEvents = useMemo(
    () => [...events].sort((left, right) => new Date(left.dateTime) - new Date(right.dateTime)),
    [events]
  );
  const upcomingCount = sortedEvents.length;
  const nextEvent = sortedEvents[0];
  const sortedMessages = useMemo(
    () =>
      [...(Array.isArray(messages) ? messages : [])].sort(
        (left, right) => {
          const leftPriority = left.status === "read" ? 0 : 1;
          const rightPriority = right.status === "read" ? 0 : 1;

          if (leftPriority !== rightPriority) {
            return leftPriority - rightPriority;
          }

          return new Date(right.createdAt || 0) - new Date(left.createdAt || 0);
        }
      ),
    [messages]
  );
  const unreadMessagesCount = sortedMessages.filter((message) => message.status === "new").length;
  const sortedVolunteers = useMemo(
    () =>
      [...(Array.isArray(volunteers) ? volunteers : [])].sort(
        (left, right) => new Date(right.createdAt || 0) - new Date(left.createdAt || 0)
      ),
    [volunteers]
  );
  const filteredVolunteers = useMemo(() => {
    const query = volunteerSearch.trim().toLowerCase();
    return sortedVolunteers.filter((volunteer) => {
      const matchesStatus = volunteerStatusFilter === "all" || volunteer.status === volunteerStatusFilter;
      const searchable = [volunteer.name, volunteer.email, volunteer.phoneNumber, volunteer.volunteerCode, volunteer.position, volunteer.location]
        .filter(Boolean).join(" ").toLowerCase();
      return matchesStatus && (!query || searchable.includes(query));
    });
  }, [sortedVolunteers, volunteerSearch, volunteerStatusFilter]);
  const volunteerPageSize = 10;
  const volunteerPageCount = Math.max(1, Math.ceil(filteredVolunteers.length / volunteerPageSize));
  const displayedVolunteerPage = Math.min(volunteerPage, volunteerPageCount);
  const paginatedVolunteers = filteredVolunteers.slice(
    (displayedVolunteerPage - 1) * volunteerPageSize,
    displayedVolunteerPage * volunteerPageSize
  );
  const pendingVolunteersCount = sortedVolunteers.filter((volunteer) => volunteer.status === "pending" || volunteer.status === "new").length;
  const portfolioStats = sortPortfolioCategories(pendingPortfolioOrder ?? portfolioChoices).map((portfolio) => ({
    ...portfolio,
    count: users.filter((entry) => {
      const user = entry.user ?? entry;
      return user.portfolioId === portfolio.id || user.portfolio === portfolio.label;
    }).length
  }));
  const monthlyActivity = useMemo(() => {
    const currentMonth = new Date();
    return Array.from({ length: 6 }, (_, index) => {
      const month = new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 5 + index, 1);
      const countForMonth = (items) => items.filter((item) => {
        const createdAt = new Date(item.createdAt);
        return !Number.isNaN(createdAt.getTime()) && createdAt.getFullYear() === month.getFullYear() && createdAt.getMonth() === month.getMonth();
      }).length;
      return {
        label: new Intl.DateTimeFormat(undefined, { month: "short" }).format(month),
        messages: countForMonth(sortedMessages),
        volunteers: countForMonth(sortedVolunteers)
      };
    });
  }, [sortedMessages, sortedVolunteers]);
  const activeVolunteersCount = sortedVolunteers.filter((volunteer) => volunteer.status === "active").length;
  const idManagedMembers = useMemo(() => {
    const query = idManagementSearch.trim().toLowerCase();
    return idCardMembers.filter((member) => {
      const issued = Boolean(member.idIssuedAt);
      if (idManagementFilter === "issued" && !issued) return false;
      if (idManagementFilter === "not-issued" && issued) return false;
      if (idManagementFilter === "active" && member.status !== "active") return false;
      if (idManagementFilter === "inactive" && member.status === "active") return false;
      return !query || [member.name, member.email, member.volunteerCode, member.position]
        .some((value) => String(value || "").toLowerCase().includes(query));
    });
  }, [idCardMembers, idManagementSearch, idManagementFilter]);
  const idManagementPageSize = 10;
  const idManagementPageCount = Math.max(1, Math.ceil(idManagedMembers.length / idManagementPageSize));
  const displayedIdManagementPage = Math.min(idManagementPage, idManagementPageCount);
  const paginatedIdManagedMembers = idManagedMembers.slice(
    (displayedIdManagementPage - 1) * idManagementPageSize,
    displayedIdManagementPage * idManagementPageSize
  );
  const adminSections = [
    { id: "overview", label: "Overview", icon: "overview" },
    { id: "analytics", label: "Analytics", icon: "analytics" },
    { id: "events", label: "Events", icon: "events" },
    { id: "programs", label: "Programs", icon: "programs" },
    { id: "gallery", label: "Gallery content", icon: "gallery" },
    { id: "users", label: "User management", icon: "users" },
    { id: "portfolios", label: "Portfolio management", icon: "portfolios" },
    { id: "messages", label: "Messages", icon: "messages", badge: unreadMessagesCount > 0 ? unreadMessagesCount : null },
    { id: "volunteers", label: "Volunteers", icon: "volunteers", badge: pendingVolunteersCount > 0 ? pendingVolunteersCount : null },
    { id: "id-management", label: "ID card management", icon: "templates" },
    { id: "id-templates", label: "ID card templates", icon: "templates" },
    { id: "socials", label: "Social media", icon: "socials" }
  ];

  useEffect(() => {
    if (editingEvent) {
      setEventFormState({
        ...emptyEventForm,
        ...editingEvent
      });
      setEventModalOpen(true);
    }
  }, [editingEvent]);

  useEffect(() => {
    if (editingProgram) {
      setProgramFormState({
        id: editingProgram.id || editingProgram.slug,
        slug: editingProgram.slug,
        title: editingProgram.title,
        body: editingProgram.body,
        imageId: editingProgram.imageId,
        galleryImageIds: getEditableGalleryImageIds(editingProgram.galleryImageIds)
      });
      setProgramModalOpen(true);
    }
  }, [editingProgram]);

  useEffect(() => {
    if (editingUser) {
      const user = editingUser.data ?? editingUser.user ?? editingUser;
      const matchedPortfolio =
        getPortfolioCategoryByIdOrLabel(user.portfolioId || user.portfolio, portfolioChoices) || portfolioChoices[0];
      setUserFormState({
        id: editingUser.id || "",
        name: user.name || "",
        portfolioId: matchedPortfolio?.id || portfolioChoices[0]?.id || "",
        displayOrder: normalizeTeamDisplayOrder(user.displayOrder ?? editingUser.displayOrder, ""),
        imageUrl: user.imageUrl || "",
        phoneNumber: user.phoneNumber || "",
        email: user.email || "",
        career: careerOptions.includes(user.career) ? user.career : "Other",
        careerOther: careerOptions.includes(user.career) ? "" : user.career || ""
      });
      setUserModalOpen(true);
    }
  }, [editingUser]);

  useEffect(() => {
    if (editingPortfolio) {
      setPortfolioFormState({
        id: editingPortfolio.id || "",
        label: editingPortfolio.label || "",
        displayOrder: String(editingPortfolio.displayOrder || "")
      });
      setPortfolioModalOpen(true);
    }
  }, [editingPortfolio]);

  useEffect(() => {
    if (editingSocialLink) {
      setSocialFormState({
        id: editingSocialLink.id,
        name: editingSocialLink.name,
        href: editingSocialLink.href,
        icon: editingSocialLink.icon,
        handle: editingSocialLink.handle || "",
        description: editingSocialLink.description || ""
      });
      setSocialModalOpen(true);
    }
  }, [editingSocialLink]);

  useEffect(() => {
    function handleResize() {
      if (window.innerWidth <= 1100) {
        setIsSidebarCollapsed(false);
      }
      if (window.innerWidth > 1100) {
        setIsSidebarOpen(false);
      }
    }

    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  useEffect(() => {
    function handlePointerDown(event) {
      if (!isProfileMenuOpen) {
        return;
      }

      if (profileMenuRef.current && !profileMenuRef.current.contains(event.target)) {
        setIsProfileMenuOpen(false);
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [isProfileMenuOpen]);

  function resetEventModal() {
    setEventModalOpen(false);
    setEditingEvent(null);
    setEventFormState(emptyEventForm);
  }

  function resetProgramModal() {
    setProgramModalOpen(false);
    setEditingProgram(null);
    setProgramFormState(emptyProgramForm);
  }

  function resetUserModal() {
    setUserModalOpen(false);
    setEditingUser(null);
    setConvertingVolunteer(null);
    setUserFormState(emptyUserForm);
  }

  function resetPortfolioModal() {
    setPortfolioModalOpen(false);
    setEditingPortfolio(null);
    setPortfolioFormState(emptyPortfolioForm);
  }

  function resetSocialModal() {
    setSocialModalOpen(false);
    setEditingSocialLink(null);
    setSocialFormState(emptySocialForm);
  }

  function toggleSidebar() {
    if (window.innerWidth <= 1100) {
      setIsSidebarOpen((current) => !current);
      return;
    }
    setIsSidebarCollapsed((current) => !current);
  }

  function toggleProfileMenu() {
    setIsProfileMenuOpen((current) => !current);
  }

  function handleLogout() {
    setIsProfileMenuOpen(false);
    onLogout();
  }

  function selectSection(sectionId) {
    setActiveSection(sectionId);
    if (window.innerWidth <= 1100) {
      setIsSidebarOpen(false);
    }
  }

  function openEventCreate() {
    setEditingEvent(null);
    setEventFormState(emptyEventForm);
    setEventModalOpen(true);
  }

  function openEventEdit(event) {
    setEditingEvent(event);
    setEventFormState({
      ...emptyEventForm,
      ...event
    });
    setEventModalOpen(true);
  }

  function openProgramCreate() {
    setEditingProgram(null);
    setProgramFormState({
      ...emptyProgramForm,
      galleryImageIds: ["", ""]
    });
    setProgramModalOpen(true);
  }

  function openProgramEdit(program) {
    setEditingProgram(program);
    setProgramFormState({
      id: program.id || program.slug || "",
      slug: program.slug || "",
      title: program.title || "",
      body: program.body || "",
      imageId: program.imageId || "",
      galleryImageIds: getEditableGalleryImageIds(program.galleryImageIds)
    });
    setProgramModalOpen(true);
  }

  function openUserCreate() {
    setEditingUser(null);
    setUserFormState({
      ...emptyUserForm,
      displayOrder: String(users.length + 1)
    });
    setUserModalOpen(true);
  }

  function openUserEdit(entry) {
    const user = entry.data ?? entry.user ?? entry;
    setEditingUser(entry);
    setUserFormState({
      id: entry.id || "",
      name: user.name || "",
      portfolioId:
        getPortfolioCategoryByIdOrLabel(user.portfolioId || user.portfolio, portfolioChoices)?.id ||
        portfolioChoices[0]?.id ||
        "",
      displayOrder: normalizeTeamDisplayOrder(user.displayOrder ?? entry.displayOrder, ""),
      imageUrl: user.imageUrl || "",
      phoneNumber: user.phoneNumber || "",
      email: user.email || "",
      career: careerOptions.includes(user.career) ? user.career : "Other",
      careerOther: careerOptions.includes(user.career) ? "" : user.career || ""
    });
    setUserModalOpen(true);
  }

  function openConvertVolunteer(volunteer) {
    setEditingUser(null);
    setConvertingVolunteer(volunteer);
    const membersPortfolio = getPortfolioCategoryByIdOrLabel("members", portfolioChoices) || portfolioChoices[0];
    setUserFormState({
      ...emptyUserForm,
      name: volunteer.name || "",
      phoneNumber: volunteer.phoneNumber || "",
      email: volunteer.email || "",
      portfolioId: membersPortfolio?.id || portfolioChoices[0]?.id || "",
      displayOrder: String(users.length + 1)
    });
    setUserModalOpen(true);
  }

  function openVolunteerManage(volunteer) {
    setEditingVolunteer(volunteer);
    setVolunteerFormState({
      volunteerCode: volunteer.volunteerCode || "",
      position: volunteer.position || "",
      status: volunteer.status || "pending",
      cardTemplate: volunteer.cardTemplate || "classic",
      about: volunteer.about || "",
      occupation: volunteer.occupation || "",
      birthDay: volunteer.birthDay || "",
      birthMonth: volunteer.birthMonth || "",
      birthYear: volunteer.birthYear || "",
      address: volunteer.address || "",
      socialLinks: volunteer.socialLinks || {}
    });
    setVolunteerLinkCopied(false);
    setVolunteerNotice("");
    setVolunteerModalOpen(true);
  }

  function editCardTemplate(template) {
    setEditingCardTemplateId(template?.id || "");
    const fallback = defaultVolunteerCardTemplates.find((item) => item.id === template?.id) || defaultVolunteerCardTemplates[0];
    setCardTemplateForm({
      ...fallback,
      ...(template || {}),
      frontHtml: template?.frontHtml || fallback.frontHtml,
      backHtml: template?.backHtml || fallback.backHtml
    });
    setCardTemplateNotice("");
  }

  async function handleFounderSignatureUpload(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setIsUploadingFounderSignature(true);
    setCardTemplateNotice("");
    try {
      const founderSignatureUrl = await uploadFounderSignature(file);
      setCardTemplateForm((current) => ({ ...current, founderSignatureUrl }));
      setCardTemplateNotice("Signature uploaded. Save the template to use it on volunteer IDs.");
    } catch (error) {
      setCardTemplateNotice(error instanceof Error ? error.message : "The founder signature could not be uploaded.");
    } finally {
      setIsUploadingFounderSignature(false);
      event.target.value = "";
    }
  }

  async function saveCardTemplate() {
    setIsSavingCardTemplate(true);
    setCardTemplateNotice("");
    try {
      const result = await onSaveVolunteerCardTemplate({
        ...cardTemplateForm,
        id: editingCardTemplateId || undefined
      });
      if (result?.template) {
        setCardTemplateNotice("ID template saved. Volunteers using this template will see the updated design.");
        setCardTemplateForm({ ...result.template });
        setEditingCardTemplateId(result.template.id);
      }
    } catch (error) {
      setCardTemplateNotice(error instanceof Error ? error.message : "Could not save the template. Apply the database migration and try again.");
    } finally {
      setIsSavingCardTemplate(false);
    }
  }

  async function deleteCardTemplate(template) {
    if (!template || template.id === "classic" || template.id === "modern") return;
    if (!window.confirm(`Delete “${template.name}”? Members using it will switch to the Classic template.`)) return;
    setCardTemplateNotice("");
    try {
      await onDeleteVolunteerCardTemplate(template.id);
      if (editingCardTemplateId === template.id) editCardTemplate(null);
      setCardTemplateNotice(`“${template.name}” was deleted. Cards using it now use Classic.`);
    } catch (error) {
      setCardTemplateNotice(error instanceof Error ? error.message : "Could not delete this template.");
    }
  }

  async function saveVolunteerProfile() {
    if (!editingVolunteer) return;
    if (volunteerFormState.status === "active" && (!volunteerFormState.volunteerCode.trim() || !volunteerFormState.position.trim())) {
      window.alert("Add a volunteer ID and position before activating this profile.");
      return;
    }
    try {
      const result = await onUpdateVolunteer({ id: editingVolunteer.id, ...volunteerFormState });
      if (result !== false && result?.volunteer) {
        setEditingVolunteer(result.volunteer);
        setVolunteerNotice(result.emailDelivery === "sent" ? "Volunteer approved, member profile created, and approval email sent." : result.emailDelivery === "failed" ? "Member profile created, but the approval email could not be sent. Check Resend settings." : result.emailDelivery === "not_configured" ? "Member profile created. Resend is not configured, so no email was sent." : "Volunteer saved.");
        setVolunteerModalOpen(false);
      }
    } catch (error) {
      setVolunteerNotice(error instanceof Error ? error.message : "Could not save this volunteer. Check their ID number and try again.");
    }
  }

  async function resendVolunteerApprovalEmail() {
    try {
      const result = await onUpdateVolunteer({ id: editingVolunteer.id, ...volunteerFormState, resendApprovalEmail: true });
      if (result?.volunteer) {
        setEditingVolunteer(result.volunteer);
        setVolunteerNotice(result.emailDelivery === "sent" ? "Approval email sent." : result.emailDelivery === "failed" ? "Email could not be sent. Check Resend settings." : "Resend is not configured yet.");
      }
    } catch (error) {
      setVolunteerNotice(error instanceof Error ? error.message : "Could not resend the approval email.");
    }
  }

  async function performMemberCardAction(member, action, extra = {}) {
    if (!member || idManagementBusyId) return;
    setIdManagementBusyId(member.id);
    setIdManagementNotices((current) => ({ ...current, [member.id]: "" }));
    try {
      let result;
      if (action === "set-status" && member.userType === "volunteer" && extra.status === "inactive") {
        result = await onUpdateVolunteer({ id: member.volunteerId, status: "inactive" });
        const refreshed = await fetchMemberCards();
        setIdCardMembers(Array.isArray(refreshed.members) ? refreshed.members : []);
      } else {
        result = await updateMemberCard({
          memberId: member.id,
          action,
          status: extra.status,
          volunteerCode: idManagementCodeDrafts[member.id] ?? member.volunteerCode,
          cardTemplate: extra.cardTemplate ?? member.cardTemplate
        });
        if (result?.member) {
          setIdCardMembers((current) => current.map((entry) => entry.id === member.id ? result.member : entry));
        }
      }
      const delivery = result?.emailDelivery;
      const notice = action === "issue" || action === "reissue"
        ? delivery === "sent" ? `${action === "reissue" ? "New card link" : "Card link"} emailed to ${member.email}.` : delivery === "not_configured" ? "Card issued, but email is not configured." : delivery === "failed" ? "Card issued, but email delivery failed. Reissue to create and send a fresh link." : "Card action completed."
        : action === "revoke" ? "Card revoked. The old download link no longer works."
          : action === "set-template" ? "Card template updated."
            : `Member marked ${extra.status}.`;
      setIdManagementNotices((current) => ({ ...current, [member.id]: notice }));
    } catch (error) {
      setIdManagementNotices((current) => ({ ...current, [member.id]: error instanceof Error ? error.message : "Could not update this member card." }));
    } finally {
      setIdManagementBusyId("");
    }
  }

  async function copyManagedMemberIdLink(member) {
    if (!member?.idDownloadToken || !member.idIssuedAt) return;
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/member-id/${member.idDownloadToken}`);
      setIdManagementNotices((current) => ({ ...current, [member.id]: "ID link copied." }));
    } catch {
      setIdManagementNotices((current) => ({ ...current, [member.id]: "Could not copy the ID link." }));
    }
  }

  async function copyVolunteerProfileLink() {
    const link = `${window.location.origin}/member/${editingVolunteer.profileToken}`;
    await navigator.clipboard.writeText(link);
    setVolunteerLinkCopied(true);
  }

  function openPortfolioCreate() {
    setEditingPortfolio(null);
    setPortfolioFormState({
      ...emptyPortfolioForm,
      displayOrder: String(portfolioChoices.length + 1)
    });
    setPortfolioModalOpen(true);
  }

  function openPortfolioEdit(portfolio) {
    setEditingPortfolio(portfolio);
    setPortfolioFormState({
      id: portfolio.id || "",
      label: portfolio.label || "",
      displayOrder: String(portfolio.displayOrder || "")
    });
    setPortfolioModalOpen(true);
  }

  function openSocialCreate() {
    setEditingSocialLink(null);
    setSocialFormState(emptySocialForm);
    setSocialModalOpen(true);
  }

  function openSocialEdit(link) {
    setEditingSocialLink(link);
    setSocialFormState({
      id: link.id || "",
      name: link.name || "",
      href: link.href || "",
      icon: link.icon || socialIconOptions[0],
      handle: link.handle || "",
      description: link.description || ""
    });
    setSocialModalOpen(true);
  }

  async function saveEvent() {
    const saved = await onSaveEvent({
      ...eventFormState,
      bannerDaysBefore: Math.min(60, Math.max(1, Number.parseInt(String(eventFormState.bannerDaysBefore || 15), 10) || 15)),
      id: eventFormState.id || `event-${Date.now()}`
    });

    if (saved !== false) {
      resetEventModal();
    }
  }

  async function saveProgram() {
    const slug = programFormState.slug || slugify(programFormState.title);
    const saved = await onSaveProgram({
      id: programFormState.id || slug || `program-${Date.now()}`,
      slug,
      title: programFormState.title,
      body: programFormState.body,
      imageId: programFormState.imageId,
      galleryImageIds: normalizeGalleryImageIds(programFormState.galleryImageIds)
    });

    if (saved !== false) {
      resetProgramModal();
    }
  }

  function updateProgramGalleryImage(index, value) {
    setProgramFormState((current) => ({
      ...current,
      galleryImageIds: current.galleryImageIds.map((item, itemIndex) => (itemIndex === index ? value : item))
    }));
  }

  function addProgramGalleryImage() {
    setProgramFormState((current) => ({
      ...current,
      galleryImageIds: [...current.galleryImageIds, ""]
    }));
  }

  function removeProgramGalleryImage(index) {
    setProgramFormState((current) => {
      const nextGallery = current.galleryImageIds.filter((_, itemIndex) => itemIndex !== index);
      return {
        ...current,
        galleryImageIds: nextGallery.length > 0 ? nextGallery : [""]
      };
    });
  }

  async function saveUser() {
    const careerValue =
      userFormState.career === "Other"
        ? userFormState.careerOther.trim() || "Other"
        : userFormState.career;
    const selectedPortfolio =
      getPortfolioCategoryByIdOrLabel(userFormState.portfolioId, portfolioChoices) || portfolioChoices[0];

    const saved = await onSaveUser({
      id: userFormState.id || `user-${Date.now()}`,
      user: {
        name: userFormState.name,
        portfolioId: selectedPortfolio?.id || "",
        portfolio: selectedPortfolio?.label || "",
        displayOrder: normalizeTeamDisplayOrder(userFormState.displayOrder, users.length + 1),
        imageUrl: userFormState.imageUrl,
        phoneNumber: userFormState.phoneNumber,
        email: userFormState.email,
        career: careerValue
      }
    });

    if (saved !== false) {
      if (convertingVolunteer) {
        await onConvertVolunteer(convertingVolunteer.id);
      }
      resetUserModal();
      setUserSaveMessage(`${userFormState.name || "Executive"} was saved successfully.`);
    }
  }

  async function saveSocialLink() {
    const saved = await onSaveSocialLink({
      id: socialFormState.id || `social-${Date.now()}`,
      name: socialFormState.name,
      href: socialFormState.href,
      icon: socialFormState.icon,
      handle: socialFormState.handle,
      description: socialFormState.description
    });

    if (saved !== false) {
      resetSocialModal();
    }
  }

  async function savePortfolio() {
    const saved = await onSavePortfolio({
      id: portfolioFormState.id || `portfolio-${Date.now()}`,
      label: String(portfolioFormState.label || "").trim(),
      displayOrder: normalizeTeamDisplayOrder(portfolioFormState.displayOrder, portfolioChoices.length + 1)
    });

    if (saved !== false) {
      resetPortfolioModal();
    }
  }

  function askDelete(kind, item) {
    const id =
      kind === "event"
        ? item.id
        : kind === "program"
          ? item.slug
          : kind === "user"
            ? item.id || item.data?.name || item.user?.name || item.name
            : kind === "portfolio"
              ? item.id
            : item.id;
    const label =
      kind === "event"
        ? item.title
        : kind === "program"
          ? item.title
          : kind === "user"
            ? item.data?.name || item.user?.name || item.name
            : kind === "portfolio"
              ? item.label
            : item.name;

    setDeleteTarget({ kind, id, label });
  }

  async function confirmDelete() {
    if (!deleteTarget) {
      return;
    }

    try {
      if (deleteTarget.kind === "event") {
        await onDeleteEvent(deleteTarget.id);
        if (editingEvent?.id === deleteTarget.id) {
          resetEventModal();
        }
      }

      if (deleteTarget.kind === "program") {
        await onDeleteProgram(deleteTarget.id);
        if (editingProgram && (editingProgram.slug === deleteTarget.id || editingProgram.id === deleteTarget.id)) {
          resetProgramModal();
        }
      }

      if (deleteTarget.kind === "user") {
        await onDeleteUser(deleteTarget.id);
        if ((editingUser?.id || editingUser?.user?.name || editingUser?.name) === deleteTarget.id) {
          resetUserModal();
        }
      }

      if (deleteTarget.kind === "social") {
        await onDeleteSocialLink(deleteTarget.id);
        if (editingSocialLink?.id === deleteTarget.id) {
          resetSocialModal();
        }
      }

      if (deleteTarget.kind === "portfolio") {
        await onDeletePortfolio(deleteTarget.id);
        if (editingPortfolio?.id === deleteTarget.id) {
          resetPortfolioModal();
        }
      }
    } finally {
      setDeleteTarget(null);
    }
  }

  const effectiveUsers = pendingUserOrder ?? users;
  const sortedUserEntries = sortTeamEntries(effectiveUsers, portfolioChoices);
  const userRows = sortedUserEntries.map((entry, index) => {
    const user = entry.user ?? entry;
    const previousUser = sortedUserEntries[index - 1] ? sortedUserEntries[index - 1].user ?? sortedUserEntries[index - 1] : null;
    const nextUser = sortedUserEntries[index + 1] ? sortedUserEntries[index + 1].user ?? sortedUserEntries[index + 1] : null;

    return {
      id: entry.id || user.name,
      canMoveUp: Boolean(previousUser) && (previousUser.portfolioId || "") === (user.portfolioId || ""),
      canMoveDown: Boolean(nextUser) && (nextUser.portfolioId || "") === (user.portfolioId || ""),
      data: {
        ...user,
        portfolio: normalizePortfolioValue(user.portfolio),
        portfolioId: user.portfolioId || "",
        displayOrder: normalizeTeamDisplayOrder(user.displayOrder ?? entry.displayOrder)
      }
    };
  });

  function handleMoveUser(userId, direction) {
    const currentIndex = sortedUserEntries.findIndex((entry) => (entry.id || (entry.user ?? entry).name) === userId);
    const targetIndex = currentIndex + direction;

    if (currentIndex < 0 || targetIndex < 0 || targetIndex >= sortedUserEntries.length) {
      return;
    }

    const currentUser = sortedUserEntries[currentIndex].user ?? sortedUserEntries[currentIndex];
    const targetUser = sortedUserEntries[targetIndex].user ?? sortedUserEntries[targetIndex];

    if ((currentUser.portfolioId || "") !== (targetUser.portfolioId || "")) {
      return;
    }

    const nextEntries = sortedUserEntries.map((entry) => ({ ...entry, user: { ...(entry.user ?? entry) } }));
    const currentItem = nextEntries[currentIndex].user;
    const targetItem = nextEntries[targetIndex].user;
    const swapOrder = currentItem.displayOrder;
    currentItem.displayOrder = targetItem.displayOrder;
    targetItem.displayOrder = swapOrder;

    setPendingUserOrder(nextEntries);
  }

  async function handleSaveUserOrder() {
    if (!pendingUserOrder || !onReorderUsers) {
      return;
    }

    setIsSavingUserOrder(true);
    try {
      const saved = await onReorderUsers(pendingUserOrder);
      if (saved !== false) {
        setUserSaveMessage("Executive order was saved successfully.");
      }
    } finally {
      setIsSavingUserOrder(false);
    }
  }

  function handleMovePortfolioLocal(portfolioId, direction) {
    const currentPortfolios = sortPortfolioCategories(pendingPortfolioOrder ?? portfolioChoices);
    const currentIndex = currentPortfolios.findIndex((item) => item.id === portfolioId);
    const targetIndex = currentIndex + direction;

    if (currentIndex < 0 || targetIndex < 0 || targetIndex >= currentPortfolios.length) {
      return;
    }

    const nextPortfolios = currentPortfolios.map((item) => ({ ...item }));
    const currentItem = nextPortfolios[currentIndex];
    const targetItem = nextPortfolios[targetIndex];
    const swapOrder = currentItem.displayOrder;
    currentItem.displayOrder = targetItem.displayOrder;
    targetItem.displayOrder = swapOrder;

    setPendingPortfolioOrder(nextPortfolios);
  }

  async function handleSavePortfolioOrder() {
    if (!pendingPortfolioOrder || !onReorderPortfolios) {
      return;
    }

    setIsSavingPortfolioOrder(true);
    try {
      const saved = await onReorderPortfolios(pendingPortfolioOrder);
      if (saved !== false) {
        setPortfolioSaveMessage("Portfolio order was saved successfully.");
      }
    } finally {
      setIsSavingPortfolioOrder(false);
    }
  }

  const programsWithGallery = programs.map((program) => ({
    ...program,
    galleryImageIds: Array.isArray(program.galleryImageIds) ? program.galleryImageIds : []
  }));

  function renderTableRows(rows, renderRow) {
    return rows.map(renderRow);
  }

  function openGalleryManager(program) {
    setGalleryEditorProgram(program);
    setGalleryEditorState({
      ...program,
      galleryImageIds: Array.isArray(program.galleryImageIds) && program.galleryImageIds.length ? [...program.galleryImageIds] : [""]
    });
    setGalleryAddDraft("");
    setGalleryModalOpen(true);
  }

  function resetGalleryModal() {
    setGalleryModalOpen(false);
    setGalleryEditorProgram(null);
    setGalleryEditorState(null);
    setGalleryAddDraft("");
  }

  function updateGalleryImage(index, value) {
    setGalleryEditorState((current) => {
      if (!current) {
        return current;
      }

      return {
        ...current,
        galleryImageIds: current.galleryImageIds.map((item, itemIndex) => (itemIndex === index ? value : item))
      };
    });
  }

  function addGalleryImageRow() {
    setGalleryEditorState((current) => {
      if (!current) {
        return current;
      }

      return {
        ...current,
        galleryImageIds: [...current.galleryImageIds, ""]
      };
    });
  }

  function removeGalleryImageRow(index) {
    setGalleryEditorState((current) => {
      if (!current) {
        return current;
      }

      const nextGallery = current.galleryImageIds.filter((_, itemIndex) => itemIndex !== index);
      return {
        ...current,
        galleryImageIds: nextGallery.length > 0 ? nextGallery : [""]
      };
    });
  }

  function appendGalleryDraft() {
    const additions = normalizeGalleryImageIds(galleryAddDraft);
    if (!additions.length) {
      return;
    }

    setGalleryEditorState((current) => {
      if (!current) {
        return current;
      }

      return {
        ...current,
        galleryImageIds: [...current.galleryImageIds, ...additions]
      };
    });
    setGalleryAddDraft("");
  }

  function saveGalleryChanges() {
    if (!galleryEditorState) {
      return;
    }

    onSaveProgram({
      ...galleryEditorState,
      galleryImageIds: normalizeGalleryImageIds(galleryEditorState.galleryImageIds)
    });
    resetGalleryModal();
  }

  return (
    <main className="admin-main-page">
      <section className={`admin-shell${isSidebarOpen ? " sidebar-open" : ""}${isSidebarCollapsed ? " sidebar-collapsed" : ""}`}>
        <button
          type="button"
          className="admin-sidebar-backdrop"
          aria-label="Close admin menu"
          aria-hidden={!isSidebarOpen}
          tabIndex={isSidebarOpen ? 0 : -1}
          onClick={() => setIsSidebarOpen(false)}
        />
        <aside className="admin-sidebar">
          <button type="button" className="admin-sidebar-close" aria-label="Close admin menu" onClick={() => setIsSidebarOpen(false)}>×</button>
          <div className="admin-sidebar-brand">
            <img src="/assets/images/logo.PNG" alt="Blue Node Foundation" className="admin-sidebar-logo" />
            <div className="admin-sidebar-brand-copy">
              <strong>Blue Node</strong>
              <span>Administration</span>
            </div>
          </div>

          <nav className="admin-nav" aria-label="Admin sections">
            <p className="admin-menu-label">Workspace</p>
            {adminSections.map((section) => (
              <button
                key={section.id}
                type="button"
                className={activeSection === section.id ? "active" : undefined}
                title={isSidebarCollapsed ? section.label : undefined}
                aria-current={activeSection === section.id ? "page" : undefined}
                onClick={() => selectSection(section.id)}
              >
                <AdminSectionIcon name={section.icon} />
                <span className="admin-nav-label">{section.label}</span>
                {section.badge ? <span className="admin-nav-badge">{section.badge}</span> : null}
              </button>
            ))}
          </nav>
          <div className="admin-sidebar-footer">
            <div className="admin-profile-card">
              <div className="admin-profile-avatar" aria-hidden="true">BN</div>
              <div className="admin-profile-copy">
                <strong>Blue Node Admin</strong>
                <span>Administrator</span>
              </div>
            </div>
            <button type="button" className="admin-sidebar-logout" aria-label="Log out" title="Log out" onClick={handleLogout}>
              <span aria-hidden="true">↪</span>
              <span className="admin-sidebar-logout-label">Log out</span>
            </button>
          </div>
        </aside>

        <div className="admin-dashboard">
          <div className="admin-toolbar">
            <div className="admin-toolbar-left">
              <button
                type="button"
                className="admin-toolbar-menu"
                aria-label={isSidebarOpen ? "Close admin menu" : isSidebarCollapsed ? "Expand admin sidebar" : "Collapse admin sidebar"}
                aria-expanded={window.innerWidth <= 1100 ? isSidebarOpen : !isSidebarCollapsed}
                title={isSidebarOpen ? "Close menu" : isSidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
                onClick={toggleSidebar}
              >
                <svg className="admin-toolbar-menu-icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3.5" y="4" width="17" height="16" rx="2.5" />
                  <path d="M9 4v16M13 9h4M13 12h4M13 15h4" />
                </svg>
              </button>
              <div className="admin-toolbar-install-wrap">
                <button type="button" className="admin-toolbar-install" onClick={onInstallApp}>
                  {installPrompt ? "Install app" : "Install guide"}
                </button>
                {showInstallHelp ? (
                  <p className="admin-toolbar-install-help" role="status">
                    On iPhone or iPad, open this page in Safari, tap Share, choose <strong>Add to Home Screen</strong>, then tap <strong>Add</strong>. On other devices, use the browser menu and choose Install app or Add to Home Screen.
                  </p>
                ) : null}
              </div>
            </div>
            <div className="admin-toolbar-search">
              <input type="search" placeholder="Search Here" aria-label="Search dashboard" />
            </div>
            <div className="admin-toolbar-right" ref={profileMenuRef}>
              <button
                type="button"
                className="admin-toolbar-profile"
                aria-haspopup="menu"
                aria-expanded={isProfileMenuOpen}
                onClick={toggleProfileMenu}
              >
                <span className="admin-toolbar-avatar">A</span>
                <span className="admin-toolbar-profile-copy">
                  <strong>Admin</strong>
                  <span>Profile</span>
                </span>
                <span className="admin-toolbar-profile-caret" aria-hidden="true">
                  {"▾"}
                </span>
              </button>

              {isProfileMenuOpen ? (
                <div className="admin-profile-dropdown" role="menu" aria-label="Profile menu">
                  <button type="button" className="admin-profile-dropdown-item" onClick={handleLogout} role="menuitem">
                    Logout
                  </button>
                </div>
              ) : null}
            </div>
          </div>

          {saveError ? (
            <p className="admin-error" role="alert">
              {saveError}
            </p>
          ) : null}

          <div className="admin-hero">
            <div>
              <p className="section-kicker">Dashboard</p>
              <h2>
                {activeSection === "overview" && "Website content overview"}
                {activeSection === "events" && "Manage upcoming events"}
                {activeSection === "analytics" && "Collected data analytics"}
                {activeSection === "programs" && "Manage programs and galleries"}
                {activeSection === "gallery" && "Manage gallery content"}
                {activeSection === "users" && "Manage users and team members"}
                {activeSection === "volunteers" && "Review volunteer applications"}
                {activeSection === "id-management" && "Manage member ID cards"}
                {activeSection === "id-templates" && "Create volunteer ID templates"}
                {activeSection === "socials" && "Manage social media presence"}
              </h2>
              <p className="page-intro">
                {activeSection === "overview" &&
                  "Review everything in one screen, then jump into the dedicated sections when you need to edit content."}
                {activeSection === "events" &&
                  "Create and maintain event listings that power the home page countdown and spotlight section."}
                {activeSection === "analytics" &&
                  "Explore trends from saved contact messages and volunteer applications. Website visitor and page view tracking is not enabled."}
                {activeSection === "programs" &&
                  "Update program titles, descriptions, cover images, and gallery image collections shown publicly."}
                {activeSection === "gallery" &&
                  "Refine the images attached to each program gallery and keep the public photo pages current."}
                {activeSection === "users" &&
                  "Keep user profiles, roles, photos, contact details, and career notes current across the public team section."}
                {activeSection === "portfolios" &&
                  "Review the portfolio categories available to the team and how many users are assigned to each."}
                {activeSection === "messages" &&
                  "Review incoming contact messages, mark them as read, and remove anything that is no longer needed."}
                {activeSection === "volunteers" &&
                  "Review people who applied to volunteer, then convert approved applicants into team members."}
                {activeSection === "id-management" &&
                  "Issue cards, choose a saved design, and manage secure download links for active members."}
                {activeSection === "id-templates" &&
                  "Create and manage reusable ID designs. Member details and profile QR codes fill in automatically."}
                {activeSection === "socials" &&
                  "Keep the home and socials pages current with the right links, handles, and platform descriptions."}
              </p>
            </div>
            <div className="admin-hero-badges" aria-hidden="true">
              <span className="admin-hero-badge">Fast edits</span>
              <span className="admin-hero-badge">Public sync</span>
              <span className="admin-hero-badge">Secure session</span>
            </div>
          </div>

          <div className="admin-content-scroll">
            {activeSection === "overview" ? (
              <>
                <div className="admin-metric-row">
                  <article className="admin-metric-card">
                    <span className="admin-stat-label">Scheduled events</span>
                    <strong>{upcomingCount}</strong>
                    <p>{nextEvent ? nextEvent.title : "No event is currently scheduled."}</p>
                  </article>
                  <article className="admin-metric-card">
                    <span className="admin-stat-label">Programs</span>
                    <strong>{programs.length}</strong>
                    <p>Gallery-driven program areas currently published on the website.</p>
                  </article>
                  <article className="admin-metric-card">
                    <span className="admin-stat-label">Gallery items</span>
                    <strong>{programs.reduce((total, program) => total + (program.galleryImageIds?.length || 0), 0)}</strong>
                    <p>Total gallery images attached to all published programs.</p>
                  </article>
                  <article className="admin-metric-card">
                    <span className="admin-stat-label">Users</span>
                    <strong>{users.length}</strong>
                    <p>User profiles shown publicly on the About page and editable here.</p>
                  </article>
                  <article className="admin-metric-card">
                    <span className="admin-stat-label">Portfolios</span>
                    <strong>{portfolioStats.length}</strong>
                    <p>Available team portfolio categories and how many profiles use each one.</p>
                  </article>
                  <article className="admin-metric-card">
                    <span className="admin-stat-label">Messages</span>
                    <strong>{sortedMessages.length}</strong>
                    <p>{unreadMessagesCount} unread contact messages waiting in the inbox.</p>
                  </article>
                  <article className="admin-metric-card">
                    <span className="admin-stat-label">Volunteers</span>
                    <strong>{sortedVolunteers.length}</strong>
                    <p>{pendingVolunteersCount} volunteer applications awaiting review.</p>
                  </article>
                  <article className="admin-metric-card">
                    <span className="admin-stat-label">Social channels</span>
                    <strong>{socialLinks.length}</strong>
                    <p>Channels available across the home footer and the dedicated socials page.</p>
                  </article>
                </div>

                <div className="admin-overview-grid">
                  <TableCard
                    title="Events"
                    subtitle="Overview"
                    columns={["Title", "Date", "Location"]}
                  >
                    {renderTableRows(sortedEvents, (event) => (
                      <tr key={event.id}>
                        <td data-label="Title">{event.title}</td>
                        <td data-label="Date">{formatEventDate(event.dateTime)}</td>
                        <td data-label="Location">{event.location}</td>
                      </tr>
                    ))}
                  </TableCard>

                  <TableCard
                    title="Programs"
                    subtitle="Overview"
                    columns={["Title", "Slug", "Body"]}
                  >
                    {renderTableRows(programs, (program) => (
                      <tr key={program.slug}>
                        <td data-label="Title">{program.title}</td>
                        <td data-label="Slug">{program.slug}</td>
                        <td data-label="Body">{program.body}</td>
                      </tr>
                    ))}
                  </TableCard>

                  <TableCard
                    title="Portfolio management"
                    subtitle="Overview"
                    columns={["Portfolio", "Users", "Status"]}
                  >
                    {renderTableRows(portfolioStats, (item) => (
                      <tr key={item.portfolio}>
                        <td data-label="Portfolio">{item.portfolio}</td>
                        <td data-label="Users">{item.count}</td>
                        <td data-label="Status">{item.count > 0 ? "Active" : "Unused"}</td>
                      </tr>
                    ))}
                  </TableCard>

                  <TableCard
                    title="User management"
                    subtitle="Overview"
                    columns={["Name", "Portfolio", "Order", "Email"]}
                    tableClassName="admin-user-table"
                  >
                    {renderTableRows(userRows, (entry) => (
                      <tr key={entry.id}>
                        <td data-label="Name">
                          <div className="admin-user-cell">
                            <ManagedImage
                              source={entry.data.imageUrl || "/assets/images/Bluenode.jpg"}
                              alt={entry.data.name}
                              className="admin-user-mini"
                            />
                            <span>{entry.data.name}</span>
                          </div>
                        </td>
                        <td data-label="Portfolio">{entry.data.portfolio}</td>
                        <td data-label="Order">{entry.data.displayOrder}</td>
                        <td data-label="Email">{entry.data.email || "No email assigned"}</td>
                      </tr>
                    ))}
                  </TableCard>

                  <TableCard
                    title="Social media"
                    subtitle="Overview"
                    columns={["Platform", "Handle", "Link"]}
                    tableClassName="admin-social-table"
                  >
                    {renderTableRows(socialLinks, (link) => (
                      <tr key={link.id}>
                        <td data-label="Platform">{link.name}</td>
                        <td data-label="Handle">{link.handle}</td>
                        <td data-label="Link">{link.href}</td>
                      </tr>
                    ))}
                  </TableCard>
                </div>
              </>
            ) : null}

            {activeSection === "analytics" ? (
              <div className="admin-analytics">
                <div className="admin-metric-row admin-analytics-metrics">
                  <article className="admin-metric-card"><span className="admin-stat-label">Contact messages</span><strong>{sortedMessages.length}</strong><p>{unreadMessagesCount} currently unread</p></article>
                  <article className="admin-metric-card"><span className="admin-stat-label">Volunteer applications</span><strong>{sortedVolunteers.length}</strong><p>{pendingVolunteersCount} awaiting review</p></article>
                  <article className="admin-metric-card"><span className="admin-stat-label">Active volunteers</span><strong>{activeVolunteersCount}</strong><p>Profiles currently marked active</p></article>
                  <article className="admin-metric-card"><span className="admin-stat-label">Team profiles</span><strong>{users.length}</strong><p>Profiles available in team management</p></article>
                </div>
                <div className="admin-analytics-grid">
                  <article className="admin-content-card admin-analytics-chart">
                    <div className="admin-section-head"><div><p className="admin-card-label">Last six months</p><h3>Incoming activity</h3></div><div className="admin-analytics-legend"><span><i className="messages" />Messages</span><span><i className="volunteers" />Volunteer applications</span></div></div>
                    <div className="admin-analytics-bars" role="img" aria-label="Monthly counts of contact messages and volunteer applications for the last six months">
                      {monthlyActivity.map((month) => {
                        const max = Math.max(1, ...monthlyActivity.flatMap((entry) => [entry.messages, entry.volunteers]));
                        return <div className="admin-analytics-month" key={month.label}><div className="admin-analytics-bar-pair"><span className="messages" style={{ height: `${Math.max(4, (month.messages / max) * 100)}%` }} title={`${month.messages} messages`} /><span className="volunteers" style={{ height: `${Math.max(4, (month.volunteers / max) * 100)}%` }} title={`${month.volunteers} volunteer applications`} /></div><span>{month.label}</span></div>;
                      })}
                    </div>
                    <p className="admin-analytics-note">Each bar shows records created during that calendar month.</p>
                  </article>
                  <article className="admin-content-card admin-analytics-breakdown">
                    <div className="admin-section-head"><div><p className="admin-card-label">Team distribution</p><h3>Profiles by portfolio</h3></div></div>
                    {portfolioStats.length ? portfolioStats.map((portfolio) => <div className="admin-analytics-portfolio" key={portfolio.id}><div><span>{portfolio.label}</span><strong>{portfolio.count}</strong></div><div className="admin-analytics-track"><span style={{ width: `${users.length ? Math.max(portfolio.count ? 4 : 0, (portfolio.count / users.length) * 100) : 0}%` }} /></div></div>) : <p className="admin-analytics-note">No portfolio data available.</p>}
                  </article>
                </div>
                <p className="admin-analytics-disclaimer">Analytics use records saved in this dashboard. Site visits and page views are not currently collected.</p>
              </div>
            ) : null}

            {activeSection === "events" ? (
              <TableCard
                title="Events"
                subtitle="Manage"
                createLabel="Create event"
                onCreate={openEventCreate}
                columns={["Title", "Date", "Location", "Alert banner", "Actions"]}
              >
                {renderTableRows(sortedEvents, (event) => (
                  <tr key={event.id}>
                    <td data-label="Title">{event.title}</td>
                    <td data-label="Date">{formatEventDate(event.dateTime)}</td>
                    <td data-label="Location">{event.location}</td>
                    <td data-label="Alert banner">{event.bannerEnabled === false ? "Off" : `On · ${event.bannerDaysBefore || 15} days before`}</td>
                    <td data-label="Actions">
                      <div className="admin-table-actions">
                        <button type="button" className="btn secondary" onClick={() => openEventEdit(event)}>
                          Edit
                        </button>
                        <button type="button" className="btn danger" onClick={() => askDelete("event", event)}>
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </TableCard>
            ) : null}

            {activeSection === "programs" ? (
              <TableCard
                title="Programs"
                subtitle="Manage"
                createLabel="Create program"
                onCreate={openProgramCreate}
                columns={["Title", "Slug", "Body", "Actions"]}
              >
                {renderTableRows(programs, (program) => (
                  <tr key={program.slug}>
                    <td data-label="Title">{program.title}</td>
                    <td data-label="Slug">{program.slug}</td>
                    <td data-label="Body">{program.body}</td>
                    <td data-label="Actions">
                      <div className="admin-table-actions">
                        <button type="button" className="btn secondary" onClick={() => openProgramEdit(program)}>
                          Edit
                        </button>
                        <button type="button" className="btn danger" onClick={() => askDelete("program", program)}>
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </TableCard>
            ) : null}

            {activeSection === "gallery" ? (
              <TableCard title="Gallery content" subtitle="Manage" columns={["Program", "Gallery images", "Actions"]}>
                {renderTableRows(programsWithGallery, (program) => (
                  <tr key={program.slug}>
                    <td data-label="Program">
                      <div className="admin-user-cell">
                        <ManagedImage
                          source={program.imageId || "/assets/images/Bluenode.jpg"}
                          alt={program.title}
                          className="admin-user-mini"
                        />
                        <span>{program.title}</span>
                      </div>
                    </td>
                    <td data-label="Gallery images">{program.galleryImageIds.length}</td>
                    <td data-label="Actions">
                      <div className="admin-table-actions">
                        <button type="button" className="btn secondary" onClick={() => openGalleryManager(program)}>
                          Manage images
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </TableCard>
            ) : null}

            {activeSection === "users" ? (
              <>
                {userSaveMessage ? <p className="admin-save-confirmation">{userSaveMessage}</p> : null}
                <TableCard
                title="User management"
                subtitle="Manage"
                createLabel="Create user"
                onCreate={openUserCreate}
                columns={["Name", "Portfolio", "Order", "Email", "Actions"]}
                tableClassName="admin-user-table"
                headerActions={
                  pendingUserOrder ? (
                    <button
                      type="button"
                      className="btn primary admin-save-order-btn"
                      onClick={handleSaveUserOrder}
                      disabled={isSavingUserOrder}
                    >
                      {isSavingUserOrder ? "Saving order…" : "Save order"}
                    </button>
                  ) : null
                }
              >
                {renderTableRows(userRows, (entry) => (
                  <tr key={entry.id}>
                    <td data-label="Name">
                      <div className="admin-user-cell">
                        <ManagedImage
                          source={entry.data.imageUrl || "/assets/images/Bluenode.jpg"}
                          alt={entry.data.name}
                          className="admin-user-mini"
                        />
                        <span>{entry.data.name}</span>
                      </div>
                    </td>
                    <td data-label="Portfolio">{entry.data.portfolio}</td>
                    <td data-label="Order">{entry.data.displayOrder}</td>
                    <td data-label="Email">{entry.data.email || "No email assigned"}</td>
                    <td data-label="Actions">
                      <div className="admin-table-actions">
                        <span className="admin-move-buttons">
                          <button
                            type="button"
                            className="btn secondary"
                            onClick={() => handleMoveUser(entry.id, -1)}
                            disabled={!entry.canMoveUp}
                            aria-label="Move executive up"
                          >
                            ↑
                          </button>
                          <button
                            type="button"
                            className="btn secondary"
                            onClick={() => handleMoveUser(entry.id, 1)}
                            disabled={!entry.canMoveDown}
                            aria-label="Move executive down"
                          >
                            ↓
                          </button>
                        </span>
                        <button type="button" className="btn secondary" onClick={() => openUserEdit(entry)}>
                          Edit
                        </button>
                        <button type="button" className="btn danger" onClick={() => askDelete("user", entry)}>
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </TableCard>
              </>
            ) : null}

            {activeSection === "portfolios" ? (
              <>
                {portfolioSaveMessage ? <p className="admin-save-confirmation">{portfolioSaveMessage}</p> : null}
                <TableCard
                title="Portfolio management"
                subtitle="Manage"
                createLabel="Create portfolio"
                onCreate={openPortfolioCreate}
                columns={["Portfolio", "Users", "Status", "Actions"]}
                headerActions={
                  pendingPortfolioOrder ? (
                    <button
                      type="button"
                      className="btn primary admin-save-order-btn"
                      onClick={handleSavePortfolioOrder}
                      disabled={isSavingPortfolioOrder}
                    >
                      {isSavingPortfolioOrder ? "Saving order…" : "Save order"}
                    </button>
                  ) : null
                }
              >
                {renderTableRows(portfolioStats, (item, index) => (
                  <tr key={item.id}>
                    <td data-label="Portfolio">{item.label}</td>
                    <td data-label="Users">{item.count}</td>
                    <td data-label="Status">{item.count > 0 ? "Active" : "Unused"}</td>
                    <td data-label="Actions">
                      <div className="admin-table-actions">
                        <span className="admin-move-buttons">
                          <button
                            type="button"
                            className="btn secondary"
                            onClick={() => handleMovePortfolioLocal(item.id, -1)}
                            disabled={index === 0}
                            aria-label="Move portfolio up"
                          >
                            ↑
                          </button>
                          <button
                            type="button"
                            className="btn secondary"
                            onClick={() => handleMovePortfolioLocal(item.id, 1)}
                            disabled={index === portfolioStats.length - 1}
                            aria-label="Move portfolio down"
                          >
                            ↓
                          </button>
                        </span>
                        <button type="button" className="btn secondary" onClick={() => openPortfolioEdit(item)}>
                          Edit
                        </button>
                        <button type="button" className="btn danger" onClick={() => askDelete("portfolio", item)}>
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </TableCard>
              </>
            ) : null}

            {activeSection === "socials" ? (
              <TableCard
                title="Social media"
                subtitle="Manage"
                createLabel="Create social link"
                onCreate={openSocialCreate}
                columns={["Platform", "Handle", "Link", "Actions"]}
                tableClassName="admin-social-table"
              >
                {renderTableRows(socialLinks, (link) => (
                  <tr key={link.id}>
                    <td data-label="Platform">{link.name}</td>
                    <td data-label="Handle">{link.handle}</td>
                    <td data-label="Link">{link.href}</td>
                    <td data-label="Actions">
                      <div className="admin-table-actions">
                        <button type="button" className="btn secondary" onClick={() => openSocialEdit(link)}>
                          Edit
                        </button>
                        <button type="button" className="btn danger" onClick={() => askDelete("social", link)}>
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </TableCard>
            ) : null}

            {activeSection === "messages" ? (
              <TableCard
                title="Contact messages"
                subtitle="Manage"
                columns={["Name", "Email", "Message", "Status", "Date", "Actions"]}
                tableClassName="admin-message-table"
              >
                {renderTableRows(sortedMessages, (message) => (
                  <tr
                    key={message.id}
                    className={message.status === "read" ? "admin-message-row read" : "admin-message-row unread"}
                  >
                    <td data-label="Name">{message.name}</td>
                    <td data-label="Email">{message.email || "No email provided"}</td>
                    <td data-label="Message">{message.message}</td>
                    <td data-label="Status">{message.status}</td>
                    <td data-label="Date">{formatEventDate(message.createdAt)}</td>
                    <td data-label="Actions">
                      <div className="admin-table-actions">
                        <button
                          type="button"
                          className="btn secondary"
                          onClick={() => onUpdateMessage({ id: message.id, status: message.status === "new" ? "read" : "new" })}
                        >
                          {message.status === "new" ? "Mark read" : "Mark unread"}
                        </button>
                        <button type="button" className="btn danger" onClick={() => onDeleteMessage(message.id)}>
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </TableCard>
            ) : null}

            {activeSection === "volunteers" ? (
              <>
                <div className="admin-volunteer-filters">
                  <label>
                    Search volunteers
                    <input type="search" value={volunteerSearch} placeholder="Name, email, ID, position…" onChange={(event) => { setVolunteerSearch(event.target.value); setVolunteerPage(1); }} />
                  </label>
                  <label>
                    Status
                    <select value={volunteerStatusFilter} onChange={(event) => { setVolunteerStatusFilter(event.target.value); setVolunteerPage(1); }}>
                      <option value="all">All statuses</option>
                      <option value="pending">Pending</option>
                      <option value="active">Active</option>
                      <option value="inactive">Inactive</option>
                      <option value="converted">Converted</option>
                      <option value="new">New</option>
                    </select>
                  </label>
                </div>
                <TableCard
                  title="Volunteer applications"
                  subtitle={`${filteredVolunteers.length} volunteer${filteredVolunteers.length === 1 ? "" : "s"} · review, activate, and issue profiles`}
                  columns={["Photo", "Name", "Volunteer ID", "Position", "Status", "Date", "Actions"]}
                  tableClassName="admin-message-table"
                >
                  {renderTableRows(paginatedVolunteers, (volunteer) => (
                    <tr
                      key={volunteer.id}
                      className={volunteer.status === "active" ? "admin-message-row read" : "admin-message-row unread"}
                    >
                      <td data-label="Photo">{volunteer.photoUrl ? <img className="admin-volunteer-thumb" src={volunteer.photoUrl} alt={`${volunteer.name} profile`} /> : "—"}</td>
                      <td data-label="Name">{volunteer.name}</td>
                      <td data-label="Volunteer ID">{volunteer.volunteerCode || "Not assigned"}</td>
                      <td data-label="Position">{volunteer.position || "Not assigned"}</td>
                      <td data-label="Status">{volunteer.status}</td>
                      <td data-label="Date">{formatEventDate(volunteer.createdAt)}</td>
                      <td data-label="Actions">
                        <div className="admin-table-actions">
                          <button type="button" className="btn secondary" onClick={() => openVolunteerManage(volunteer)}>
                            View details
                          </button>
                          <button type="button" className="btn danger" onClick={() => onDeleteVolunteer(volunteer.id)}>
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </TableCard>
                <div className="admin-volunteer-pagination" aria-label="Volunteer list pagination">
                  <span>{filteredVolunteers.length ? `Showing ${(displayedVolunteerPage - 1) * volunteerPageSize + 1}–${Math.min(displayedVolunteerPage * volunteerPageSize, filteredVolunteers.length)} of ${filteredVolunteers.length}` : "No volunteers match these filters"}</span>
                  <div>
                    <button type="button" className="btn secondary" disabled={displayedVolunteerPage <= 1} onClick={() => setVolunteerPage((page) => Math.max(1, page - 1))}>Previous</button>
                    <span>Page {displayedVolunteerPage} of {volunteerPageCount}</span>
                    <button type="button" className="btn secondary" disabled={displayedVolunteerPage >= volunteerPageCount} onClick={() => setVolunteerPage((page) => Math.min(volunteerPageCount, page + 1))}>Next</button>
                  </div>
                </div>
              </>
            ) : null}

            {activeSection === "id-management" ? (
              <>
                <div className="admin-id-management-summary">
                  <div><span>Active users</span><strong>{idCardMembers.filter((member) => member.status === "active").length}</strong></div>
                  <div><span>Cards issued</span><strong>{idCardMembers.filter((member) => member.status === "active" && member.idIssuedAt).length}</strong></div>
                  <div><span>Cards to issue</span><strong>{idCardMembers.filter((member) => member.status === "active" && !member.idIssuedAt).length}</strong></div>
                </div>
                {idCardLoadError ? <p className="admin-error" role="alert">{idCardLoadError}</p> : null}
                <div className="admin-volunteer-filters admin-id-management-filters">
                  <label>
                    Search members
                    <input type="search" value={idManagementSearch} placeholder="Name, email, ID number, position…" onChange={(event) => { setIdManagementSearch(event.target.value); setIdManagementPage(1); }} />
                  </label>
                  <label>
                    Member/card status
                    <select value={idManagementFilter} onChange={(event) => { setIdManagementFilter(event.target.value); setIdManagementPage(1); }}>
                      <option value="all">All members</option>
                      <option value="active">Active</option>
                      <option value="inactive">Inactive</option>
                      <option value="issued">Card issued</option>
                      <option value="not-issued">Card not issued</option>
                    </select>
                  </label>
                </div>
                <TableCard
                  title="Member ID cards"
                  subtitle={`${idManagedMembers.length} member${idManagedMembers.length === 1 ? "" : "s"} · volunteers and team users`}
                  columns={["Member", "Unique ID", "Template", "Status", "Actions"]}
                  tableClassName="admin-message-table admin-id-management-table"
                >
                  {renderTableRows(paginatedIdManagedMembers, (member) => (
                    <tr key={member.id}>
                      <td data-label="Member">
                        <div className="admin-id-member-cell">
                          {member.photoUrl ? <img src={member.photoUrl} alt="" /> : <span aria-hidden="true">BN</span>}
                          <div><strong>{member.name}</strong><small>{member.email || "Email required for issuance"}</small><small>{member.position || "Position not set"} · {member.userType === "volunteer" ? "Volunteer" : "Team user"}</small></div>
                        </div>
                      </td>
                      <td data-label="Unique ID"><input aria-label={`Unique ID number for ${member.name}`} value={idManagementCodeDrafts[member.id] ?? member.volunteerCode} placeholder="BNF-MEM-001" onChange={(event) => setIdManagementCodeDrafts((current) => ({ ...current, [member.id]: event.target.value }))} /></td>
                      <td data-label="Template">
                        <select aria-label={`ID template for ${member.name}`} value={member.cardTemplate || "classic"} disabled={idManagementBusyId === member.id} onChange={(event) => performMemberCardAction(member, "set-template", { cardTemplate: event.target.value })}>
                          {(volunteerCardTemplates || []).map((template) => <option key={template.id} value={template.id}>{template.name}</option>)}
                        </select>
                      </td>
                      <td data-label="Status">
                        <span className={`admin-id-status ${member.status === "active" ? member.idIssuedAt ? "issued" : "not-issued" : "inactive"}`}>{member.status === "active" ? member.idIssuedAt ? `Active · issued ${formatEventDate(member.idIssuedAt)}` : "Active · not issued" : "Inactive · revoked"}</span>
                        {idManagementNotices[member.id] ? <small className="admin-id-row-notice" role="status">{idManagementNotices[member.id]}</small> : null}
                      </td>
                      <td data-label="Actions">
                        <div className="admin-table-actions">
                          {member.status === "active" ? <button type="button" className="btn secondary" disabled={idManagementBusyId === member.id || !member.email} onClick={() => performMemberCardAction(member, member.idIssuedAt ? "reissue" : "issue")}>{idManagementBusyId === member.id ? "Working…" : member.idIssuedAt ? "Reissue and email" : "Issue and email"}</button> : null}
                          {member.idIssuedAt && member.idDownloadToken ? <><button type="button" className="btn secondary" onClick={() => copyManagedMemberIdLink(member)}>Copy link</button><a className="btn secondary" href={`/member-id/${member.idDownloadToken}`} target="_blank" rel="noreferrer">View card</a><button type="button" className="btn danger" disabled={idManagementBusyId === member.id} onClick={() => window.confirm("Revoke this card? Its current download link will stop working.") && performMemberCardAction(member, "revoke")}>Revoke card</button></> : null}
                          {member.status === "active" ? <button type="button" className="btn danger" disabled={idManagementBusyId === member.id} onClick={() => window.confirm("Mark this member inactive? Their card will be revoked immediately.") && performMemberCardAction(member, "set-status", { status: "inactive" })}>Set inactive</button> : member.userType === "team" ? <button type="button" className="btn secondary" disabled={idManagementBusyId === member.id} onClick={() => performMemberCardAction(member, "set-status", { status: "active" })}>Reactivate</button> : <button type="button" className="btn secondary" onClick={() => { const volunteer = sortedVolunteers.find((entry) => entry.id === member.volunteerId); if (volunteer) openVolunteerManage(volunteer); }}>Manage volunteer</button>}
                          {member.userType === "volunteer" ? <button type="button" className="btn secondary" onClick={() => { const volunteer = sortedVolunteers.find((entry) => entry.id === member.volunteerId); if (volunteer) openVolunteerManage(volunteer); }}>Details</button> : null}
                        </div>
                      </td>
                    </tr>
                  ))}
                </TableCard>
                <div className="admin-volunteer-pagination" aria-label="ID card list pagination">
                  <span>{idManagedMembers.length ? `Showing ${(displayedIdManagementPage - 1) * idManagementPageSize + 1}–${Math.min(displayedIdManagementPage * idManagementPageSize, idManagedMembers.length)} of ${idManagedMembers.length}` : "No members match these filters"}</span>
                  <div>
                    <button type="button" className="btn secondary" disabled={displayedIdManagementPage <= 1} onClick={() => setIdManagementPage((page) => Math.max(1, page - 1))}>Previous</button>
                    <span>Page {displayedIdManagementPage} of {idManagementPageCount}</span>
                    <button type="button" className="btn secondary" disabled={displayedIdManagementPage >= idManagementPageCount} onClick={() => setIdManagementPage((page) => Math.min(idManagementPageCount, page + 1))}>Next</button>
                  </div>
                </div>
              </>
            ) : null}

            {activeSection === "id-templates" ? (
              <div className="admin-id-template-layout">
                <section className="admin-content-card admin-id-template-editor">
                  <div className="admin-section-head">
                    <div>
                      <p className="admin-card-label">Template designer</p>
                      <h3>{editingCardTemplateId ? "Edit ID card template" : "Create an ID card template"}</h3>
                    </div>
                    <button type="button" className="btn secondary" onClick={() => editCardTemplate(null)}>New template</button>
                  </div>
                  <p className="admin-id-template-help">Build a Blue Node ID with the brand colors, upload the founder signature, then edit either side in HTML. Member details and profile QR codes fill in automatically for volunteers and team users. Scripts and embedded pages are blocked for safety.</p>
                  <div className="admin-form-grid admin-id-template-form">
                    <label>
                      Template name
                      <input maxLength={60} value={cardTemplateForm.name || ""} onChange={(event) => setCardTemplateForm((current) => ({ ...current, name: event.target.value }))} placeholder="Blue Node Community" />
                    </label>
                    <label>
                      Founder name
                      <input maxLength={80} value={cardTemplateForm.founderName || ""} onChange={(event) => setCardTemplateForm((current) => ({ ...current, founderName: event.target.value }))} />
                    </label>
                    <label>
                      Founder title
                      <input maxLength={50} value={cardTemplateForm.founderTitle || ""} onChange={(event) => setCardTemplateForm((current) => ({ ...current, founderTitle: event.target.value }))} />
                    </label>
                    <label>
                      Return contact email
                      <input type="email" maxLength={120} value={cardTemplateForm.contactEmail || ""} onChange={(event) => setCardTemplateForm((current) => ({ ...current, contactEmail: event.target.value }))} />
                    </label>
                    <div className="admin-span-2 admin-founder-signature-field">
                      <label htmlFor="founder-signature-upload">Founder signature image (PNG recommended)</label>
                      <input id="founder-signature-upload" type="file" accept="image/png,image/jpeg,image/webp" onChange={handleFounderSignatureUpload} disabled={isUploadingFounderSignature} />
                      <span className="admin-field-hint">Upload a signature image up to 3 MB. It is stored in Cloudinary and added above the founder’s name on the back of the ID.</span>
                      {isUploadingFounderSignature ? <span className="admin-field-hint" role="status">Uploading signature…</span> : null}
                      {cardTemplateForm.founderSignatureUrl ? (
                        <div className="admin-founder-signature-preview">
                          <img src={cardTemplateForm.founderSignatureUrl} alt="Founder signature preview" />
                          <button type="button" className="btn secondary" onClick={() => setCardTemplateForm((current) => ({ ...current, founderSignatureUrl: "" }))}>Remove signature</button>
                        </div>
                      ) : null}
                    </div>
                    <label className="admin-id-color-field">
                      Main color
                      <span><input type="color" value={cardTemplateForm.primaryColor || "#1652bd"} onChange={(event) => setCardTemplateForm((current) => ({ ...current, primaryColor: event.target.value }))} />{cardTemplateForm.primaryColor}</span>
                    </label>
                    <label className="admin-id-color-field">
                      Accent color
                      <span><input type="color" value={cardTemplateForm.accentColor || "#ef7628"} onChange={(event) => setCardTemplateForm((current) => ({ ...current, accentColor: event.target.value }))} />{cardTemplateForm.accentColor}</span>
                    </label>
                    <label className="admin-span-2">
                      Back-of-card tagline
                      <textarea maxLength={140} rows={2} value={cardTemplateForm.tagline || ""} onChange={(event) => setCardTemplateForm((current) => ({ ...current, tagline: event.target.value }))} />
                    </label>
                    <details className="admin-span-2 admin-id-html-editor">
                      <summary>Edit front of the ID in HTML</summary>
                      <p>HTML and CSS are supported. Tokens: <code>{"{{name}}"}</code>, <code>{"{{position}}"}</code>, <code>{"{{volunteerId}}"}</code>, <code>{"{{memberType}}"}</code>, <code>{"{{idLabel}}"}</code>, <code>{"{{cardDisclaimer}}"}</code>, <code>{"{{photoUrl}}"}</code>, <code>{"{{qrCodeUrl}}"}</code>, <code>{"{{founderSignatureUrl}}"}</code>, <code>{"{{primaryColor}}"}</code>, <code>{"{{accentColor}}"}</code>.</p>
                      <textarea aria-label="Front ID HTML template" spellCheck={false} maxLength={16000} rows={14} value={cardTemplateForm.frontHtml || ""} onChange={(event) => setCardTemplateForm((current) => ({ ...current, frontHtml: event.target.value }))} />
                    </details>
                    <details className="admin-span-2 admin-id-html-editor">
                      <summary>Edit back of the ID in HTML</summary>
                      <p>Tokens: <code>{"{{tagline}}"}</code>, <code>{"{{contactEmail}}"}</code>, <code>{"{{profileUrl}}"}</code>, <code>{"{{qrCodeUrl}}"}</code>, <code>{"{{founderName}}"}</code>, <code>{"{{founderTitle}}"}</code>, <code>{"{{founderSignatureUrl}}"}</code>.</p>
                      <textarea aria-label="Back ID HTML template" spellCheck={false} maxLength={16000} rows={14} value={cardTemplateForm.backHtml || ""} onChange={(event) => setCardTemplateForm((current) => ({ ...current, backHtml: event.target.value }))} />
                    </details>
                  </div>
                  <div className="admin-id-template-preview" style={{ "--id-template-primary": cardTemplateForm.primaryColor || "#1652bd", "--id-template-accent": cardTemplateForm.accentColor || "#ef7628" }} aria-label="Template color preview">
                    <span>BLUE NODE FOUNDATION</span><b>VOLUNTEER ID</b><i />
                  </div>
                  <div className="admin-id-live-preview">
                    <p className="admin-card-label">Live preview</p>
                    <VolunteerIdCardSet
                      user={{ name: "Alex Volunteer", position: "Community Volunteer", volunteerCode: "BNF-VOL-001", photoUrl: "/assets/images/Bluenode.jpg", userType: "volunteer", cardTemplate: cardTemplateForm.id || "classic" }}
                      profileUrl={`${window.location.origin}/member/sample-profile`}
                      templates={[{ ...cardTemplateForm, id: cardTemplateForm.id || "classic" }]}
                    />
                  </div>
                  {cardTemplateNotice ? <p className="admin-field-hint" role="status">{cardTemplateNotice}</p> : null}
                  <button type="button" className="submit-btn" onClick={saveCardTemplate} disabled={isSavingCardTemplate || isUploadingFounderSignature}>
                    {isSavingCardTemplate ? "Saving template…" : editingCardTemplateId ? "Save template changes" : "Add template"}
                  </button>
                </section>

                <section className="admin-content-card admin-id-template-list">
                  <div className="admin-section-head">
                    <div><p className="admin-card-label">Saved designs</p><h3>Available ID templates</h3></div>
                  </div>
                  {(volunteerCardTemplates || []).map((template) => (
                    <article className="admin-id-template-item" key={template.id}>
                      <span className="admin-id-template-swatch" style={{ "--id-template-primary": template.primaryColor, "--id-template-accent": template.accentColor }} aria-hidden="true" />
                      <div><strong>{template.name}</strong><small>{template.id === "classic" || template.id === "modern" ? "Built-in template" : "Custom template"}</small></div>
                      <button type="button" className="btn secondary" onClick={() => editCardTemplate(template)}>Edit</button>
                      {template.id !== "classic" && template.id !== "modern" ? <button type="button" className="btn danger" onClick={() => deleteCardTemplate(template)}>Delete</button> : null}
                    </article>
                  ))}
                  {!volunteerCardTemplates?.length ? <p className="admin-field-hint">Templates will appear here after the database migration is applied.</p> : null}
                </section>
              </div>
            ) : null}
          </div>
        </div>
      </section>

      {eventModalOpen ? (
        <ModalShell
          title={editingEvent ? "Edit event" : "Create event"}
          subtitle={editingEvent ? "Editing" : "New content"}
          onClose={resetEventModal}
          footer={
            <>
              <button type="button" className="btn secondary" onClick={resetEventModal}>
                Cancel
              </button>
              <button type="button" className="submit-btn" onClick={saveEvent}>
                Save event
              </button>
            </>
          }
        >
          <div className="admin-form-grid admin-modal-form-grid">
            <label className="admin-span-2">
              Event title
              <input
                value={eventFormState.title}
                onChange={(event) => setEventFormState((current) => ({ ...current, title: event.target.value }))}
              />
            </label>
            <label>
              Location
              <input
                value={eventFormState.location}
                onChange={(event) => setEventFormState((current) => ({ ...current, location: event.target.value }))}
              />
            </label>
            <label>
              Event date and time
              <input
                type="datetime-local"
                value={eventFormState.dateTime}
                onChange={(event) => setEventFormState((current) => ({ ...current, dateTime: event.target.value }))}
              />
            </label>
            <label className="admin-span-2">
              Flyer image URL, Drive link, or ID
              <input
                value={eventFormState.flyerImage}
                onChange={(event) => setEventFormState((current) => ({ ...current, flyerImage: event.target.value }))}
              />
            </label>
            <label className="admin-span-2">
              Description
              <textarea
                rows="5"
                value={eventFormState.description}
                onChange={(event) => setEventFormState((current) => ({ ...current, description: event.target.value }))}
              />
            </label>
            <fieldset className="admin-span-2 admin-event-banner-fields">
              <legend>Upcoming event alert banner</legend>
              <label className="admin-event-banner-toggle">
                <input type="checkbox" checked={eventFormState.bannerEnabled !== false} onChange={(event) => setEventFormState((current) => ({ ...current, bannerEnabled: event.target.checked }))} />
                Show the red alert banner before this event
              </label>
              <div className="admin-form-grid">
                <label>
                  Start showing (days before)
                  <input type="number" min="1" max="60" value={eventFormState.bannerDaysBefore || 15} onChange={(event) => setEventFormState((current) => ({ ...current, bannerDaysBefore: event.target.value }))} />
                </label>
                <label>
                  Banner action label (optional)
                  <input maxLength={40} value={eventFormState.bannerCtaLabel || ""} onChange={(event) => setEventFormState((current) => ({ ...current, bannerCtaLabel: event.target.value }))} placeholder="View event details" />
                </label>
                <label className="admin-span-2">
                  Scrolling banner message (optional)
                  <input maxLength={180} value={eventFormState.bannerMessage || ""} onChange={(event) => setEventFormState((current) => ({ ...current, bannerMessage: event.target.value }))} placeholder="Leave blank to show the event title, date, and location" />
                </label>
                <label className="admin-span-2">
                  Hover/tap details (optional)
                  <textarea rows="3" maxLength={700} value={eventFormState.bannerInfo || ""} onChange={(event) => setEventFormState((current) => ({ ...current, bannerInfo: event.target.value }))} placeholder="Extra information to show when visitors open Event info" />
                </label>
                <label className="admin-span-2">
                  Banner action link (optional)
                  <input type="text" maxLength={300} value={eventFormState.bannerCtaUrl || ""} onChange={(event) => setEventFormState((current) => ({ ...current, bannerCtaUrl: event.target.value }))} placeholder="https://… or /event/…" />
                </label>
              </div>
              <p className="admin-field-hint">The red banner appears on the Events page for the earliest upcoming event when it reaches this lead time. It scrolls right to left; visitors can hover, focus, or tap Event info for details.</p>
            </fieldset>
          </div>
        </ModalShell>
      ) : null}

      {programModalOpen ? (
        <ModalShell
          title={editingProgram ? "Edit program" : "Create program"}
          subtitle={editingProgram ? "Editing" : "New content"}
          onClose={resetProgramModal}
          footer={
            <>
              <button type="button" className="btn secondary" onClick={resetProgramModal}>
                Cancel
              </button>
              <button type="button" className="submit-btn" onClick={saveProgram}>
                Save program
              </button>
            </>
          }
        >
          <div className="admin-form-grid admin-modal-form-grid">
            <label className="admin-span-2">
              Program title
              <input
                value={programFormState.title}
                onChange={(event) => setProgramFormState((current) => ({ ...current, title: event.target.value }))}
              />
            </label>
            <label className="admin-span-2">
              Slug
              <input
                value={programFormState.slug}
                onChange={(event) => setProgramFormState((current) => ({ ...current, slug: event.target.value }))}
              />
            </label>
            <label className="admin-span-2">
              Cover image URL, Drive link, or ID
              <input
                value={programFormState.imageId}
                onChange={(event) => setProgramFormState((current) => ({ ...current, imageId: event.target.value }))}
              />
            </label>
            <div className="admin-span-2 admin-gallery-editor">
              <div className="admin-gallery-editor-head">
                <div>
                  <p className="admin-card-label">Gallery content</p>
                  <strong>Program gallery images</strong>
                  <p className="admin-field-hint">Add one image ID or Drive link per row. Programs can have multiple gallery images, and we will save them in the order shown here.</p>
                </div>
                <button
                  type="button"
                  className="admin-gallery-add-button"
                  onClick={addProgramGalleryImage}
                  title="Add another image"
                  aria-label="Add another image"
                >
                  <span aria-hidden="true">+</span>
                </button>
              </div>

              <div className="admin-gallery-list">
                {(programFormState.galleryImageIds.length ? programFormState.galleryImageIds : [""]).map((imageId, index) => (
                  <div className="admin-gallery-row" key={`${index}-${imageId || "blank"}`}>
                    <div className="admin-gallery-row-fields">
                      <input
                        value={imageId}
                        placeholder="Drive file ID or image URL"
                        onChange={(event) => updateProgramGalleryImage(index, event.target.value)}
                      />
                      <button
                        type="button"
                        className="btn danger admin-gallery-remove"
                        onClick={() => removeProgramGalleryImage(index)}
                        disabled={programFormState.galleryImageIds.length <= 1}
                      >
                        Remove
                      </button>
                    </div>
                    {imageId ? (
                      <div className="admin-gallery-preview">
                        <ManagedImage source={imageId} alt={`Gallery preview ${index + 1}`} />
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
            </div>
            <label className="admin-span-2">
              Program body
              <textarea
                rows="5"
                value={programFormState.body}
                onChange={(event) => setProgramFormState((current) => ({ ...current, body: event.target.value }))}
              />
            </label>
          </div>
        </ModalShell>
      ) : null}

      {galleryModalOpen && galleryEditorState ? (
        <ModalShell
          title="Manage gallery images"
          subtitle={galleryEditorProgram ? galleryEditorProgram.title : "Gallery content"}
          onClose={resetGalleryModal}
          footer={
            <>
              <button type="button" className="btn secondary" onClick={resetGalleryModal}>
                Cancel
              </button>
              <button type="button" className="submit-btn" onClick={saveGalleryChanges}>
                Save gallery
              </button>
            </>
          }
        >
          <div className="admin-form-grid admin-modal-form-grid">
            <div className="admin-span-2 admin-gallery-editor">
              <div className="admin-gallery-add-row">
                <label className="admin-span-2">
                  Add image or more images
                  <textarea
                    rows="4"
                    placeholder="Paste one image ID or URL per line, or separate multiple values with commas"
                    value={galleryAddDraft}
                    onChange={(event) => setGalleryAddDraft(event.target.value)}
                  />
                </label>
                <p className="admin-field-hint">
                  Paste one or many Google Drive IDs, links, or image URLs. Click the plus button to append them to this program.
                </p>
                <button
                  type="button"
                  className="admin-gallery-add-button"
                  onClick={appendGalleryDraft}
                  title="Add another image"
                  aria-label="Add another image"
                >
                  <span aria-hidden="true">+</span>
                </button>
              </div>

              <div className="admin-gallery-list">
                {galleryEditorState.galleryImageIds.length ? (
                  galleryEditorState.galleryImageIds.map((imageId, index) => (
                    <div className="admin-gallery-row" key={`${galleryEditorState.slug}-${index}-${imageId || "blank"}`}>
                      <div className="admin-gallery-row-fields">
                        <input
                          value={imageId}
                          placeholder="Drive file ID or image URL"
                          onChange={(event) => updateGalleryImage(index, event.target.value)}
                        />
                        <button
                          type="button"
                          className="btn danger admin-gallery-remove"
                          onClick={() => removeGalleryImageRow(index)}
                        >
                          Remove
                        </button>
                      </div>
                      {imageId ? (
                        <div className="admin-gallery-preview">
                          <ManagedImage source={imageId} alt={`Gallery preview ${index + 1}`} />
                        </div>
                      ) : null}
                    </div>
                  ))
                ) : (
                  <p className="admin-field-hint">This gallery has no images yet. Add one above to begin.</p>
                )}
              </div>

              <button
                type="button"
                className="admin-gallery-add-button"
                onClick={addGalleryImageRow}
                title="Add another image"
                aria-label="Add another image"
              >
                <span aria-hidden="true">+</span>
              </button>
            </div>
          </div>
        </ModalShell>
      ) : null}

      {volunteerModalOpen && editingVolunteer ? (
        <ModalShell
          title={`Manage ${editingVolunteer.name}`}
          subtitle="Volunteer profile"
          onClose={() => setVolunteerModalOpen(false)}
          footer={
            <>
              <button type="button" className="btn secondary" onClick={() => setVolunteerModalOpen(false)}>Close</button>
              <button type="button" className="submit-btn" onClick={saveVolunteerProfile}>Save volunteer</button>
            </>
          }
        >
          <div className="admin-form-grid admin-modal-form-grid">
            <div className="admin-span-2 admin-volunteer-detail-intro">
              {editingVolunteer.photoUrl ? <img src={editingVolunteer.photoUrl} alt={`${editingVolunteer.name} profile`} /> : <span className="admin-volunteer-detail-placeholder">Volunteer</span>}
              <div><strong>{editingVolunteer.name}</strong><span>{editingVolunteer.email || "No email"}</span><span>{editingVolunteer.phoneNumber || "No phone number"}</span><span>{editingVolunteer.location || "No location"} · Applied {formatEventDate(editingVolunteer.createdAt)}</span></div>
            </div>
            <label>
              Volunteer ID
              <input value={volunteerFormState.volunteerCode} onChange={(event) => setVolunteerFormState((current) => ({ ...current, volunteerCode: event.target.value }))} placeholder="BNF-VOL-001" />
              <span className="admin-field-hint">This number is printed on the card and must be unique.</span>
            </label>
            <label>
              Position
              <input value={volunteerFormState.position} onChange={(event) => setVolunteerFormState((current) => ({ ...current, position: event.target.value }))} placeholder="Community Volunteer" />
            </label>
            <label>
              Profile status
              <select value={volunteerFormState.status} onChange={(event) => setVolunteerFormState((current) => ({ ...current, status: event.target.value }))}>
                <option value="pending">Pending</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </label>
            <p className="admin-span-2 admin-field-hint">Public profile consent: {editingVolunteer.publicProfileConsent ? "Recorded" : "Not recorded"}. Activating this volunteer creates or updates their linked member user profile{editingVolunteer.userId ? ` (${editingVolunteer.userId})` : ""}.</p>
            <label className="admin-span-2">
              About the volunteer (optional)
              <textarea rows="3" maxLength="600" value={volunteerFormState.about} onChange={(event) => setVolunteerFormState((current) => ({ ...current, about: event.target.value }))} placeholder="A short introduction or description of their work" />
            </label>
            <label>
              Occupation (optional)
              <input value={volunteerFormState.occupation} onChange={(event) => setVolunteerFormState((current) => ({ ...current, occupation: event.target.value }))} placeholder="Teacher, nurse, student…" />
            </label>
            <div className="admin-form-field">
              <span>Date of birth (private, optional)</span>
              <div className="admin-form-grid">
                <input aria-label="Birth day" type="number" min="1" max="31" placeholder="Day" value={volunteerFormState.birthDay} onChange={(event) => setVolunteerFormState((current) => ({ ...current, birthDay: event.target.value }))} />
                <input aria-label="Birth month" type="number" min="1" max="12" placeholder="Month" value={volunteerFormState.birthMonth} onChange={(event) => setVolunteerFormState((current) => ({ ...current, birthMonth: event.target.value }))} />
                <input aria-label="Birth year" type="number" min="1900" max="2100" placeholder="Year" value={volunteerFormState.birthYear} onChange={(event) => setVolunteerFormState((current) => ({ ...current, birthYear: event.target.value }))} />
              </div>
            </div>
            <label className="admin-span-2">
              Full address (private, optional)
              <textarea rows="2" value={volunteerFormState.address} onChange={(event) => setVolunteerFormState((current) => ({ ...current, address: event.target.value }))} placeholder="Full address (never shown on the public profile)" />
            </label>
            <p className="admin-span-2 admin-field-hint">Optional public details and social links appear only when the volunteer has separately consented. Date of birth and full address always stay private.</p>
            <p className="admin-span-2 admin-field-hint">Optional details consent: {editingVolunteer.publicDetailsConsent ? "Recorded" : "Not recorded — the public profile will show only their name, photo, and role."}</p>
            <label>
              Website URL
              <input type="url" value={volunteerFormState.socialLinks.website || ""} onChange={(event) => setVolunteerFormState((current) => ({ ...current, socialLinks: { ...current.socialLinks, website: event.target.value } }))} placeholder="https://" />
            </label>
            <label>
              Facebook URL
              <input type="url" value={volunteerFormState.socialLinks.facebook || ""} onChange={(event) => setVolunteerFormState((current) => ({ ...current, socialLinks: { ...current.socialLinks, facebook: event.target.value } }))} placeholder="https://facebook.com/…" />
            </label>
            <label>
              Instagram URL
              <input type="url" value={volunteerFormState.socialLinks.instagram || ""} onChange={(event) => setVolunteerFormState((current) => ({ ...current, socialLinks: { ...current.socialLinks, instagram: event.target.value } }))} placeholder="https://instagram.com/…" />
            </label>
            <label>
              LinkedIn URL
              <input type="url" value={volunteerFormState.socialLinks.linkedin || ""} onChange={(event) => setVolunteerFormState((current) => ({ ...current, socialLinks: { ...current.socialLinks, linkedin: event.target.value } }))} placeholder="https://linkedin.com/…" />
            </label>
            <label>
              X URL
              <input type="url" value={volunteerFormState.socialLinks.x || ""} onChange={(event) => setVolunteerFormState((current) => ({ ...current, socialLinks: { ...current.socialLinks, x: event.target.value } }))} placeholder="https://x.com/…" />
            </label>
            <label>
              TikTok URL
              <input type="url" value={volunteerFormState.socialLinks.tiktok || ""} onChange={(event) => setVolunteerFormState((current) => ({ ...current, socialLinks: { ...current.socialLinks, tiktok: event.target.value } }))} placeholder="https://tiktok.com/@…" />
            </label>
            {volunteerNotice ? <p className="admin-span-2 admin-field-hint" role="status">{volunteerNotice}</p> : null}
            {volunteerFormState.status === "active" && editingVolunteer.profileToken ? (
                      <div className="admin-span-2">
                <VolunteerIdCardSet
                  user={{
                    ...editingVolunteer,
                    position: volunteerFormState.position,
                    volunteerCode: volunteerFormState.volunteerCode,
                    cardTemplate: volunteerFormState.cardTemplate
                  }}
                  profileUrl={`${window.location.origin}/member/${editingVolunteer.profileToken}`}
                  templates={volunteerCardTemplates}
                />
              </div>
            ) : null}
            {volunteerFormState.status === "active" && editingVolunteer.profileToken ? (
              <div className="admin-span-2 volunteer-profile-link-row">
                <a href={`/member/${editingVolunteer.profileToken}`} target="_blank" rel="noreferrer">Open member profile</a>
                <button type="button" className="btn secondary" onClick={copyVolunteerProfileLink}>{volunteerLinkCopied ? "Link copied" : "Copy profile link"}</button>
                <button type="button" className="btn secondary" onClick={resendVolunteerApprovalEmail}>Resend approval email</button>
              </div>
            ) : null}
          </div>
        </ModalShell>
      ) : null}

      {userModalOpen ? (
        <ModalShell
          title={convertingVolunteer ? "Convert volunteer to member" : editingUser ? "Edit user" : "Create user"}
          subtitle={convertingVolunteer ? "Volunteer conversion" : editingUser ? "Editing" : "New content"}
          onClose={resetUserModal}
          footer={
            <>
              <button type="button" className="btn secondary" onClick={resetUserModal}>
                Cancel
              </button>
              <button type="button" className="submit-btn" onClick={saveUser}>
                Save user
              </button>
            </>
          }
        >
          <div className="admin-form-grid admin-modal-form-grid">
            <label className="admin-span-2">
              Full name
              <input
                value={userFormState.name}
                onChange={(event) => setUserFormState((current) => ({ ...current, name: event.target.value }))}
              />
            </label>
            <label className="admin-span-2">
              Portfolio
              <select
                value={userFormState.portfolioId}
                onChange={(event) => setUserFormState((current) => ({ ...current, portfolioId: event.target.value }))}
              >
                {portfolioChoices.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Display order
              <input
                type="number"
                min="1"
                step="1"
                value={userFormState.displayOrder}
                onChange={(event) => setUserFormState((current) => ({ ...current, displayOrder: event.target.value }))}
              />
            </label>
            <p className="admin-span-2 admin-field-hint">
              Lower numbers appear first on the team page and in the admin list.
            </p>
            <label className="admin-span-2">
              Image URL, Drive link, or ID
              <input
                value={userFormState.imageUrl}
                onChange={(event) => setUserFormState((current) => ({ ...current, imageUrl: event.target.value }))}
              />
            </label>
            <label>
              Phone number
              <input
                value={userFormState.phoneNumber}
                onChange={(event) => setUserFormState((current) => ({ ...current, phoneNumber: event.target.value }))}
              />
            </label>
            <label>
              Email
              <input
                type="email"
                value={userFormState.email}
                onChange={(event) => setUserFormState((current) => ({ ...current, email: event.target.value }))}
              />
            </label>
            <label className="admin-span-2">
              Career
              <select
                value={userFormState.career}
                onChange={(event) =>
                  setUserFormState((current) => ({
                    ...current,
                    career: event.target.value,
                    careerOther: event.target.value === "Other" ? current.careerOther : ""
                  }))
                }
              >
                {careerOptions.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </label>
            {userFormState.career === "Other" ? (
              <label className="admin-span-2">
                Other career
                <input
                  value={userFormState.careerOther}
                  onChange={(event) =>
                    setUserFormState((current) => ({ ...current, careerOther: event.target.value }))
                  }
                />
              </label>
            ) : null}
          </div>
        </ModalShell>
      ) : null}

      {portfolioModalOpen ? (
        <ModalShell
          title={editingPortfolio ? "Edit portfolio" : "Create portfolio"}
          subtitle={editingPortfolio ? "Editing" : "New content"}
          onClose={resetPortfolioModal}
          footer={
            <>
              <button type="button" className="btn secondary" onClick={resetPortfolioModal}>
                Cancel
              </button>
              <button type="button" className="submit-btn" onClick={savePortfolio}>
                Save portfolio
              </button>
            </>
          }
        >
          <div className="admin-form-grid admin-modal-form-grid">
            <label className="admin-span-2">
              Portfolio name
              <input
                value={portfolioFormState.label}
                onChange={(event) => setPortfolioFormState((current) => ({ ...current, label: event.target.value }))}
              />
            </label>
            <label>
              Display order
              <input
                type="number"
                min="1"
                step="1"
                value={portfolioFormState.displayOrder}
                onChange={(event) =>
                  setPortfolioFormState((current) => ({ ...current, displayOrder: event.target.value }))
                }
              />
            </label>
            <p className="admin-span-2 admin-field-hint">
              Lower numbers appear first on the team page and homepage.
            </p>
          </div>
        </ModalShell>
      ) : null}

      {socialModalOpen ? (
        <ModalShell
          title={editingSocialLink ? "Edit social link" : "Create social link"}
          subtitle={editingSocialLink ? "Editing" : "New content"}
          onClose={resetSocialModal}
          footer={
            <>
              <button type="button" className="btn secondary" onClick={resetSocialModal}>
                Cancel
              </button>
              <button type="button" className="submit-btn" onClick={saveSocialLink}>
                Save social link
              </button>
            </>
          }
        >
          <div className="admin-form-grid admin-modal-form-grid">
            <label className="admin-span-2">
              Platform name
              <input
                value={socialFormState.name}
                onChange={(event) => setSocialFormState((current) => ({ ...current, name: event.target.value }))}
              />
            </label>
            <label className="admin-span-2">
              Link
              <input
                value={socialFormState.href}
                onChange={(event) => setSocialFormState((current) => ({ ...current, href: event.target.value }))}
              />
            </label>
            <label>
              Icon
              <select
                value={socialFormState.icon}
                onChange={(event) => setSocialFormState((current) => ({ ...current, icon: event.target.value }))}
              >
                {socialIconOptions.map((icon) => (
                  <option key={icon} value={icon}>
                    {icon}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Handle
              <input
                value={socialFormState.handle}
                onChange={(event) => setSocialFormState((current) => ({ ...current, handle: event.target.value }))}
              />
            </label>
            <label className="admin-span-2">
              Description
              <textarea
                rows="4"
                value={socialFormState.description}
                onChange={(event) =>
                  setSocialFormState((current) => ({ ...current, description: event.target.value }))
                }
              />
            </label>
          </div>
        </ModalShell>
      ) : null}

      {deleteTarget ? (
        <div className="admin-modal-overlay" role="presentation" onClick={() => setDeleteTarget(null)}>
          <div className="admin-modal admin-confirm-modal" role="dialog" aria-modal="true" onClick={(event) => event.stopPropagation()}>
            <div className="admin-modal-header">
              <div>
                <p className="admin-card-label">Confirm delete</p>
                <h3>Delete {deleteTarget.label}</h3>
              </div>
              <button type="button" className="admin-modal-close" onClick={() => setDeleteTarget(null)} aria-label="Close modal">
                ×
              </button>
            </div>
            <p className="admin-modal-copy">
              This action cannot be undone. Are you sure you want to permanently delete this item?
            </p>
            <div className="admin-modal-footer">
              <button type="button" className="btn secondary" onClick={() => setDeleteTarget(null)}>
                No, keep it
              </button>
              <button type="button" className="btn danger" onClick={confirmDelete}>
                Yes, delete
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </main>
  );
}
