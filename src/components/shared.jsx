import { useEffect, useMemo, useState } from "react";
import { getImageSources } from "../lib/siteUtils.js";
import { defaultVolunteerCardTemplates } from "../content/volunteerCardTemplates.js";

function defaultVolunteerCardTemplate(id) {
  return defaultVolunteerCardTemplates.find((item) => item.id === id) || defaultVolunteerCardTemplates[0];
}

export function ManagedImage({ source, alt, className }) {
  const sources = useMemo(() => getImageSources(source), [source]);
  const [sourceIndex, setSourceIndex] = useState(0);

  useEffect(() => {
    setSourceIndex(0);
  }, [source]);

  if (!sources.length) {
    return null;
  }

  function handleError() {
    setSourceIndex((currentIndex) => {
      if (currentIndex >= sources.length - 1) {
        return currentIndex;
      }

      return currentIndex + 1;
    });
  }

  return (
    <img
      src={sources[sourceIndex]}
      alt={alt}
      className={className}
      referrerPolicy="no-referrer"
      loading="lazy"
      onError={handleError}
    />
  );
}

export function DriveImage({ fileId, alt, className }) {
  return <ManagedImage source={fileId} alt={alt} className={className} />;
}

function escapeTemplateValue(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

function makeVolunteerCardDocument(markup, values) {
  const parser = new DOMParser();
  const parsed = parser.parseFromString(String(markup || ""), "text/html");
  parsed.querySelectorAll("script,iframe,object,embed,form,meta,base,link").forEach((element) => element.remove());

  parsed.querySelectorAll("*").forEach((element) => {
    [...element.attributes].forEach((attribute) => {
      const name = attribute.name.toLowerCase();
      const value = attribute.value.trim();
      if (name.startsWith("on") || name === "srcdoc" || name === "action" || name === "formaction" || name === "target") {
        element.removeAttribute(attribute.name);
      } else if (name === "srcset" || name === "xlink:href" || (name === "href" && !value.startsWith("mailto:{{contactEmail}}")) || ((name === "src" || name === "poster") && !value.startsWith("{{") && !value.startsWith("/assets/"))) {
        element.removeAttribute(attribute.name);
      } else if (name === "style") {
        element.setAttribute("style", value.replace(/@import[^;]+;?|url\s*\([^)]*\)|expression\s*\([^)]*\)/gi, ""));
      }
    });
  });
  parsed.querySelectorAll("style").forEach((style) => {
    style.textContent = style.textContent.replace(/@import[^;]+;?|url\s*\([^)]*\)|expression\s*\([^)]*\)/gi, "");
  });
  parsed.head.insertAdjacentHTML("beforeend", "<style>*,*::before,*::after{box-sizing:border-box}html,body{width:100%;height:100%;margin:0;overflow:hidden}body{font-family:Arial,Helvetica,sans-serif}@media print{@page{size:54mm 85.6mm;margin:0}html,body{width:54mm!important;height:85.6mm!important;min-width:54mm!important;min-height:85.6mm!important;margin:0!important;padding:0!important;overflow:hidden!important}body{-webkit-print-color-adjust:exact;print-color-adjust:exact}}</style>");

  let documentHtml = `<!doctype html>${parsed.documentElement.outerHTML}`;
  Object.entries(values).forEach(([key, value]) => {
    documentHtml = documentHtml.split(`{{${key}}}`).join(escapeTemplateValue(value));
  });
  return documentHtml;
}

