import { SiteProvider } from './site/SiteContext.jsx'
import Hero from './components/Hero.jsx'
import { Aircraft } from './sections/Aircraft.jsx'
import { Charter } from './sections/Charter.jsx'
import { Ownership } from './sections/Ownership.jsx'
import { Contact } from './sections/Contact.jsx'
import { Footer } from './sections/Footer.jsx'

export default function App() {
  return (
    <SiteProvider>
      <a className="skip" href="#aircraft">Skip the 3D tour</a>
      <main>
        <Hero />
        <Aircraft />
        <Charter />
        <Ownership />
        <Contact />
      </main>
      <Footer />
    </SiteProvider>
  )
}
