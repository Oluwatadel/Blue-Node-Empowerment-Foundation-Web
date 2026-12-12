import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  aboutCards,
  HOME_HERO_IMAGE_ID,
  quickLinks,
  volunteerBenefits,
  VOLUNTEER_HERO_IMAGE_ID
} from "../content/siteContent.js";
import {
  getDriveThumbnailUrl,
  formatEventDate,
  isUpcomingEvent,
  getPortfolioCategoryByIdOrLabel,
  isExternalLink,
  normalizePortfolioValue,
  normalizePortfolioCategories,
  sortTeamEntries
} from "../lib/siteUtils.js";
import { AutoPlayCarousel, Countdown, DriveImage, ManagedImage, PageShell, SocialIcon, VolunteerIdCardSet } from "./shared.jsx";
import { fetchVolunteerIdDownload, fetchVolunteerProfile, uploadVolunteerPhoto } from "../lib/contentApi.js";

function normalizeUsersForView(users = [], portfolios = []) {
  const normalizedPortfolios = normalizePortfolioCategories(portfolios);

  return users.map((entry) => ({
    id: entry.id,
    user: (() => {
      const user = entry.user ?? entry;
      const portfolio = getPortfolioCategoryByIdOrLabel(user.portfolioId || user.portfolio, normalizedPortfolios);
      return {
        ...user,
        portfolioId: portfolio?.id || user.portfolioId || "",
        portfolio: portfolio?.label || normalizePortfolioValue(user.portfolio)
      };
    })()
  }));
}

function groupUsersByPortfolio(users = [], portfolios = []) {
  const normalizedPortfolios = normalizePortfolioCategories(portfolios);
  const normalizedUsers = normalizeUsersForView(users, normalizedPortfolios);

  return normalizedPortfolios
    .map((portfolio) => ({
      portfolio,
      users: sortTeamEntries(
        normalizedUsers.filter((entry) => {
          const userPortfolio = entry.user ?? entry;
          return userPortfolio.portfolioId === portfolio.id || userPortfolio.portfolio === portfolio.label;
        }),
        normalizedPortfolios
      )
    }))
    .filter((group) => group.users.length > 0);
}

function TeamCard({ entry }) {
  const user = entry.user ?? entry;

  return (
    <article className="team-card" key={entry.id || user.name}>
      <ManagedImage source={user.imageUrl || "/assets/images/Bluenode.jpg"} alt={user.name} className="team-photo" />
      <div className="team-card-copy">
        <strong>{user.name}</strong>
        <span>{user.portfolio}</span>
      </div>
    </article>
  );
}

function QuickLinksSection() {
  return (
    <section className="section-shell quick-links-section">
      <div className="section-heading">
        <p className="section-kicker">Quick links</p>
        <h2>Move quickly to the pages people need most.</h2>
      </div>

      <div className="quick-links-grid">
        {quickLinks.map((link) => (
          <a className="quick-link-card" href={link.href} key={link.label}>
            <span className="quick-link-kicker">{link.kicker}</span>
            <strong>{link.label}</strong>
          </a>
        ))}
      </div>
    </section>
  );
}

function UpcomingEventsSection({ events }) {
  const [activeEventIndex, setActiveEventIndex] = useState(0);
  const touchStartX = useRef(null);
  const upcomingEvents = events
    .filter((event) => isUpcomingEvent(event))
    .sort((left, right) => new Date(left.dateTime) - new Date(right.dateTime))
    .slice(0, 3);
  const featuredEvent = upcomingEvents[activeEventIndex] ?? upcomingEvents[0] ?? null;

  useEffect(() => {
    setActiveEventIndex(0);
  }, [upcomingEvents.length]);

  function showPrevious() {
    setActiveEventIndex((index) => index <= 0 ? upcomingEvents.length - 1 : index - 1);
  }

  function showNext() {
    setActiveEventIndex((index) => index >= upcomingEvents.length - 1 ? 0 : index + 1);
  }

  function handleSwipeEnd(event) {
    if (touchStartX.current === null) return;
    const delta = event.changedTouches[0].clientX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(delta) > 45) (delta > 0 ? showPrevious : showNext)();
  }

  if (upcomingEvents.length === 0) {
    return (
      <section className="section-shell event-spotlight">
        <div className="event-hero">
          <p className="event-pill">Upcoming events</p>
          <h2>Watch out for upcoming events.</h2>
          <p className="event-summary">
            There are no published events right now, but fresh outreach dates will appear here as soon as they are added.
          </p>
        </div>
      </section>
    );
  }

  return (
    <section className="section-shell event-spotlight">
      <div className="event-hero">
        <p className="event-pill">Upcoming events</p>
        <h2>Join the next Blue Node outreach and watch the countdown live.</h2>
        <p className="event-summary">
          Featured events are managed from the admin dashboard and update automatically on this home page.
        </p>
        {featuredEvent ? (
          <a className="event-summary-link" href="/events">
            Open all events
          </a>
        ) : null}
      </div>

      <div className="event-carousel">
        {upcomingEvents.length > 1 ? (
          <button type="button" className="event-carousel-arrow" onClick={showPrevious} aria-label="Show previous event">‹</button>
        ) : null}
        <div
          className="event-carousel-viewport"
          onTouchStart={(event) => { touchStartX.current = event.touches[0].clientX; }}
          onTouchEnd={handleSwipeEnd}
        >
          <div className="event-carousel-track" style={{ transform: `translateX(-${activeEventIndex * (100 / upcomingEvents.length)}%)` }}>
            {upcomingEvents.map((event, index) => (
              <div className="event-carousel-slide" key={event.id} aria-hidden={index !== activeEventIndex}>
                <article className="event-card">
                  <a className="event-card-fill" href={`/event/${event.id}`} aria-label={`Open ${event.title} event page`}>
                    <ManagedImage source={event.flyerImage || "/assets/images/Bluenode.jpg"} alt={`${event.title} flyer`} className="event-flyer" />
                    <div className="event-card-body">
                      <div className="event-card-top">
                        <span className="event-badge">{index === 0 ? "Next up" : "Coming up"}</span>
                        <p className="event-date">{formatEventDate(event.dateTime)}</p>
                      </div>
                      <h3>{event.title}</h3>
                      <p className="event-location">{event.location}</p>
                      <Countdown dateTime={event.dateTime} />
                      <span className="event-detail-link">View event details</span>
                    </div>
                  </a>
                </article>
              </div>
            ))}
          </div>
        </div>
        {upcomingEvents.length > 1 ? (
          <button type="button" className="event-carousel-arrow" onClick={showNext} aria-label="Show next event">›</button>
        ) : null}
      </div>
      {upcomingEvents.length > 1 ? (
        <div className="event-carousel-dots" role="group" aria-label="Choose an upcoming event">
          {upcomingEvents.map((event, index) => (
            <button
              key={event.id}
              type="button"
              className={index === activeEventIndex ? "event-carousel-dot active" : "event-carousel-dot"}
              aria-label={`Show event ${index + 1}: ${event.title}`}
              aria-current={index === activeEventIndex ? "true" : undefined}
              onClick={() => setActiveEventIndex(index)}
            />
          ))}
        </div>
      ) : null}
    </section>
  );
}