export function VolunteerIdCardSet({ user, volunteer: legacyVolunteer, profileUrl, templates = [] }) {
  const cardUser = user || legacyVolunteer || {};
  const templateId = cardUser.cardTemplate || "classic";
  const defaultTemplate = defaultVolunteerCardTemplate(templateId);
  const savedTemplate = templates.find((item) => item.id === templateId) || {};
  const template = {
    ...defaultTemplate,
    ...savedTemplate,
    frontHtml: savedTemplate.frontHtml || defaultTemplate.frontHtml,
    backHtml: savedTemplate.backHtml || defaultTemplate.backHtml
  };
  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=240x240&margin=4&data=${encodeURIComponent(profileUrl)}`;
  const values = {
    name: cardUser.name,
    position: cardUser.position,
    volunteerId: cardUser.volunteerCode,
    memberType: cardUser.userType === "volunteer" ? "VOLUNTEER" : "TEAM MEMBER",
    idLabel: cardUser.userType === "volunteer" ? "VOLUNTEER ID" : "MEMBER ID",
    cardDisclaimer: cardUser.userType === "volunteer"
      ? "This card remains the property of Blue Node Foundation. It is valid only while this volunteer profile is active and is not a government-issued identity document. Return it when the volunteer role ends."
      : "This card remains the property of Blue Node Foundation. It is valid only while this member profile is active and is not a government-issued identity document. Return it when the role ends.",
    photoUrl: cardUser.photoUrl || "/assets/images/Bluenode.jpg",
    profileUrl,
    qrCodeUrl: qrUrl,
    primaryColor: template.primaryColor,
    accentColor: template.accentColor,
    tagline: template.tagline,
    founderName: template.founderName,
    founderTitle: template.founderTitle,
    contactEmail: template.contactEmail,
    founderSignatureUrl: template.founderSignatureUrl || ""
  };
  const frontDocument = makeVolunteerCardDocument(template.frontHtml, values);
  let backHtml = template.backHtml;
  if (values.founderSignatureUrl && !backHtml.includes("{{founderSignatureUrl}}")) {
    backHtml = backHtml.replace(
      '<span class="signature">{{founderName}} · {{founderTitle}}</span>',
      '<span class="signature-wrap"><img class="signature-image" src="{{founderSignatureUrl}}" alt="Founder signature"><span class="signature">{{founderName}} · {{founderTitle}}</span></span>'
    );
  }
  const backDocument = makeVolunteerCardDocument(backHtml, values);

  return (
    <div className="volunteer-id-card-set">
      <section className="volunteer-id-preview-side">
        <p className="volunteer-id-side-label">Front of ID</p>
        <iframe className="volunteer-id-html-frame" title={`${cardUser.name} member ID front`} sandbox="" srcDoc={frontDocument} />
      </section>
      <section className="volunteer-id-preview-side">
        <p className="volunteer-id-side-label">Back of ID</p>
        <iframe className="volunteer-id-html-frame" title={`${cardUser.name} member ID back`} sandbox="" srcDoc={backDocument} />
      </section>
    </div>
  );
}

export function SiteLoadingScreen() {
  return (
    <div className="site-loading-screen" role="status" aria-live="polite">
      <div className="site-loading-mark">Blue Node</div>
      <div className="site-loading-spinner" aria-hidden="true" />
      <p className="site-loading-text">Loading the latest content…</p>
    </div>
  );
}

export function Countdown({ dateTime }) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(Date.now());
    }, 1000);

    return () => window.clearInterval(timer);
  }, []);

  const parts = useMemo(() => {
    const target = new Date(dateTime).getTime();
    const remaining = target - now;

    if (remaining <= 0) {
      return null;
    }

    const totalSeconds = Math.floor(remaining / 1000);
    return {
      days: Math.floor(totalSeconds / 86400),
      hours: Math.floor((totalSeconds % 86400) / 3600),
      minutes: Math.floor((totalSeconds % 3600) / 60),
      seconds: totalSeconds % 60
    };
  }, [dateTime, now]);

  if (!parts) {
    return <p className="event-live">This event is now live or completed.</p>;
  }

  return (
    <div className="countdown-strip" aria-label="Event countdown">
      <div className="countdown-item">
        <strong>{parts.days}</strong>
        <span>Days</span>
      </div>
      <div className="countdown-item">
        <strong>{parts.hours}</strong>
        <span>Hours</span>
      </div>
      <div className="countdown-item">
        <strong>{parts.minutes}</strong>
        <span>Minutes</span>
      </div>
      <div className="countdown-item">
        <strong>{parts.seconds}</strong>
        <span>Seconds</span>
      </div>
    </div>
  );
}

export function PageShell({ kicker, title, body, children }) {
  return (
    <main className="page-main">
      <section className="section-shell page-section">
        <div className="section-heading page-heading">
          <p className="section-kicker">{kicker}</p>
          <h2>{title}</h2>
          {body ? <p className="page-intro">{body}</p> : null}
        </div>
        {children}
      </section>
    </main>
  );
}

function chunkIntoPages(items, pageSize) {
  const pages = [];
  for (let i = 0; i < items.length; i += pageSize) {
    pages.push(items.slice(i, i + pageSize));
  }
  return pages;
}

export function AutoPlayCarousel({
  items,
  renderItem,
  className,
  isMobile,
  ariaLabel,
  autoPlayMs = 4500,
  mobileItemsPerSlide = 2
}) {
  const [activeIndex, setActiveIndex] = useState(0);
  const pages = isMobile ? chunkIntoPages(items, mobileItemsPerSlide) : [];

  useEffect(() => {
    setActiveIndex(0);
  }, [items.length, isMobile, mobileItemsPerSlide]);

  useEffect(() => {
    if (!isMobile || pages.length <= 1) {
      return undefined;
    }

    const timer = window.setInterval(() => {
      setActiveIndex((currentIndex) => (currentIndex >= pages.length - 1 ? 0 : currentIndex + 1));
    }, autoPlayMs);

    return () => window.clearInterval(timer);
  }, [autoPlayMs, isMobile, pages.length]);

  if (!isMobile) {
    return <div className={className}>{items.map((item, index) => renderItem(item, index))}</div>;
  }

  return (
    <div className={`${className} mobile-carousel`} aria-label={ariaLabel}>
      <div className="mobile-carousel-viewport">
        <div
          className="mobile-carousel-track"
          style={{
            transform: `translateX(-${activeIndex * 100}%)`
          }}
        >
          {pages.map((page, pageIndex) => (
            <div className="mobile-carousel-slide" key={page[0]?.id || page[0]?.slug || page[0]?.label || page[0]?.name || pageIndex}>
              <div className="mobile-carousel-page">
                {page.map((item, itemIndex) => renderItem(item, pageIndex * mobileItemsPerSlide + itemIndex))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {pages.length > 1 ? (
        <div className="mobile-carousel-dots" aria-label={`${ariaLabel} navigation`}>
          {pages.map((page, pageIndex) => (
            <button
              key={page[0]?.id || page[0]?.slug || page[0]?.label || page[0]?.name || pageIndex}
              type="button"
              className={pageIndex === activeIndex ? "mobile-carousel-dot active" : "mobile-carousel-dot"}
              aria-label={`Show slide ${pageIndex + 1}`}
              onClick={() => setActiveIndex(pageIndex)}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function SocialIcon({ type }) {
  const icons = {
    facebook: <path d="M13 10h3V6.5h-3c-2.8 0-5 2.2-5 5V14H5v4h3v8h4v-8h3.2l.8-4H12v-2.3c0-1 .6-1.7 1-1.7Z" />,
    instagram: (
      <>
        <rect x="4" y="4" width="20" height="20" rx="6" />
        <circle cx="14" cy="14" r="4.5" fill="none" stroke="currentColor" strokeWidth="2" />
        <circle cx="19.5" cy="8.5" r="1.2" />
      </>
    ),
    x: <path d="M5 5h4.5l4.1 5.4L18.2 5H23l-7 8 7.4 10h-4.5l-4.5-6-5.1 6H4.5l7.3-8.5Z" />,
    linkedin: (
      <>
        <rect x="4" y="4" width="20" height="20" rx="4" />
        <rect x="8" y="11" width="2.7" height="8" />
        <circle cx="9.35" cy="8.4" r="1.35" />
        <path d="M14 11h2.6v1.2c.6-.9 1.7-1.6 3.2-1.6 3 0 3.7 2 3.7 4.7V19h-2.8v-3.2c0-1.5-.3-2.5-1.8-2.5-1.5 0-2.1 1.1-2.1 2.5V19H14Z" />
      </>
    ),
    youtube: (
      <>
        <path d="M24 9.5c-.2-1.6-1.4-2.8-3-3C18.8 6.2 16.3 6 14 6s-4.8.2-7 .5c-1.6.2-2.8 1.4-3 3-.3 1.8-.3 3.2 0 5 .2 1.6 1.4 2.8 3 3 2.2.3 4.7.5 7 .5s4.8-.2 7-.5c1.6-.2 2.8-1.4 3-3 .3-1.8.3-3.2 0-5Z" />
        <path d="M12 10.5v7l6-3.5Z" fill="var(--primary)" />
      </>
    ),
    tiktok: <path d="M16.8 5c.4 1.9 1.5 3.2 3.2 4v2.9c-1.4-.1-2.6-.5-3.8-1.3v6.1a5.7 5.7 0 1 1-5.7-5.7c.4 0 .8 0 1.2.1v3c-.4-.1-.7-.2-1.1-.2a2.6 2.6 0 1 0 2.6 2.6V5Z" />,
    whatsapp: (
      <>
        <path d="M14 4.5a9.4 9.4 0 0 0-8 14.4L5 24l5.2-1a9.5 9.5 0 1 0 3.8-18.5Z" />
        <path
          d="M10.2 9.6c.2-.5.5-.5.8-.5h.7c.2 0 .5 0 .7.5l.6 1.4c.1.3.1.5-.1.8l-.5.8c-.1.1-.2.3 0 .5.4.8 1.3 2 2.8 2.7.2.1.4.1.5 0l.8-.9c.2-.2.5-.2.7-.1l1.4.6c.4.2.5.4.5.7v.7c0 .3 0 .6-.5.8-.5.2-1.1.4-1.8.3-1-.1-2.2-.5-3.7-1.9-1.8-1.6-2.5-3.1-2.8-4.2-.2-.7-.1-1.3 0-1.8Z"
          fill="var(--primary)"
        />
      </>
    ),
    email: (
      <>
        <rect x="4" y="6" width="20" height="14" rx="3" />
        <path d="m6.5 8.5 7.5 5.5 7.5-5.5" fill="none" stroke="var(--primary)" strokeWidth="2" />
      </>
    )
  };

  return (
    <svg viewBox="0 0 28 28" aria-hidden="true" className="social-icon">
      {icons[type]}
    </svg>
  );
}
