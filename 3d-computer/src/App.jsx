import { useEffect, useRef, useState } from 'react'
import './App.css'
import { showcaseFrame } from './motion'

const models = [
  { name: 'SILVER', tag: 'Arassa dizaýn. Täze pikirler.', cpu: '12 ýadro', ram: '32 GB', storage: '1 TB', text: 'Kümüş öwüşginli alýumin korpus. Dizaýn, kod we gündelik döredijilik üçin konsept noutbuk.', color: '#d6d8dc' },
  { name: 'SPACE BLACK', tag: 'Ünsüňiz diňe döredijilikde.', cpu: '16 ýadro', ram: '64 GB', storage: '2 TB', text: 'Gara alýumin öwüşgini we asuda minimalizm. Uly pikirler üçin döredilen konsept sazlama.', color: '#666970' },
  { name: 'MIDNIGHT', tag: 'Pikirleriňiz hemişe ýanyňyzda.', cpu: '8 ýadro', ram: '16 GB', storage: '512 GB', text: 'Gijäniň gök öwüşgini. Okuw, iş we täze başlangyçlar üçin şahsy döredijilik giňişligi.', color: '#78879c' },
]

const parts = [
  { number: '01', name: 'Prosesor', short: 'Kompýuteriň pikir merkezi.', title: 'Her hereketiň aňyrsyndaky güýç.', text: 'Prosesor (CPU) programmalaryň görkezmelerini ýerine ýetirýär. Ýadrolar birnäçe işi bilelikde işlemäge kömek edýär; laýyk saýlaw ulanýan programmalaryňyza baglydyr.', icon: '▦' },
  { number: '02', name: 'Operatiw ýat', short: 'Pikirleriňize giňişlik beriň.', title: 'Bir wagtyň özünde has köp iş.', text: 'Operatiw ýat (RAM) açyk programmalaryň wagtlaýyn maglumatlaryny saklaýar. Köp penjire, uly dizaýn faýllary we çylşyrymly taslamalar üçin has giň ýat peýdalydyr.', icon: '▤' },
  { number: '03', name: 'Grafiki prosesor', short: 'Her bir piksel janlanýar.', title: 'Görýän dünýäňizi döredýär.', text: 'Grafiki prosesor (GPU) şekilleri we 3D sahnalary hasaplaýar. Oýunlar, wideo montažy we 3D modellemek üçin onuň mümkinçilikleri aýratyn ähmiýetlidir.', icon: '▧' },
  { number: '04', name: 'SSD disk', short: 'Faýllaryňyzyň hemişelik ýeri.', title: 'Pikirleriňizi saklaýan ýer.', text: 'SSD disk ulgamyňyzy, programmalaryňyzy we şahsy faýllaryňyzy saklaýar. RAM-dan tapawutlylykda, kompýuter öçürilende hem maglumatlar diskde galýar.', icon: '▱' },
]