function HomeTeamSection({ users, portfolios, onOpenTeamPage }) {
  const [activeSlide, setActiveSlide] = useState(0);

  if (!Array.isArray(users) || users.length === 0) {
    return null;
  }

  const featuredUsers = sortTeamEntries(users, portfolios).slice(0, 4);
  const showSeeMoreButton = users.length > featuredUsers.length;
  const showPrevious = () => setActiveSlide((current) => (current === 0 ? featuredUsers.length - 1 : current - 1));
  const showNext = () => setActiveSlide((current) => (current + 1) % featuredUsers.length);

  return (
    <section className="section-shell home-team-preview">
      <div className="section-heading">
        <p className="section-kicker">Our team</p>
        <h2>Meet the people leading the work behind Blue Node.</h2>
      </div>

      <div className="home-team-carousel" aria-label="Blue Node leadership">
        <button type="button" className="home-team-arrow" onClick={showPrevious} aria-label="Show previous team member">
          <span aria-hidden="true">‹</span>
        </button>
        <div className="home-team-viewport">
          <div className="home-team-track" style={{ transform: `translateX(-${activeSlide * 100}%)` }}>
            {featuredUsers.map((entry, index) => (
              <div className="home-team-slide" key={entry.id || entry.user?.name || entry.name} aria-hidden={index !== activeSlide}>
                <TeamCard entry={entry} />
              </div>
            ))}
          </div>
        </div>
        <button type="button" className="home-team-arrow" onClick={showNext} aria-label="Show next team member">
          <span aria-hidden="true">›</span>
        </button>
      </div>
      <div className="home-team-pagination" aria-label="Choose a team member">
        {featuredUsers.map((entry, index) => (
          <button
            type="button"
            key={entry.id || entry.user?.name || entry.name}
            className={index === activeSlide ? "home-team-dot active" : "home-team-dot"}
            aria-label={`Show ${entry.user?.name || entry.name}`}
            aria-current={index === activeSlide ? "true" : undefined}
            onClick={() => setActiveSlide(index)}
          />
        ))}
      </div>

      {showSeeMoreButton ? (
        <div className="team-section-footer">
          <button type="button" className="btn primary" onClick={onOpenTeamPage} aria-label="Open the full team page">
            View more
          </button>
        </div>
      ) : null}
    </section>
  );
}

export function HomePage({ events, programs, users, portfolios, isMobile, onOpenTeamPage }) {
  const heroBackground = getDriveThumbnailUrl(HOME_HERO_IMAGE_ID);
  const normalizedUsers = normalizeUsersForView(users, portfolios);

  return (
    <>
      <main>
        <section className="hero" id="home">
          <div className="hero-copy" style={{ "--hero-image": `url("${heroBackground}")` }}>
            <p className="eyebrow">Blue Node Foundation</p>
            <h1>Supporting lives, Strengthening communities</h1>
            <p className="hero-text">
             We combine compassion with action through education support, medical outreach, empowerment program and practial humanitarian care.
            </p>
            <div className="hero-actions">
              <a className="btn primary" href="/programs">
                Explore Programs
              </a>
              <a className="btn secondary" href="/contact">
                Partner With Us
              </a>
            </div>
          </div>
        </section>

        <UpcomingEventsSection events={events} />

        <section className="section-shell home-program-preview">
          <div className="section-heading">
            <p className="section-kicker">Featured programs</p>
            <h2>{programs.length} active outreach areas connected to real photo galleries.</h2>
          </div>

          <AutoPlayCarousel
            items={programs.slice(0, 6)}
            className="program-preview-grid"
            isMobile={isMobile}
            ariaLabel="Featured programs"
            renderItem={(program) => (
              <a className="program-preview-card" href={`/program/${program.slug}`} key={program.slug}>
                <DriveImage fileId={program.imageId} alt={program.title} />
                <div className="program-preview-copy">
                  <strong>{program.title}</strong>
                  <span>Open gallery</span>
                </div>
              </a>
            )}
          />
        </section>

        <HomeTeamSection users={normalizedUsers} portfolios={portfolios} onOpenTeamPage={onOpenTeamPage} />
        <QuickLinksSection />
      </main>
    </>
  );
}

