import { useSound } from '../audio/useSound.js';

/** Global sound control. Audio never starts until this is pressed. */
export default function SoundToggle({ className = '', compact = false }) {
  const { enabled, toggle } = useSound();
  return (
    <button
      type="button"
      className={`sound-toggle${enabled ? ' is-on' : ''} ${className}`}
      aria-pressed={enabled}
      aria-label={enabled ? 'Turn sound off' : 'Turn sound on'}
      onClick={toggle}
      data-cursor="link"
    >
      <span className="st-bars" aria-hidden="true">
        <i /><i /><i /><i />
      </span>
      {!compact && <span className="st-label">{enabled ? 'Sound on' : 'Sound off'}</span>}
    </button>
  );
}
