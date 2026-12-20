import {useRef, type KeyboardEvent} from 'react';

export default function ReviewModeToggle({realLife, count, onChange}: {realLife: boolean; count: number; onChange: (realLife: boolean) => void}) {
  const runway = useRef<HTMLButtonElement>(null);
  const real = useRef<HTMLButtonElement>(null);
  function switchWithKeys(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    e.stopPropagation();
    const showReviews = e.key === 'ArrowRight';
    onChange(showReviews);
    (showReviews ? real : runway).current?.focus({preventScroll: true});
  }
  return <><div className="review-mode-switch font-wide" role="group" aria-label="Runway presentation" onKeyDown={switchWithKeys}>
    <button ref={runway} type="button" aria-pressed={!realLife} data-review-runway onClick={() => onChange(false)}>Runway</button>
    <button ref={real} type="button" aria-pressed={realLife} onClick={() => onChange(true)}>
      <span className="review-mode-dot" aria-hidden="true">•</span> Real life <span className="review-mode-note-count">({count})</span>
    </button>
  </div>{realLife && <p className="review-top-hint font-wide">Tap any card to view note</p>}</>;
}