export function AboutPage({ users = [], portfolios = [] }) {
  const featuredUsers = sortTeamEntries(normalizeUsersForView(users, portfolios), portfolios).slice(0, 4);

  return (
    <PageShell
      kicker="About us"
      title="A foundation rooted in service, dignity, and measurable community impact."
      body="Blue Node Foundation exists to respond with compassion and structure, turning support into practical help for children, women, and families."
    >
      <div className="about-grid">
        {aboutCards.map((card) => (
          <article className="info-card" key={card.title}>
            <h3>{card.title}</h3>
            <p>{card.body}</p>
          </article>
        ))}
      </div>

      <section className="section-shell team-section">
        <div className="section-heading">
          <p className="section-kicker">Our team</p>
          <h2>The people shaping Blue Node's day-to-day work.</h2>
          <p className="page-intro">
            A 10-person team keeps the foundation moving through outreach planning, partnerships,
            communication, and on-the-ground support.
          </p>
        </div>

        <div className="team-grid">
          {featuredUsers.map((entry) => (
            <TeamCard key={entry.id || entry.user.name} entry={entry} />
          ))}
        </div>

      </section>
    </PageShell>
  );
}

export function TeamPage({ users = [], portfolios = [] }) {
  const groupedUsers = groupUsersByPortfolio(users, portfolios);

  return (
    <PageShell
      kicker="Team"
      title="Meet the people behind Blue Node Foundation."
      body="This page brings together the executive team, support crew, and wider members in one place."
    >
      {groupedUsers.map((group) => (
        <section className="section-shell team-section" key={group.portfolio.id}>
          <div className="section-heading">
            <p className="section-kicker">Portfolio</p>
            <h2>{group.portfolio.label}.</h2>
          </div>
          <div className="team-grid">
            {group.users.map((entry) => (
              <TeamCard key={entry.id || entry.user.name} entry={entry} />
            ))}
          </div>
        </section>
      ))}
    </PageShell>
  );
}

export function ProgramsPage({ programs, cardsPerView, currentSlide, maxSlide, goToSlide, showPrevious, showNext }) {
  return (
    <PageShell
      kicker="Our programs"
      title="Focused initiatives that respond to urgent needs and create lasting change."
      body="Each program opens its own photo gallery, so visitors can explore real activity from every outreach area."
    >
      <div className="section-heading program-heading">
        <div />
        <div className="program-controls" aria-label="Program slider controls">
          <button type="button" className="slider-button" onClick={showPrevious} aria-label="Previous program">
            {"<"}
          </button>
          <button type="button" className="slider-button" onClick={showNext} aria-label="Next program">
            {">"}
          </button>
        </div>
      </div>

      <div className="program-carousel">
        <div
          className="program-track"
          style={{
            transform: `translateX(-${(currentSlide * 100) / cardsPerView}%)`
          }}
        >
          {programs.map((program) => (
            <article
              className="program-card"
              key={program.slug}
              style={{ flexBasis: `${100 / cardsPerView}%` }}
            >
              <DriveImage fileId={program.imageId} alt={program.title} />
              <div className="program-copy">
                <h3>
                  <a className="program-link" href={`/program/${program.slug}`}>
                    {program.title}
                  </a>
                </h3>
                <p>{program.body}</p>
                <a className="program-gallery-link" href={`/program/${program.slug}`}>
                  View photo gallery
                </a>
              </div>
            </article>
          ))}
        </div>
      </div>

      <div className="program-dots" aria-label="Program slides">
        {Array.from({ length: maxSlide + 1 }, (_, index) => (
          <button
            key={index}
            type="button"
            className={index === currentSlide ? "program-dot active" : "program-dot"}
            aria-label={`Show program slide ${index + 1}`}
            onClick={() => goToSlide(index)}
          />
        ))}
      </div>
    </PageShell>
  );
}

export function ImpactPage() {
  return (
    <PageShell
      kicker="Our impact"
      title="Lives touched through consistent outreach, support, and community trust."
      body="Blue Node Foundation is a registered non-profit in Nigeria dedicated to poverty alleviation, healthcare access, education, and empowerment."
    >
      <div className="impact">
        <div className="impact-copy">
          <p>
            Our work is driven by the belief that real support should be both compassionate and
            practical. We aim to meet urgent needs while strengthening communities for the long
            term.
          </p>
        </div>

        <div className="impact-stats">
          {[
            { value: "900+", label: "Families fed" },
            { value: "1,000+", label: "Children supported in school" },
            { value: "20,000+", label: "People empowered with skills" },
            { value: "5,000+", label: "Lives reached with relief" }
          ].map((item) => (
            <div className="impact-item" key={item.label}>
              <strong>{item.value}</strong>
              <span>{item.label}</span>
            </div>
          ))}
        </div>
      </div>
    </PageShell>
  );
}

