import { footerContent, navItems } from "../content/siteContent.js";
import { isExternalLink } from "../lib/siteUtils.js";
import { SocialIcon } from "./shared.jsx";

export function SiteHeader({ activeNavRoute, mobileNavOpen, onToggleMobileNav, isAdminRoute }) {
  if (isAdminRoute) {
    return null;
  }

  return (
    <header className="top-nav">
      <a className="brand" href="/" aria-label="Blue Node Foundation home">
        <img src="/assets/images/logo.PNG" alt="Blue Node Foundation" className="logo-image" />
      </a>

      <nav
        id="primary-navigation"
        className={mobileNavOpen ? "main-nav mobile-open" : "main-nav"}
        aria-label="Primary"
      >
        {navItems.map((item) => (
          <a
            href={item.href}
            key={item.label}
            className={activeNavRoute === item.route ? "active" : undefined}
            aria-current={activeNavRoute === item.route ? "page" : undefined}
          >
            {item.label}
          </a>
        ))}
        <a className="donate-mini nav-donate-mobile" href="/contact">
          Donate
        </a>
      </nav>

      <div className="nav-actions">
        <div className="nav-shortcuts">
          <a className="donate-mini nav-donate" href="/contact">
            Donate
          </a>
        </div>

        <button
          type="button"
          className="nav-toggle"
          aria-label={mobileNavOpen ? "Close navigation menu" : "Open navigation menu"}
          aria-expanded={mobileNavOpen}
          aria-controls="primary-navigation"
          onClick={onToggleMobileNav}
        >
          <span />
          <span />
          <span />
        </button>
      </div>
    </header>
  );
}

export function SocialFooter({ socialLinks }) {
  const year = new Date().getFullYear();
  const socialOrder = ["email", "facebook", "instagram", "linkedin", "tiktok", "x", "youtube", "whatsapp"];
  const orderedSocialLinks = [...socialLinks].sort((left, right) => {
    const leftIndex = socialOrder.indexOf(String(left.icon || "").toLowerCase());
    const rightIndex = socialOrder.indexOf(String(right.icon || "").toLowerCase());
    return (leftIndex < 0 ? socialOrder.length : leftIndex) - (rightIndex < 0 ? socialOrder.length : rightIndex);
  });
  const footerNavItems = navItems.filter((item) => ["home", "about", "programs", "impact", "contact"].includes(item.route));

  return (
    <footer className="site-footer" id="socials">
      <div className="footer-brand">
        <img src="/assets/images/logo.PNG" alt="" className="footer-brand-logo" />
        <div>
          <strong>{footerContent.copyrightPrefix}</strong>
          <p>Empowering people, strengthening communities and creating lasting impact.</p>
        </div>
      </div>

      <div className="footer-connect-heading">
        <h2>Connect with Us</h2>
        <span aria-hidden="true" />
      </div>

      <div className="social-grid footer-social-grid">
        {orderedSocialLinks.map((link) => (
          <a
            key={link.id || link.name}
            className={`social-card footer-social-card social-${String(link.icon || "link").toLowerCase()}`}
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
            </span>
          </a>
        ))}
      </div>

      <nav className="footer-nav" aria-label="Footer">
        {footerNavItems.map((item) => <a key={item.route} href={item.href}>{item.label}</a>)}
      </nav>

      <div className="footer-meta">
        <p>&copy; {year} {footerContent.copyrightPrefix}. All rights reserved.</p>
        <p>{footerContent.credit}</p>
      </div>
      <p className="footer-login">
        <a href={footerContent.loginHref} className="footer-login-link">
          {footerContent.loginLabel}
        </a>
      </p>
    </footer>
  );
}
