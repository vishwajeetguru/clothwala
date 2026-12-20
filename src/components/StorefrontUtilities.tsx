import {useEffect,useRef} from 'react';
import {journalEntries} from '../lib/journal';
import {pad2} from '../content';
import './storefront-utilities.css';

export function StorefrontJournal({onLook,note}:{onLook:(index:number)=>void;note?:string}) {
  const linkedHeading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    const heading = linkedHeading.current;
    if (!note || !heading) return;
    // App may reset the scroll when changing pages; run after layout and
    // use the actual sticky masthead height, including phone navigation.
    const frame = requestAnimationFrame(() => {
      const masthead = document.querySelector<HTMLElement>('[data-site-header]');
      heading.style.scrollMarginBlockStart = `${(masthead?.getBoundingClientRect().height ?? 0) + 16}px`;
      heading.focus({preventScroll: true});
      heading.scrollIntoView({block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'});
    });
    return () => cancelAnimationFrame(frame);
  }, [note]);
  return <main aria-labelledby="journal-title" className="journal-page">
    <header><p className="utility-eyebrow">Salt Line · Autumn Winter 2026</p><h1 id="journal-title">Journal</h1><p>Notes on cloth, cut, and how the collection comes together.</p></header>
    <div className="journal-entries">{journalEntries.map(entry=><article key={entry.look}>
      <p className="utility-eyebrow">{entry.label}</p>
      <h2 ref={note===String(entry.look) ? linkedHeading : undefined} tabIndex={-1}>{entry.title}</h2>
      <p>{entry.intro}</p>
      <details key={note} open={note===String(entry.look) || undefined}><summary>Read the note</summary><p>{entry.text}</p></details>
      <button type="button" onClick={()=>onLook(entry.look)}>View look {pad2(entry.look+1)} <span aria-hidden="true">↗</span></button>
    </article>)}</div>
  </main>;
}