export function ContactPage({ onSubmitMessage }) {
  const [formState, setFormState] = useState({
    name: "",
    email: "",
    message: ""
  });
  const [submissionState, setSubmissionState] = useState({ status: "idle", note: "" });

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmissionState({ status: "sending", note: "" });

    try {
      if (typeof onSubmitMessage !== "function") {
        throw new Error("Message submission is not available right now.");
      }

      await onSubmitMessage({
        id: `message-${Date.now()}`,
        name: formState.name.trim(),
        email: formState.email.trim(),
        message: formState.message.trim(),
        createdAt: new Date().toISOString()
      });

      setFormState({
        name: "",
        email: "",
        message: ""
      });
      setSubmissionState({ status: "success", note: "Your message has been sent and saved for the admin team." });
    } catch (error) {
      setSubmissionState({
        status: "error",
        note: error instanceof Error ? error.message : "We could not send your message right now."
      });
    }
  }

  return (
    <PageShell
      kicker="Contact us"
      title="Let's partner, support a campaign, or hear from you."
      body="Use the details below to reach Blue Node Foundation for collaborations, donations, outreach support, or general enquiries."
    >
      <div className="contact-social">
        <div className="contact-card">
          <div className="donation-highlight">
            <p className="donation-label">Donate to Blue Node Foundation</p>
            <strong className="donation-account-number">6261700982</strong>
            <p className="donation-bank">Moniepoint MFB</p>
            <p className="donation-account-name">Blue Node Empowerment Foundation</p>
          </div>

          <ul className="contact-list">
            <li>2, Arokoje Street, Off Conoil Filling Station, Abeokuta, Ogun State. Nigeria</li>
            <li>
              <a className="contact-email-link" href="mailto:bluenodefoundation@gmail.com">
                bluenodefoundation@gmail.com
              </a>
            </li>
            <li>
              <a href="tel:+2348104963290">+234 810 496 3290</a>
            </li>
          </ul>
        </div>

        <form className="contact-form" onSubmit={handleSubmit}>
          <label>
            Full Name
            <input
              type="text"
              placeholder="Enter full name"
              value={formState.name}
              onChange={(event) => setFormState((current) => ({ ...current, name: event.target.value }))}
              required
            />
          </label>
          <label>
            Email
            <input
              type="email"
              placeholder="Enter email address"
              value={formState.email}
              onChange={(event) => setFormState((current) => ({ ...current, email: event.target.value }))}
            />
          </label>
          <label>
            Message
            <textarea
              rows="5"
              placeholder="Tell us how you'd like to connect..."
              value={formState.message}
              onChange={(event) => setFormState((current) => ({ ...current, message: event.target.value }))}
              required
            />
          </label>
          {submissionState.note ? (
            <p className={submissionState.status === "error" ? "contact-form-status error" : "contact-form-status"}>
              {submissionState.note}
            </p>
          ) : null}
          <button type="submit" className="submit-btn">
            {submissionState.status === "sending" ? "Sending..." : "Send Message"}
          </button>
        </form>
      </div>
    </PageShell>
  );
}

