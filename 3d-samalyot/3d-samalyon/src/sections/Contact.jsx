import { useEffect, useRef, useState } from 'react'
import { INTERESTS } from '../site/content.js'

// Where enquiries are sent. Set VITE_CONTACT_ENDPOINT at build time to any
// endpoint that accepts a JSON POST and answers 2xx on success (for example a
// Formspree form URL, or your own serverless function).
const ENDPOINT = import.meta.env.VITE_CONTACT_ENDPOINT || ''

const EMPTY = { name: '', email: '', interest: '', message: '', company: '' }
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

function validate(v) {
  const e = {}
  if (!v.name.trim()) e.name = 'Please enter your name.'
  if (!v.email.trim()) e.email = 'Please enter your email address.'
  else if (!EMAIL_RE.test(v.email.trim())) e.email = 'That email address does not look complete.'
  if (!v.interest) e.interest = 'Please choose what you would like to discuss.'
  if (v.message.trim().length < 10) e.message = 'Please write a short message (at least 10 characters).'
  return e
}

function FieldError({ k, errors }) {
  if (!errors[k]) return null
  return (
    <p id={`e-${k}`} className="field-error">
      {errors[k]}
    </p>
  )
}

export function Contact() {
  const [values, setValues] = useState(EMPTY)
  const [errors, setErrors] = useState({})
  const [touched, setTouched] = useState(false)
  const [status, setStatus] = useState({ state: 'idle', message: '' })
  const formRef = useRef(null)

  // "Request a Flight" / "Discuss Ownership" preselect the interest.
  useEffect(() => {
    const on = (e) => setValues((v) => ({ ...v, interest: INTERESTS.includes(e.detail) ? e.detail : v.interest }))
    window.addEventListener('noctis:interest', on)
    return () => window.removeEventListener('noctis:interest', on)
  }, [])

  const set = (k) => (e) => {
    const next = { ...values, [k]: e.target.value }
    setValues(next)
    if (touched) setErrors(validate(next))
    if (status.state === 'error') setStatus({ state: 'idle', message: '' })
  }

  const submit = async (e) => {
    e.preventDefault()
    setTouched(true)
    const errs = validate(values)
    setErrors(errs)
    if (Object.keys(errs).length) {
      const first = formRef.current.querySelector(`[name="${Object.keys(errs)[0]}"]`)
      first?.focus()
      return
    }
    if (values.company) return // honeypot: silently drop bots, show nothing

    if (!ENDPOINT) {
      setStatus({
        state: 'error',
        message: 'Online enquiries are not connected yet, so your message has not been sent. Please try again later.',
      })
      return
    }

    setStatus({ state: 'sending', message: 'Sending your message…' })
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), 15000)
    try {
      const res = await fetch(ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          name: values.name.trim(),
          email: values.email.trim(),
          interest: values.interest,
          message: values.message.trim(),
        }),
        signal: ctrl.signal,
      })
      let body = null
      try {
        body = await res.json()
      } catch {
        /* not JSON: rely on the status code */
      }
      const failedInBody = body && (body.ok === false || body.success === false || body.error)
      if (!res.ok || failedInBody) throw new Error(`status ${res.status}`)
      setStatus({ state: 'sent', message: 'Thank you. Your message has been sent, and we will be in touch shortly.' })
      setValues(EMPTY)
      setTouched(false)
      setErrors({})
    } catch (err) {
      setStatus({
        state: 'error',
        message:
          err.name === 'AbortError'
            ? 'The connection timed out, so your message may not have been sent. Please try again.'
            : 'Something went wrong and your message was not sent. Please try again in a moment.',
      })
    } finally {
      clearTimeout(timer)
    }
  }

  const field = (k) => ({
    id: `f-${k}`,
    name: k,
    value: values[k],
    onChange: set(k),
    'aria-invalid': errors[k] ? 'true' : undefined,
    'aria-describedby': errors[k] ? `e-${k}` : undefined,
  })

  return (
    <section id="contact" className="contact" aria-labelledby="contact-title">
      <div className="contact-sky" aria-hidden="true">
        <div className="sky-layer a" />
        <div className="sky-layer b" />
      </div>
      <div className="contact-inner">
        <header className="contact-head">
          <p className="eyebrow">Contact</p>
          <h2 id="contact-title" className="display">
            Your Next Chapter
            <br />
            <em>Begins Above.</em>
          </h2>
          <p className="contact-lede">
            Tell us where you would like to go, or how you would like to own. A member of our team will reply personally.
          </p>
        </header>

        {status.state === 'sent' ? (
          <div className="form-sent" role="status">
            <span className="sent-mark" aria-hidden="true" />
            <p>{status.message}</p>
            <button type="button" className="btn btn-ghost" onClick={() => setStatus({ state: 'idle', message: '' })}>
              Send another message
            </button>
          </div>
        ) : (
          <form ref={formRef} className="contact-form" noValidate onSubmit={submit}>
            <div className="field">
              <label htmlFor="f-name">Name</label>
              <input type="text" autoComplete="name" {...field('name')} />
              <FieldError k="name" errors={errors} />
            </div>
            <div className="field">
              <label htmlFor="f-email">Email</label>
              <input type="email" autoComplete="email" inputMode="email" {...field('email')} />
              <FieldError k="email" errors={errors} />
            </div>
            <fieldset className="field interest" aria-describedby={errors.interest ? 'e-interest' : undefined}>
              <legend>I am interested in</legend>
              <div className="chips">
                {INTERESTS.map((opt) => (
                  <label key={opt} className={`chip ${values.interest === opt ? 'on' : ''}`}>
                    <input
                      type="radio"
                      name="interest"
                      value={opt}
                      checked={values.interest === opt}
                      onChange={set('interest')}
                      aria-invalid={errors.interest ? 'true' : undefined}
                    />
                    {opt}
                  </label>
                ))}
              </div>
              <FieldError k="interest" errors={errors} />
            </fieldset>
            <div className="field full">
              <label htmlFor="f-message">Message</label>
              <textarea rows={4} {...field('message')} />
              <FieldError k="message" errors={errors} />
            </div>
            <div className="hp" aria-hidden="true">
              <label htmlFor="f-company">Company</label>
              <input id="f-company" name="company" tabIndex={-1} autoComplete="off" value={values.company} onChange={set('company')} />
            </div>
            <div className="form-foot full">
              <p className={`form-status ${status.state}`} role={status.state === 'error' ? 'alert' : 'status'} aria-live="polite">
                {status.message}
              </p>
              <button type="submit" className="btn btn-solid" disabled={status.state === 'sending'}>
                {status.state === 'sending' ? 'Sending…' : 'Send Enquiry'}
                <span className="arrow" aria-hidden="true" />
              </button>
            </div>
          </form>
        )}
      </div>
    </section>
  )
}
