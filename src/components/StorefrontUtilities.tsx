import {useEffect, useMemo, useRef, useState, type ReactNode} from 'react';
import {journalEntries} from '../lib/journal';
import {addressKey} from '../lib/checkout';
import {pad2} from '../content';
import './storefront-utilities.css';

export type Utility = 'search' | 'profile';

function UtilityDialog({onClose,children}:{onClose:()=>void;children:ReactNode}) {
  const ref = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  useEffect(()=>{
    const dialog = ref.current;
    if (!dialog) return;
    opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialog.showModal();
    dialog.querySelector<HTMLElement>('[data-first-focus]')?.focus();
    return ()=>{
      dialog.close();
      opener.current?.focus({preventScroll:true});
    };
  },[]);
  return <dialog ref={ref} className="utility-dialog utility-dialog--profile" data-site-utility=""
    aria-labelledby="site-utility-title"
    onCancel={event=>{event.preventDefault();onClose();}}
    onClick={event=>{if(event.currentTarget===event.target)onClose();}}>
    <div className="utility-panel">
      <header><div><p className="utility-eyebrow">Odaline</p><h2 id="site-utility-title">Your profile</h2></div>
        <button type="button" aria-label="Close" onClick={onClose}>×</button></header>
      {children}
    </div>
  </dialog>;
}

const profileKey = 'odaline.profile.v1';
export function StorefrontProfile({onClose}:{onClose:()=>void}) {
  const initial = useMemo(()=>{try{return localStorage.getItem(profileKey)?.slice(0,48) ?? '';}catch{return '';}},[]);
  const [name,setName] = useState(initial);
  const [message,setMessage] = useState(initial ? 'A profile is saved on this browser.' : '');
  return <UtilityDialog onClose={onClose}>
    <p>This is a browser-only profile, not an online account. Your bag and saved pieces stay on this browser; they do not sync to other devices. Clearing your profile also removes any example checkout address saved here.</p>
    <form onSubmit={event=>{
      event.preventDefault();
      const clean = name.trim();
      if (!clean) {setMessage('Enter a display name first.');return;}
      try{localStorage.setItem(profileKey,clean);setName(clean);setMessage('Profile saved on this browser.');}
      catch{setMessage('This browser has blocked local storage.');}
    }}>
      <label htmlFor="storefront-name">Display name</label>
      <input id="storefront-name" value={name} onChange={event=>{setName(event.target.value);setMessage('');}}
        maxLength={48} data-first-focus="" autoComplete="off"/>
      <div className="utility-actions">
        <button type="submit">Save profile</button>
        <button type="button" onClick={()=>{
          try{localStorage.removeItem(profileKey);localStorage.removeItem(addressKey);setName('');setMessage('Profile removed. Your bag and saved items were kept.');}
          catch{setMessage('This browser has blocked local storage.');}
        }}>Clear profile</button>
      </div>
      <p role="status">{message}</p>
    </form>
  </UtilityDialog>;
}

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