export function VolunteerPage({ onSubmitVolunteer }) {
  const [formState, setFormState] = useState({
    name: "",
    location: "",
    phoneNumber: "",
    email: "",
    photoUrl: "",
    publicProfileConsent: false,
    publicDetailsConsent: false
  });
  const [submissionState, setSubmissionState] = useState({ status: "idle", note: "" });
  const [photoState, setPhotoState] = useState({ status: "idle", note: "" });

  async function handlePhotoChange(event) {
    const file = event.target.files?.[0];
    if (!file) return;

    setPhotoState({ status: "uploading", note: "Uploading photo..." });
    setFormState((current) => ({ ...current, photoUrl: "" }));
    try {
      const photoUrl = await uploadVolunteerPhoto(file);
      setFormState((current) => ({ ...current, photoUrl }));
      setPhotoState({ status: "success", note: "Photo uploaded." });
    } catch (error) {
      setPhotoState({ status: "error", note: error instanceof Error ? error.message : "Photo upload failed." });
      event.target.value = "";
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmissionState({ status: "sending", note: "" });

    try {
      if (typeof onSubmitVolunteer !== "function") {
        throw new Error("Volunteer applications are not available right now.");
      }

      const result = await onSubmitVolunteer({
        id: `volunteer-${Date.now()}`,
        name: formState.name.trim(),
        location: formState.location.trim(),
        phoneNumber: formState.phoneNumber.trim(),
        email: formState.email.trim(),
        photoUrl: formState.photoUrl,
        publicProfileConsent: formState.publicProfileConsent,
        publicDetailsConsent: formState.publicDetailsConsent,
        createdAt: new Date().toISOString()
      });
      const applicantEmailStatus = result?.emailDelivery?.applicant;

      setFormState({
        name: "",
        location: "",
        phoneNumber: "",
        email: "",
        photoUrl: "",
        publicProfileConsent: false,
        publicDetailsConsent: false
      });
      setPhotoState({ status: "idle", note: "" });
      setSubmissionState({
        status: "success",
        note: applicantEmailStatus === "sent"
          ? "Your application is in. We sent a confirmation email, and your profile will appear only if an admin approves and activates it."
          : applicantEmailStatus === "failed"
            ? "Your application was saved, but we could not send the confirmation email. The Blue Node team can still review it."
            : "Your application is in. Your profile will appear only if an admin approves and activates it."
      });
    } catch (error) {
      setSubmissionState({
        status: "error",
        note: error instanceof Error ? error.message : "We could not submit your application right now."
      });
    }
  }

  const heroBackground = getDriveThumbnailUrl(VOLUNTEER_HERO_IMAGE_ID, 1800);

  return (
    <main className="page-main">
      <section className="section-shell page-section">
        <div className="volunteer-hero" style={{ "--volunteer-hero-image": `url("${heroBackground}")` }}>
          <span className="volunteer-hero-line volunteer-hero-line-top" aria-hidden="true" />
          <div className="volunteer-hero-circle">
            <h1 className="volunteer-hero-title">
              Why
              <br />
              Volunteer?
            </h1>
            <ul className="volunteer-hero-list">
              {volunteerBenefits.map((benefit) => (
                <li key={benefit.title}>
                  <span className="volunteer-hero-arrow" aria-hidden="true">
                    &#8594;
                  </span>
                  {benefit.title}
                </li>
              ))}
            </ul>
            <img src="/assets/images/logo.PNG" alt="Blue Node Empowerment Foundation" className="volunteer-hero-logo" />
          </div>
          <span className="volunteer-hero-line volunteer-hero-line-bottom" aria-hidden="true" />
        </div>
      </section>

      <section className="section-shell team-section">
        <div className="section-heading">
          <p className="section-kicker">Apply to volunteer</p>
          <h2>Share your details and we'll be in touch.</h2>
        </div>

        <div className="contact-social">
          <div className="contact-card">
            <div className="donation-highlight">
              <p className="donation-label">Volunteer with Blue Node</p>
              <p className="donation-bank">We welcome volunteers for outreach, education, healthcare, and events.</p>
              <p className="donation-account-name">Approved applicants are added to the team by our admins.</p>
            </div>

            <ul className="contact-list">
              <li>
                Questions?{" "}
                <a className="contact-email-link" href="mailto:bluenodefoundation@gmail.com">
                  bluenodefoundation@gmail.com
                </a>
              </li>
              <li>
                <a href="tel:+2348104963290">+234 810 496 3290</a>
              </li>
            </ul>
          </div>

          <form className="contact-form" onSubmit={handleSubmit}>
            <label>
              Full Name
              <input
                type="text"
                placeholder="Enter full name"
                value={formState.name}
                onChange={(event) => setFormState((current) => ({ ...current, name: event.target.value }))}
                required
              />
            </label>
            <label>
              Location
              <input
                type="text"
                placeholder="City, State"
                value={formState.location}
                onChange={(event) => setFormState((current) => ({ ...current, location: event.target.value }))}
                required
              />
            </label>
            <label>
              Phone Number
              <input
                type="tel"
                placeholder="Enter phone number"
                value={formState.phoneNumber}
                onChange={(event) => setFormState((current) => ({ ...current, phoneNumber: event.target.value }))}
                required
              />
            </label>
            <label>
              Email
              <input
                type="email"
                placeholder="Enter email address"
                value={formState.email}
                onChange={(event) => setFormState((current) => ({ ...current, email: event.target.value }))}
                required
              />
            </label>
            <label className="volunteer-photo-field">
              Profile photo (JPG, PNG, or WebP; up to 3 MB)
              <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handlePhotoChange} required={!formState.photoUrl} />
              <span className="volunteer-photo-help">Choose a photo from your device or take one with your camera.</span>
              {photoState.note ? <span className={`volunteer-photo-status ${photoState.status}`}>{photoState.note}</span> : null}
              {formState.photoUrl ? <img className="volunteer-photo-preview" src={formState.photoUrl} alt="Volunteer profile preview" /> : null}
            </label>
            <label className="volunteer-consent-field">
              <input
                type="checkbox"
                checked={formState.publicProfileConsent}
                onChange={(event) => setFormState((current) => ({ ...current, publicProfileConsent: event.target.checked }))}
                required
              />
              <span>I agree that my name, photo, and assigned position may appear on a public profile if Blue Node activates my volunteer record. My volunteer ID and contact details will not appear on that page.</span>
            </label>
            <label className="volunteer-consent-field volunteer-optional-consent-field">
              <input
                type="checkbox"
                checked={formState.publicDetailsConsent}
                onChange={(event) => setFormState((current) => ({ ...current, publicDetailsConsent: event.target.checked }))}
              />
              <span>Optional: I agree that a short bio, occupation, general location, and social links that I provide may appear on my public profile. My full address and date of birth will stay private.</span>
            </label>
            {submissionState.note ? (
              <p className={submissionState.status === "error" ? "contact-form-status error" : "contact-form-status"}>
                {submissionState.note}
              </p>
            ) : null}
            <button type="submit" className="submit-btn">
              {submissionState.status === "sending" ? "Submitting..." : photoState.status === "uploading" ? "Uploading photo..." : "Apply to Volunteer"}
            </button>
          </form>
        </div>
      </section>
    </main>
  );
}