const keyRows = [
  ['esc', '◌', '☀', '▦', '⌕', '◉', '☾', '◀', '▶', '▶', '◁', '−', '+', '◉'],
  ['~', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '−', '=', 'delete'],
  ['tab', 'Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P', '[', ']', '∖'],
  ['caps', 'A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', ';', '’', 'return'],
  ['shift', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', ',', '.', '/', 'shift'],
  ['fn', '⌃', '⌥', '⌘', 'space', '⌘', '⌥', '◀', '▲', '▶'],
]

function Computer({ color, angle, closed = false, small = false }) {
  return <div className={`computer laptop ${small ? 'mini' : ''} ${closed ? 'closed' : ''}`} style={{ '--metal': color, '--turn': `${angle}deg` }} aria-hidden="true">
    <div className="laptop-shadow" />
    <div className="laptop-lid">
      <div className="lid-back"><span>n</span></div>
      <div className="laptop-bezel"><div className="laptop-display">
        <div className="display-menu"><span>◆ &nbsp; Finder &nbsp; File &nbsp; Edit &nbsp; View</span><span>◒ &nbsp; ▰ &nbsp; 09:41</span></div>
        <div className="display-notch"><span /></div>
        <div className="wallpaper-ribbon ribbon-one" /><div className="wallpaper-ribbon ribbon-two" /><div className="wallpaper-ribbon ribbon-three" />
        <div className="display-copy"><span>SPACE FOR YOUR NEXT IDEA</span><strong>Hello.</strong></div>
        <div className="display-dock">{['◈', '▧', '◎', '✉', '▤', '♫', '⚙'].map((icon, i) => <span key={i}>{icon}</span>)}</div>
      </div><span className="laptop-signature">Nexus Book</span></div>
    </div>
    <div className="laptop-base"><div className="laptop-hinge" /><div className="speaker speaker-left" /><div className="laptop-keyboard">{keyRows.map((row, i) => <div className="key-row" key={i}>{row.map((key, j) => <span key={j} className={key === 'space' ? 'key-space' : key.length > 2 ? 'key-wide' : ''}>{key === 'space' ? '' : key}</span>)}</div>)}</div><div className="speaker speaker-right" /><div className="trackpad" /><div className="base-lip" /><div className="laptop-port port-one" /><div className="laptop-port port-two" /></div>
  </div>
}

const chapters = [
  { label: '01 / DIZAÝN', title: 'Her tarapdan owadan.', text: 'Alýumin öwüşgini. Arassa çyzyklar. Her bir ownuk bölege üns.' },
  { label: '02 / AÇYLYŞ', title: 'Täze dünýäni aç.', text: 'Bir hereket bilen pikirleriňiz üçin täze giňişlik.' },
  { label: '03 / DÖREDIJILIK', title: 'Indi nobat sizde.', text: 'Ýazyň. Dizaýn ediň. Dörediň. Indiki uly pikiriňiz şu ýerden başlanýar.' },
]

function ScrollShowcase({ paused }) {
  const section = useRef(null)
  const [chapter, setChapter] = useState(0)
  useEffect(() => {
    const element = section.current
    let frame = 0
    const update = () => {
      frame = 0
      const rect = element.getBoundingClientRect()
      const position = showcaseFrame(rect.top, element.offsetHeight, window.innerHeight, paused)
      element.style.setProperty('--story-turn', `${position.turn}deg`)
      element.style.setProperty('--story-lid', `${position.lid}deg`)
      element.style.setProperty('--story-tilt', `${position.tilt}deg`)
      element.style.setProperty('--story-progress', position.progress)
      setChapter(position.chapter)
    }
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update) }
    update()
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
    }
  }, [paused])
  return <section className="scroll-story" ref={section} aria-label="Nexus Book dizaýn tanyşdyrylyşy">
    <div className="story-sticky">
      <div className="story-topline"><span>NEXUS BOOK</span><span>DIZAÝN BILEN TANYŞYŇ</span></div>
      <div className="story-halo" />
      <div className="story-word" aria-hidden="true">Beautiful.</div>
      <div className="story-scene" role="img" aria-label="Alýumin noutbuk gapagynyň açylyşynyň 3D görnüşi"><Computer color="#b6bcc8" angle={0} /></div>
      <div className="story-caption" key={chapter}><span className="eyebrow">{chapters[chapter].label}</span><h2>{chapters[chapter].title}</h2><p>{chapters[chapter].text}</p></div>
      <div className="story-bottom"><span>Öwrenmek üçin aşak süýşüriň ↓</span><div className="story-progress"><span /></div><span>0{chapter + 1} / 03</span></div>
    </div>
  </section>
}

