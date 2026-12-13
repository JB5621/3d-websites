import { useEffect, useRef } from 'react'
import { useSite } from '../site/useSite.js'
import { requestContact } from '../site/scroll.js'

/** Accessible detail overlay (native modal dialog: focus trap, Esc, focus return). */
export function DetailDialog({ open, onClose, item, eyebrow, cta = 'Enquire about this aircraft', interest = 'Charter' }) {
  const ref = useRef(null)
  const { reduced } = useSite()

  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])

  useEffect(() => {
    const d = ref.current
    const onCloseEvt = () => onClose()
    d.addEventListener('close', onCloseEvt)
    return () => d.removeEventListener('close', onCloseEvt)
  }, [onClose])

  return (
    <dialog
      ref={ref}
      className="detail"
      aria-labelledby="detail-title"
      onClick={(e) => {
        if (e.target === ref.current) ref.current.close() // backdrop click
      }}
    >
      {item && (
        <div className="detail-body">
          <div className="detail-media">
            <video
              key={item.id}
              src={item.src}
              poster={item.poster}
              muted
              loop
              playsInline
              autoPlay={!reduced}
              controls
              aria-label={`${item.name} video loop`}
            />
          </div>
          <div className="detail-text">
            <p className="eyebrow">{eyebrow}</p>
            <h3 id="detail-title" className="display">{item.name || item.title}</h3>
            <p>{item.detail || item.body}</p>
            <div className="detail-actions">
              <button
                type="button"
                className="btn btn-solid"
                onClick={() => {
                  ref.current.close()
                  requestContact(interest, reduced)
                }}
              >
                {cta}
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => ref.current.close()}>
                Close
              </button>
            </div>
          </div>
          <button type="button" className="detail-x" aria-label="Close" autoFocus onClick={() => ref.current.close()}>
            <span aria-hidden="true" />
          </button>
        </div>
      )}
    </dialog>
  )
}