export function VolunteerProfilePage({ profileToken }) {
  const [state, setState] = useState({ status: "loading", volunteer: null });
  const [detailsExpanded, setDetailsExpanded] = useState(false);

  useEffect(() => {
    let current = true;
    fetchVolunteerProfile(profileToken)
      .then(({ volunteer }) => {
        if (current) setState({ status: "ready", volunteer });
      })
      .catch(() => {
        if (current) setState({ status: "inactive", volunteer: null });
      });
    return () => { current = false; };
  }, [profileToken]);

  if (state.status === "loading") {
    return <main className="page-main"><section className="page-heading"><p>Loading volunteer profile…</p></section></main>;
  }
  if (state.status !== "ready" || !state.volunteer) {
    return <PageShell kicker="Volunteer profile" title="This profile is not active." body="Only volunteers marked Active by an administrator have a public profile. If the volunteer was just approved, the team may need to apply the latest database migration." />;
  }

  const volunteer = state.volunteer;
  const socialLabels = { website: "Website", facebook: "Facebook", instagram: "Instagram", linkedin: "LinkedIn", x: "X", tiktok: "TikTok" };
  const socials = Object.entries(volunteer.socialLinks || {});
  const primarySocial = socials[0];
  return (
    <main className="page-main volunteer-profile-page">
      <section className="volunteer-profile-layout">
        <div className="volunteer-profile-banner" aria-hidden="true"><i /><i /><i /><i /></div>
        <article className="volunteer-profile-card">
          <img className="volunteer-profile-avatar" src={volunteer.photoUrl || "/assets/images/Bluenode.jpg"} alt={`${volunteer.name} profile`} />
          <nav className="volunteer-profile-actions-row" aria-label="Profile actions">
            {primarySocial ? (
              <a href={primarySocial[1]} target="_blank" rel="noreferrer" className="volunteer-profile-action-link">
                <span aria-hidden="true">↗</span> Connect
              </a>
            ) : <span />}
            <a className="volunteer-profile-action-link" href="/contact"><span aria-hidden="true">✉</span> Message</a>
          </nav>
          <div className="volunteer-profile-summary">
            <p className="volunteer-profile-kicker">Blue Node Foundation · Volunteer</p>
            <h1>{volunteer.name}</h1>
            <p className="volunteer-profile-location">{[volunteer.position, volunteer.location].filter(Boolean).join(" · ")}</p>
            {volunteer.occupation ? <p className="volunteer-profile-occupation">{volunteer.occupation}</p> : null}
          </div>
          <button
            type="button"
            className="volunteer-profile-more"
            aria-expanded={detailsExpanded}
            onClick={() => setDetailsExpanded((expanded) => !expanded)}
          >
            {detailsExpanded ? "Show less" : "Show more"}
          </button>
          {detailsExpanded ? (
            <div className="volunteer-profile-expanded" id="volunteer-profile-details">
              {volunteer.about ? <section><h2>About</h2><p>{volunteer.about}</p></section> : null}
              {volunteer.occupation ? <section><h2>Occupation</h2><p>{volunteer.occupation}</p></section> : null}
              {volunteer.location ? <section><h2>Location</h2><p>{volunteer.location}</p></section> : null}
              {socials.length ? (
                <nav className="volunteer-profile-socials" aria-label="Volunteer social profiles">
                  {socials.map(([platform, href]) => (
                    <a key={platform} href={href} target="_blank" rel="noreferrer" aria-label={socialLabels[platform] || platform} title={socialLabels[platform] || platform}>
                      <SocialIcon type={platform} /><span>{socialLabels[platform] || platform}</span>
                    </a>
                  ))}
                </nav>
              ) : null}
            </div>
          ) : null}
        </article>
        </section>
    </main>
  );
}

export function VolunteerIdDownloadPage({ downloadToken }) {
  const [state, setState] = useState({ status: "loading", volunteer: null });

  useEffect(() => {
    let current = true;
    fetchVolunteerIdDownload(downloadToken)
      .then(({ volunteer }) => { if (current) setState({ status: "ready", volunteer }); })
      .catch(() => { if (current) setState({ status: "inactive", volunteer: null }); });
    return () => { current = false; };
  }, [downloadToken]);

  if (state.status === "loading") return <main className="page-main"><section className="page-heading"><p>Loading your ID…</p></section></main>;
  if (state.status !== "ready" || !state.volunteer) return <PageShell kicker="Member ID card" title="This ID card has not been issued or is no longer active." body="Ask the Blue Node team to issue or resend your member ID card link." />;

  const volunteer = state.volunteer;
  const profileUrl = `${window.location.origin}/member/${volunteer.profileToken}`;
  return (
    <main className="page-main volunteer-id-download-page">
      <section className="section-shell page-section">
        <div className="volunteer-id-download-heading"><p className="section-kicker">Blue Node Foundation</p><h1>Your member ID card</h1><p>The PDF contains the front and back on separate, card-sized pages. Choose 100% or Actual size if you print it.</p></div>
        <VolunteerIdCardSet user={volunteer} profileUrl={profileUrl} templates={volunteer.cardTemplateConfig ? [volunteer.cardTemplateConfig] : undefined} />
        <button id="download-volunteer-id" type="button" className="volunteer-profile-actions" onClick={() => window.print()}>Download ID as PDF</button>
        <p className="volunteer-profile-caption">Choose <strong>Save as PDF</strong> in the print dialog. The PDF pages use standard ID-card dimensions.</p>
      </section>
    </main>
  );
}

