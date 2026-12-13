import { useSite } from '../site/useSite.js'

export function SoundToggle({ className = '' }) {
  const { sound, toggleSound } = useSite()
  return (
    <button
      type="button"
      className={`tool sound ${sound ? 'on' : ''} ${className}`}
      onClick={toggleSound}
      aria-pressed={sound}
      aria-label={sound ? 'Turn sound off' : 'Turn sound on'}
    >
      <span className="bars" aria-hidden="true">
        <i /><i /><i /><i />
      </span>
      <span className="tool-label">{sound ? 'Sound on' : 'Sound off'}</span>
    </button>
  )
}
