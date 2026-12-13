import { SECTIONS } from '../site/content.js'
import { useSite } from '../site/useSite.js'
import { SoundToggle } from '../components/SoundToggle.jsx'

const YEAR = new Date().getFullYear()

export function Footer() {
  const { reduced } = useSite()
  const toTop = () => {
    window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' })
    document.getElementById('top')?.focus({ preventScroll: true })
  }
  return (
    <footer className="footer">
      <div className="footer-top">
        <a className="brand" href="#top" aria-label="Noctis, back to the top">
          <span className="brand-mark" aria-hidden="true" />
          NOCTIS
        </a>
        <nav className="footer-nav" aria-label="Footer">
          {SECTIONS.map((s) => (
            <a key={s.id} href={`#${s.id}`}>{s.label}</a>
          ))}
        </nav>
        <div className="footer-tools">
          <SoundToggle />
          <button type="button" className="tool to-top" onClick={toTop}>
            <span className="chev up" aria-hidden="true" />
            <span className="tool-label">Back to top</span>
          </button>
        </div>
      </div>
      <div className="footer-mid">
        <p className="footer-tag">Private aviation, after dark.</p>
        <p className="footer-contact">
          Enquiries: <a href="#contact">use our contact form</a>. We reply personally.
        </p>
      </div>
      <div className="footer-base">
        <p>© {YEAR} Noctis Aviation. All rights reserved.</p>
        <p>
          Aircraft model by{' '}
          <a href="https://sketchfab.com/3d-models/uploads-files-2139909-private-jet-black-8d1f499483104ad4835a12db470f85f7" target="_blank" rel="noreferrer">
            pmglobalmarketinginfo1
          </a>{' '}
          (<a href="http://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>). Finishes and footage rendered from it.
        </p>
      </div>
    </footer>
  )
}
