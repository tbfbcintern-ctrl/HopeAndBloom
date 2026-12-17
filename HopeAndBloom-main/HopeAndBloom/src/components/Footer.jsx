import logo from '../../../images/hope-and-bloom-full-logo.png';

export function Footer() {
  return (
    <footer>
      <div className="wrap">
        <div className="footer-content">
          <div className="footer-brand">
            <a className="brand" href="#top" aria-label="Hope and Bloom Home">
              <img className="brand-logo" src={logo} alt="" />
            </a>
            <p className="footer-tagline">
              Empowering every child with individualized, play-based ABA therapy.
            </p>
          </div>
          <div className="footer-links">
            <a href="#approach">Approach</a>
            <a href="#services">Programs</a>
            <a href="#roadmap">How It Works</a>
            <a href="#testimonials">Testimonials</a>
            <a href="#faq">FAQs</a>
            <a href="#contact">Contact</a>
          </div>
          <div className="footer-socials" role="img" aria-label="Facebook, Instagram, and TikTok logos">
            <span className="footer-social-icon footer-social-facebook" aria-hidden="true">
              <svg viewBox="0 0 24 24">
                <path d="M13.45 21v-8.2h2.76l.41-3.2h-3.17V7.56c0-.93.26-1.56 1.59-1.56h1.7V3.14C16.45 3.05 15.44 3 14.27 3c-2.44 0-4.11 1.49-4.11 4.23V9.6H7.4v3.2h2.76V21h3.29Z" />
              </svg>
            </span>
            <span className="footer-social-icon footer-social-instagram" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none">
                <rect x="4" y="4" width="16" height="16" rx="4" />
                <circle cx="12" cy="12" r="3.5" />
                <circle className="footer-instagram-dot" cx="17.5" cy="6.8" r="1" />
              </svg>
            </span>
            <span className="footer-social-icon footer-social-tiktok" aria-hidden="true">
              <svg viewBox="0 0 24 24">
                <path d="M16.2 3h3.1c.2 2.2 1.5 3.9 3.7 4.4v3.2a9.3 9.3 0 0 1-3.7-1.2v6.2a6.1 6.1 0 1 1-6.1-6.1c.4 0 .8 0 1.2.1v3.4a2.8 2.8 0 1 0 1.8 2.6V3Z" />
              </svg>
            </span>
          </div>
        </div>
        <div className="footer-bottom">
          <div>&copy; 2026 Hope and Bloom ABA Therapy Center. All rights reserved.</div>
          <div>Care with kindness, science, and patience.</div>
        </div>
      </div>
    </footer>
  );
}

export function FloatingControls() {
  return (
    <>
      <a href="#contact" className="floating-chat" aria-label="Message Us">
        <span>💬</span>
        <span>Message us</span>
      </a>
      <a href="#top" className="back-to-top" aria-label="Back to top">↑</a>
    </>
  );
}
