import { useCallback, useEffect, useMemo, useState } from 'react'
import { AmbientAudio } from '../audio/AmbientAudio.js'
import { SiteContext } from './useSite.js'

const prefersReduced = () =>
  typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

/** Global sound + motion settings shared by the hero and every section. */
export function SiteProvider({ children }) {
  const [audio] = useState(() => new AmbientAudio())
  const [sound, setSound] = useState(false)
  const [reduced, setReduced] = useState(prefersReduced)

  useEffect(() => () => audio.dispose(), [audio])

  useEffect(() => {
    document.documentElement.classList.toggle('reduced-motion', reduced)
  }, [reduced])

  const toggleSound = useCallback(async () => {
    const a = audio
    if (sound) {
      a.disable()
      setSound(false)
    } else {
      setSound(await a.enable())
    }
  }, [sound, audio])

  const value = useMemo(
    () => ({ audio, sound, toggleSound, reduced, setReduced }),
    [audio, sound, toggleSound, reduced],
  )
  return <SiteContext.Provider value={value}>{children}</SiteContext.Provider>
}
