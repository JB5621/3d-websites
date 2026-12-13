import { useRef } from 'react';
import ScanHeadline from './ScanHeadline.jsx';
import { useInView } from '../hooks/useScrollScene.js';
import SoundToggle from './SoundToggle.jsx';
import { Mark } from './Chrome.jsx';
import { SITE } from '../site.config.js';
import { SECTIONS } from '../content.js';

const YEAR = new Date().getFullYear();

export default function Footer() {
  const invite = useRef(null);
  useInView(invite, { threshold: 0.3 });
  const { email, phone, location } = SITE.contact;
  const hasContact = email || phone || location || SITE.social.length > 0;
  return (
    <footer className="footer" id="contact" tabIndex={-1} aria-labelledby="footer-title">
      <div className="ft-grid" aria-hidden="true" />
      <div className="ft-invite" ref={invite}>
        <p className="eyebrow"><span>05</span><i />Contact</p>
        <ScanHeadline as="h2" id="footer-title" className="ft-headline" text="Let’s *shape* your next [vision]." />
        <p className="ft-lede">
          Architectural imagery, cinematic films and interactive experiences — for projects that deserve to be felt
          before they are built.
        </p>
        {email && (
          <a className="btn-pill" href={`mailto:${email}`} data-cursor="link">
            <span>Start a project</span>
            <svg viewBox="0 0 24 10" aria-hidden="true"><path d="M0 5h22M18 1l4 4-4 4" /></svg>
          </a>
        )}
      </div>

      <div className="ft-columns">
        <div className="ft-brand">
          <a className="wordmark" href="#top" data-cursor="link" aria-label="Forma Studio — back to the hero">
            <Mark />
            <span className="wm-name">Forma</span>
            <span className="wm-sub" aria-hidden="true"><span>Studio</span><span>Visualization</span></span>
          </a>
          <p>Architectural visualization studio.</p>
        </div>

        <nav className="ft-nav" aria-label="Sections">
          <h3>Sections</h3>
          <ul>
            {SECTIONS.map((s, i) => (
              <li key={s.href}>
                <a href={s.href} data-cursor="link">
                  <span aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
                  {s.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        {hasContact && (
          <div className="ft-contact">
            <h3>Contact</h3>
            <ul>
              {email && <li><a href={`mailto:${email}`} data-cursor="link">{email}</a></li>}
              {phone && <li><a href={`tel:${phone.replace(/\s+/g, '')}`} data-cursor="link">{phone}</a></li>}
              {location && <li>{location}</li>}
              {SITE.social.map((s) => (
                <li key={s.href}><a href={s.href} target="_blank" rel="noreferrer" data-cursor="link">{s.label} ↗</a></li>
              ))}
            </ul>
          </div>
        )}

        <div className="ft-controls">
          <h3>Sound</h3>
          <SoundToggle />
        </div>
      </div>

      <div className="ft-bottom">
        <span>© {YEAR} {SITE.name}</span>
        <span className="ft-coords" aria-hidden="true">Winter study · Pavilion on still water</span>
        <a href="#top" className="ft-top" data-cursor="link">
          Back to top
          <svg viewBox="0 0 10 14" aria-hidden="true"><path d="M5 13V1M1 5l4-4 4 4" /></svg>
        </a>
      </div>
    </footer>
  );
}
