export function scrollToSection(id, reduced = false) {
  const el = document.getElementById(id)
  if (!el) return
  el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' })
}

/** Jump to Contact with an interest preselected (Charter / Ownership / General). */
export function requestContact(interest, reduced = false) {
  window.dispatchEvent(new CustomEvent('noctis:interest', { detail: interest }))
  scrollToSection('contact', reduced)
}