export function SocialsPage({ socialLinks }) {
  return (
    <PageShell
      kicker="Social media"
      title="Stay connected with Blue Node Foundation."
      body="Every channel below is managed from the admin dashboard so the public directory stays accurate and current."
    >
      <div className="social-grid social-grid-detailed">
        {socialLinks.map((link) => (
          <a
            key={link.id || link.name}
            className="social-card"
            href={link.href}
            target={isExternalLink(link.href) ? "_blank" : undefined}
            rel={isExternalLink(link.href) ? "noreferrer" : undefined}
          >
            <span className="social-badge">
              <SocialIcon type={link.icon} />
            </span>
            <span className="social-card-copy">
              <strong>{link.name}</strong>
              <span>{link.handle}</span>
              <small>{link.description}</small>
            </span>
          </a>
        ))}
      </div>
    </PageShell>
  );
}

export function EventAlertBanner({ events }) {
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [trayPosition, setTrayPosition] = useState(null);
  const [countdownNow, setCountdownNow] = useState(() => Date.now());
  const summaryRef = useRef(null);
  const closeTimerRef = useRef(null);
  const event = events[0];
  const announcementEvents = [...events, ...events];
  function countdownLabel(eventItem) {
    const remaining = Math.max(0, new Date(eventItem.dateTime).getTime() - countdownNow);
    const totalHours = Math.ceil(remaining / (60 * 60 * 1000));
    const days = Math.floor(totalHours / 24);
    const hours = totalHours % 24;
    return `${days} day${days === 1 ? "" : "s"} · ${hours} hour${hours === 1 ? "" : "s"}`;
  }

  const customHref = String(event.bannerCtaUrl || "").trim();
  const href = /^https?:\/\//i.test(customHref) || (customHref.startsWith("/") && !customHref.startsWith("//"))
    ? customHref
    : `/event/${event.id}`;

  function updateTrayPosition() {
    const rect = summaryRef.current?.getBoundingClientRect();
    if (!rect) return;
    const width = Math.min(370, window.innerWidth - 32);
    const left = Math.max(16, Math.min(rect.right - width, window.innerWidth - width - 16));
    const below = rect.bottom + 12;
    const top = below + 280 <= window.innerHeight - 16 ? below : Math.max(16, rect.top - 280);
    setTrayPosition({ top, left, width });
  }

  function openTray() {
    window.clearTimeout(closeTimerRef.current);
    updateTrayPosition();
    setDetailsOpen(true);
  }

  function scheduleTrayClose() {
    window.clearTimeout(closeTimerRef.current);
    closeTimerRef.current = window.setTimeout(() => setDetailsOpen(false), 180);
  }

  useEffect(() => {
    if (!detailsOpen) return undefined;
    updateTrayPosition();
    const reposition = () => updateTrayPosition();
    window.addEventListener("resize", reposition);
    window.addEventListener("scroll", reposition, true);
    return () => {
      window.removeEventListener("resize", reposition);
      window.removeEventListener("scroll", reposition, true);
    };
  }, [detailsOpen]);

  useEffect(() => () => window.clearTimeout(closeTimerRef.current), []);

  useEffect(() => {
    const timer = window.setInterval(() => setCountdownNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <aside className="event-alert-banner" aria-label={`Imminent event: ${event.title}`}>
      <span className="event-alert-pulse" aria-hidden="true" />
      <span className="event-alert-label">Upcoming</span>
      <div className="event-alert-marquee" aria-hidden="true">
        <span>{announcementEvents.map((eventItem, index) => {
          const announcement = String(eventItem.bannerMessage || "").trim() || eventItem.title;
          return (
            <span className="event-alert-marquee-item" key={`${eventItem.id}-${index}`}>
              <strong>{announcement}</strong>
              <b>{countdownLabel(eventItem)}</b>
              <span>{formatEventDate(eventItem.dateTime)} · {eventItem.location}</span>
              <b aria-hidden="true">✦</b>
            </span>
          );
        })}</span>
      </div>
      <div className="event-alert-details" onMouseEnter={openTray} onMouseLeave={scheduleTrayClose}>
        <button
          ref={summaryRef}
          type="button"
          className="event-alert-info-trigger"
          aria-expanded={detailsOpen}
          aria-controls="event-alert-popover"
          onFocus={openTray}
          onClick={() => (detailsOpen ? setDetailsOpen(false) : openTray())}
          onKeyDown={(keyboardEvent) => {
            if (keyboardEvent.key === "Escape") setDetailsOpen(false);
          }}
        >
          Event info
        </button>
      </div>
      {detailsOpen && trayPosition && typeof document !== "undefined" ? createPortal(
        <div
          id="event-alert-popover"
          className="event-alert-popover"
          role="region"
          aria-label={`${event.title} event information`}
          style={{ ...trayPosition, position: "fixed", zIndex: 2147483647 }}
          onMouseEnter={() => window.clearTimeout(closeTimerRef.current)}
          onMouseLeave={scheduleTrayClose}
        >
          <strong>{event.title}</strong>
          <span>{formatEventDate(event.dateTime)} · {event.location}</span>
          <p>{event.bannerInfo || event.description}</p>
          <a href={href}>{event.bannerCtaLabel || "View event details"}</a>
        </div>,
        document.body
      ) : null}
    </aside>
  );
}

export function EventsPage({ events }) {
  const [activeEventIndex, setActiveEventIndex] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const sortedEvents = [...events].filter((event) => isUpcomingEvent(event, now)).sort((left, right) => new Date(left.dateTime) - new Date(right.dateTime));

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    setActiveEventIndex(0);
  }, [sortedEvents.length]);

  function showNextEvent() {
    setActiveEventIndex((currentIndex) => {
      if (sortedEvents.length <= 1) {
        return currentIndex;
      }

      return currentIndex >= sortedEvents.length - 1 ? 0 : currentIndex + 1;
    });
  }

  function showPreviousEvent() {
    setActiveEventIndex((currentIndex) => {
      if (sortedEvents.length <= 1) {
        return currentIndex;
      }

      return currentIndex <= 0 ? sortedEvents.length - 1 : currentIndex - 1;
    });
  }

  return (
    <main className="events-main">
      {sortedEvents.length ? (
        <>
        <section className="events-showcase">
          <div className="events-showcase-brand">
            <span className="events-brand-mark" />
            <strong>Blue Node Events</strong>
          </div>

          <div className="events-showcase-nav">
            <span>Community</span>
            <span>Outreach</span>
            <span>Countdown</span>
            <span>Flyer</span>
          </div>

          <div className="events-slider-shell">
            <div className="events-slider-track" style={{ transform: `translateX(-${activeEventIndex * 100}%)` }}>
              {sortedEvents.map((event) => (
                <article className="events-slide" key={event.id}>
                  <div className="events-showcase-grid">
                    <div className="events-poster-stack">
                      <span className="events-glow-card" aria-hidden="true" />
                      <a
                        className="events-poster-frame"
                        href={`/event/${event.id}`}
                        aria-label={`Open ${event.title} event page`}
                      >
                        <ManagedImage
                          source={event.flyerImage || "/assets/images/Bluenode.jpg"}
                          alt={`${event.title} flyer`}
                          className="events-poster-image"
                        />
                      </a>
                    </div>

                    <div className="events-showcase-copy">
                      <p className="events-showcase-pill">Upcoming event</p>
                      <h1>{event.title}</h1>
                      <p className="events-showcase-description">{event.description}</p>
                      <div className="events-showcase-meta">
                        <span>{formatEventDate(event.dateTime)}</span>
                        <span>{event.location}</span>
                      </div>
                      <div className="events-countdown-panel">
                        <p className="events-countdown-label">Countdown to this event</p>
                        <Countdown dateTime={event.dateTime} />
                      </div>
                      <div className="events-slider-controls">
                        <button type="button" className="events-slider-button" onClick={showPreviousEvent}>
                          Previous
                        </button>
                        <button type="button" className="events-slider-button" onClick={showNextEvent}>
                          Next
                        </button>
                        <a className="events-register-btn" href="/contact">
                          Partner for this event
                        </a>
                      </div>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
        </>
      ) : (
        <section className="events-empty">
          <div className="events-empty-card">
            <p className="section-kicker">Upcoming events</p>
            <h2>No events are currently published.</h2>
            <p>Published events will appear here once they are added from the admin dashboard.</p>
          </div>
        </section>
      )}
    </main>
  );
}

export function ProgramGallery({ program }) {
  return (
    <main className="gallery-main">
      <section className="gallery-hero">
        <div className="gallery-copy">
          <p className="section-kicker">Program gallery</p>
          <h1>{program.title}</h1>
          <p className="gallery-text">{program.body}</p>

          <div className="gallery-actions">
            <a className="btn primary" href="/programs">
              Back to Programs
            </a>
          </div>
        </div>
      </section>

      <section className="gallery-shell">
        <div className="section-heading gallery-heading">
          <div>
            <p className="section-kicker">Photos</p>
            <h2>{program.title} in pictures.</h2>
          </div>
        </div>

        <div className="gallery-frame-wrap gallery-grid">
          {program.galleryImageIds.map((imageId, index) => (
            <figure className="gallery-photo-card" key={imageId}>
              <DriveImage
                fileId={imageId}
                alt={`${program.title} photo ${index + 1}`}
                className="gallery-photo"
              />
            </figure>
          ))}
        </div>
      </section>
    </main>
  );
}

export function EventDetailPage({ event }) {
  return (
    <main className="gallery-main">
      <section className="gallery-hero event-detail-hero">
        <div className="gallery-copy event-detail-copy">
          <p className="section-kicker">Upcoming event</p>
          <h1>{event.title}</h1>
          <p className="gallery-text">{event.description}</p>

          <div className="event-detail-meta">
            <span>{formatEventDate(event.dateTime)}</span>
            <span>{event.location}</span>
          </div>

          <div className="gallery-actions">
            <a className="btn primary" href="/">
              Back to Home
            </a>
            <a className="btn secondary" href="/contact">
              Partner for this event
            </a>
          </div>
        </div>

        <div className="event-detail-flyer-wrap">
          <ManagedImage
            source={event.flyerImage || "/assets/images/Bluenode.jpg"}
            alt={`${event.title} flyer`}
            className="event-detail-flyer"
          />
        </div>
      </section>

      <section className="gallery-shell event-detail-shell">
        <div className="section-heading gallery-heading">
          <div>
            <p className="section-kicker">Event flyer</p>
            <h2>Full event summary and countdown.</h2>
          </div>
        </div>

        <div className="event-detail-grid">
          <article className="event-detail-card">
            <h3>What to expect</h3>
            <p>{event.description}</p>
          </article>

          <article className="event-detail-card">
            <h3>When and where</h3>
            <p>{formatEventDate(event.dateTime)}</p>
            <p>{event.location}</p>
          </article>

          <article className="event-detail-card event-detail-countdown-card">
            <h3>Countdown</h3>
            <Countdown dateTime={event.dateTime} />
          </article>
        </div>
      </section>
    </main>
  );
}
