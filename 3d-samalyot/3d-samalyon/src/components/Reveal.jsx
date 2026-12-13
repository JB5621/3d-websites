/**
 * Masked text reveal: the text slides up from behind a clipping mask each
 * time `k` changes (the inner element is remounted to restart the animation).
 */
export function Reveal({ k, as: Tag = 'span', className = '', delay = 0, children }) {
  return (
    <Tag className={`reveal ${className}`}>
      <span key={k} className="reveal-inner" style={{ animationDelay: `${delay}ms` }}>
        {children}
      </span>
    </Tag>
  )
}
