import { useMemo, useRef, useState } from 'react';
import { parseHeadline } from '../content.js';

function Words({ tokens, reveal }) {
  let wi = 0;
  return tokens.map((t, i) => {
    if (t.space) return ' ';
    const cls = ['w', t.italic && 'is-italic', t.cyan && 'is-cyan', t.warm && 'is-warm'].filter(Boolean).join(' ');
    const idx = wi++;
    return (
      <span className={cls} key={i}>
        {reveal ? (
          <span className="w-in" style={{ '--i': idx }}>{t.text}</span>
        ) : (
          t.text
        )}
      </span>
    );
  });
}

/**
 * Headline that runs one complete scan across its letterforms on hover.
 * pointerenter does not re-fire while moving between letters, and a running
 * scan is never restarted.
 */
export default function ScanHeadline({ text, id, as: Tag = 'h1', className = '' }) {
  const tokens = useMemo(() => parseHeadline(text), [text]);
  const [scanning, setScanning] = useState(false);
  const busy = useRef(false);

  const start = () => {
    if (busy.current) return;
    busy.current = true;
    setScanning(true);
  };
  const end = (e) => {
    if (e.animationName !== 'hl-scan' && e.animationName !== 'hl-scan-reduced') return;
    busy.current = false;
    setScanning(false);
  };

  return (
    <Tag
      id={id}
      className={`headline ${className}${scanning ? ' is-scanning' : ''}`}
      onPointerEnter={start}
      onAnimationEnd={end}
      data-cursor="scan"
    >
      <span className="hl-base">
        <Words tokens={tokens} reveal />
      </span>
      <span className="hl-layer hl-outline" aria-hidden="true">
        <Words tokens={tokens} />
      </span>
      <span className="hl-layer hl-lines" aria-hidden="true">
        <Words tokens={tokens} />
      </span>
      <span className="hl-layer hl-band" aria-hidden="true">
        <Words tokens={tokens} />
      </span>
      <span className="hl-beam" aria-hidden="true" />
    </Tag>
  );
}
