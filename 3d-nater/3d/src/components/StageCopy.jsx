import { useEffect, useRef, useState } from 'react';
import ScanHeadline from './ScanHeadline.jsx';
import { STAGE_COPY } from '../content.js';

const pad = (n) => String(n).padStart(2, '0');

function Block({ index, leaving, onNext, onPrev, canPrev, canNext }) {
  const c = STAGE_COPY[index];
  return (
    <div className={`copy-block${leaving ? ' is-leaving' : ''}`} aria-hidden={leaving || undefined}>
      <div className="copy-index">
        <span className="ci-num">
          <b>{pad(index + 1)}</b>/{pad(STAGE_COPY.length)}
        </span>
        <span className="ci-rule" />
        <span className="ci-label">{c.label}</span>
      </div>
      <ScanHeadline text={c.headline} id={leaving ? undefined : 'stage-headline'} />
      <p className="copy-body">{c.body}</p>
      {!leaving && (
        <div className="copy-actions">
          <a className="btn-pill" href="#contact" data-cursor="link">
            <span>Start a project</span>
            <svg viewBox="0 0 24 10" aria-hidden="true"><path d="M0 5h22M18 1l4 4-4 4" /></svg>
          </a>
          <div className="copy-step" role="group" aria-label="Step through views">
            <button type="button" className="step-btn" onClick={onPrev} disabled={!canPrev} data-cursor="link" aria-label="Previous view">
              <svg viewBox="0 0 10 14" aria-hidden="true"><path d="M5 13V1M1 5l4-4 4 4" /></svg>
            </button>
            <button type="button" className="step-btn" onClick={onNext} disabled={!canNext} data-cursor="link" aria-label="Next view">
              <svg viewBox="0 0 10 14" aria-hidden="true"><path d="M5 1v12M1 9l4 4 4-4" /></svg>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function StageCopy({ stage, onNext, onPrev }) {
  const [leaving, setLeaving] = useState(null);
  const prev = useRef(stage);

  useEffect(() => {
    if (prev.current === stage) return;
    setLeaving(prev.current);
    prev.current = stage;
    const t = setTimeout(() => setLeaving(null), 260);
    return () => clearTimeout(t);
  }, [stage]);

  return (
    <section className="copy" aria-labelledby="stage-headline">
      {leaving !== null && <Block key={`l${leaving}`} index={leaving} leaving />}
      <Block
        key={stage}
        index={stage}
        onNext={onNext}
        onPrev={onPrev}
        canPrev={stage > 0}
        canNext
      />
    </section>
  );
}