function App() {
  const [paused, setPaused] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const root = useRef(null)
  const [model, setModel] = useState(0)
  const [angle, setAngle] = useState(-12)
  const [closed, setClosed] = useState(false)
  const [part, setPart] = useState(0)
  const [menu, setMenu] = useState(false)
  const [saved, setSaved] = useState(false)
  const drag = useRef(null)
  const chosen = models[model]
  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)')
    const sync = event => setPaused(event.matches)
    preference.addEventListener('change', sync)
    return () => preference.removeEventListener('change', sync)
  }, [])
  useEffect(() => {
    if (paused || !('IntersectionObserver' in window)) return
    const targets = root.current.querySelectorAll('.section-heading, .model-layout, .parts-layout, .about-content, .giant-logo')
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('revealed')
          observer.unobserve(entry.target)
        }
      })
    }, { threshold: .08 })
    targets.forEach(target => {
      if (target.getBoundingClientRect().top > window.innerHeight) {
        target.classList.add('reveal-pending')
        observer.observe(target)
      }
    })
    return () => {
      observer.disconnect()
      targets.forEach(target => target.classList.remove('reveal-pending', 'revealed'))
    }
  }, [paused])

  function changeModel(i) { setModel(i); setSaved(false) }
  function download() {
    const file = new Blob([`NEXUS BOOK ${chosen.name}\nKonsept konfigurasiýasy\nCPU: ${chosen.cpu}\nRAM: ${chosen.ram}\nSSD: ${chosen.storage}\n\nBu görkezme konfigurasiýasydyr; satuw teklibi däl.\n`], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(file)
    const a = document.createElement('a'); a.href = url; a.download = `nexus-${chosen.name.toLowerCase()}.txt`; a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000); setSaved(true)
  }
  return <div ref={root} className={paused ? 'site motion-paused' : 'site'} style={{ '--accent': '#cddcff' }}>
    <header className="header"><a className="logo" href="#" aria-label="Nexus baş sahypa"><span className="logo-symbol">n</span>nexus<span className="logo-dot">®</span></a><nav className={menu ? 'open' : ''} aria-label="Esasy menýu"><a href="#models" onClick={() => setMenu(false)}>Noutbuklar</a><a href="#inside" onClick={() => setMenu(false)}>Içine seret</a><a href="#about" onClick={() => setMenu(false)}>Biziň pikirimiz</a></nav><button className="motion-toggle" onClick={() => setPaused(!paused)} aria-pressed={paused} aria-label={paused ? "Animasiýalary işlet" : "Animasiýalary duruz"} title={paused ? "Animasiýalary işlet" : "Animasiýalary duruz"}>{paused ? '▷' : 'Ⅱ'}</button><a className="nav-cta" href="#models">Özüňkini tap <span>↗</span></a><button className="menu-button" aria-label="Menýu" aria-expanded={menu} onClick={() => setMenu(!menu)}>☰</button></header>
    <main>
      <section className="hero" aria-labelledby="hero-title">
        <div className="hero-copy"><div className="eyebrow"><span className="status-dot" /> NEXUS BOOK / ALÝUMIN KONSEPT</div><h1 id="hero-title">Ýeňil görnüş.<br /><span>Uly pikirler.</span></h1><p>Alýumin öwüşgini. Arassa çyzyklar. Döredijilik giňişligiňiz indi bir noutbukda.</p><a href="#models" className="button dark">Öz dünýäňi gur <span>↗</span></a><div className="hero-note"><span className="little-cube">◇</span><span>Başga bir tarapdan seret.<br /><strong>3D görnüşde öwren.</strong></span></div></div>
        <div className="hero-visual"><div className="visual-heading"><span>NEXUS BOOK — {chosen.name}</span><span className="live-label"><span /> INTERAKTIW 3D</span></div><div className="backdrop-word">Book.</div><div className="stage" role="group" aria-label="Noutbugyň 3D görnüşi. Süýşüriň ýa-da aşakdaky aýlaýjy düwmeleri ulanyň." onPointerDown={e => { if(e.button !== 0) return; drag.current = { x: e.clientX, angle }; e.currentTarget.setPointerCapture(e.pointerId) }} onPointerMove={e => { if(drag.current) setAngle(Math.max(-42, Math.min(35, drag.current.angle + (e.clientX - drag.current.x) * .16))) }} onPointerUp={() => { drag.current = null }} onPointerCancel={() => { drag.current = null }}><Computer color={chosen.color} angle={angle} closed={closed} /></div><div className="float-label"><span className="status-dot" /> PIKIRLERIŇIZE GÜÝÇ BERÝÄR</div><div className="visual-controls"><span className="drag-hint">↔ &nbsp; Aýlamak üçin süýşüriň</span><div className="scene-buttons"><button aria-label="Çepe aýla" onClick={() => setAngle(a => Math.max(-42, a - 10))}>↶</button><button aria-label="Görnüşi dikelt" onClick={() => { setAngle(-12); setClosed(false) }}>⟳</button><button aria-label="Saga aýla" onClick={() => setAngle(a => Math.min(35, a + 10))}>↷</button><button className={closed ? 'active' : ''} aria-pressed={closed} aria-label={closed ? "Noutbugy aç" : "Noutbugy ýap"} onClick={() => setClosed(!closed)}>{closed ? '▱' : '▰'}</button></div></div></div>
        <div className="hero-footer"><span>OÝLAN. DÖRET. GAÝTALA.</span><a href="#models">Aşakda has köp <span>↓</span></a><span>01 / 03</span></div>
      </section>
      <ScrollShowcase paused={paused} />
      <section className="models section" id="models"><div className="section-heading"><div><div className="eyebrow">01 / SAÝLAW SIZIŇKI</div><h2>Siziň ritmiňiz.<br />Siziň noutbugyňyz.</h2></div><p>Her pikire bir başlangyç gerek.<br />Özüňize laýyk konsepti saýlaň.</p></div><div className="model-layout"><div className="model-preview"><div className="preview-caption"><span>NEXUS BOOK / {chosen.name}</span><span>3D KONSEPT</span></div><Computer color={chosen.color} angle={-16} small /><div className="color-picks">{models.map((m, i) => <button key={m.name} style={{ background: m.color }} aria-label={`${m.name} reňki we modeli`} aria-pressed={i === model} onClick={() => changeModel(i)} />)}<span>Özüňe laýyk öwüşgin</span></div></div><div className="model-config"><div className="model-tabs" aria-label="Kompýuter modeli">{models.map((m, i) => <button key={m.name} className={model === i ? 'selected' : ''} aria-pressed={model === i} onClick={() => changeModel(i)}>{m.name}</button>)}</div><div className="config-copy" key={chosen.name}><span className="eyebrow">{chosen.tag}</span><h3>Nexus Book<span>↗</span></h3><p>{chosen.text}</p></div><div className="specs"><div><span>CPU</span><strong>{chosen.cpu}</strong></div><div><span>RAM</span><strong>{chosen.ram}</strong></div><div><span>SSD</span><strong>{chosen.storage}</strong></div></div><button className="button dark config-save" onClick={download}>{saved ? 'Sazlama ýüklenildi ✓' : 'Sazlamany ýatda sakla'}<span>↓</span></button><p className="fine-print" role="status">{saved ? 'Saýlan sazlamaňyz TXT faýly hökmünde ýüklenildi.' : 'Görkezme üçin konsept sazlamalar. Satuw teklibi däl.'}</p></div></div></section>
      <section id="inside" className="inside section"><div className="section-heading"><div><div className="eyebrow">02 / IÇKI DÜNÝÄ</div><h2>Daşynda dizaýn.<br />Içinde mümkinçilik.</h2></div><p>Gowy kompýuter gowy böleklerden başlanýar.<br />Her bölegiň nähili işleýändigini öwreniň.</p></div><div className="parts-layout"><div className="part-list">{parts.map((p, i) => <button key={p.name} className={part === i ? 'active' : ''} aria-pressed={part === i} onClick={() => setPart(i)}><span className="part-number">{p.number}</span><span><strong>{p.name}</strong><small>{p.short}</small></span><span className="part-arrow">↗</span></button>)}</div><div className="part-detail" aria-live="polite"><div className="part-detail-content" key={part}><div className="chip-illustration"><div className="chip"><span>{parts[part].icon}</span><small>NEXUS / {['CPU', 'RAM', 'GPU', 'SSD'][part]}</small></div><div className="circuit c-one" /><div className="circuit c-two" /></div><span className="eyebrow">{parts[part].number} / {parts[part].name}</span><h3>{parts[part].title}</h3><p>{parts[part].text}</p></div></div></div></section>
      <section className="about section" id="about"><div className="eyebrow">03 / BIZIŇ PIKIRIMIZ</div><div className="about-content"><h2>Tehnologiýa — gural.<br /><span>Esasy güýç — siz.</span></h2><div><p>Nexus Book — MacBook dizaýnyndan ylhamlanan noutbuk konsepti. Çylşyrymly sanlaryň aňyrsynda döredijiligi, täze pikirleri we adam mümkinçiliklerini görýäris.</p><a href="#hero-title" className="text-link">Başlangyja dolan <span>↗</span></a></div></div><div className="giant-logo">nexus<span>↗</span></div></section>
    </main><footer><a className="logo" href="#"><span className="logo-symbol">n</span>nexus®</a><span>Geljegi göz öňüne getir. Şu günden başla.</span><span>© {new Date().getFullYear()} Nexus · Konsept taslama</span></footer>
  </div>
}
export default App
