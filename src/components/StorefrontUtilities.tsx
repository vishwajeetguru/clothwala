import {useEffect, useMemo, useRef, useState, type ReactNode} from 'react';
import {BRANDS} from '../lib/brands';
import {looks, pad2, price} from '../content';
import './storefront-utilities.css';

export type Utility = 'search' | 'profile';

function UtilityDialog({kind,onClose,children}:{kind:Utility;onClose:()=>void;children:ReactNode}) {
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
  return <dialog ref={ref} className="utility-dialog" data-site-utility=""
    aria-labelledby="site-utility-title"
    onCancel={event=>{event.preventDefault();onClose();}}
    onClick={event=>{if(event.currentTarget===event.target)onClose();}}>
    <div className="utility-panel">
      <header><div><p className="utility-eyebrow">Odaline</p><h2 id="site-utility-title">{kind==='search'?'Find a piece':'Your profile'}</h2></div>
        <button type="button" aria-label="Close" onClick={onClose}>×</button></header>
      {children}
    </div>
  </dialog>;
}

type SearchEntry = {key:string;title:string;detail:string;terms:string} & ({brandId:string;productId?:string} | {lookIndex:number});
const searchEntries: SearchEntry[] = [
  ...BRANDS.flatMap(brand=>[
    {key:brand.id,title:brand.name,detail:brand.location,terms:brand.tagline,brandId:brand.id},
    ...brand.products.map(item=>({key:item.id,title:item.name,detail:`${brand.name} · ${price(item.price)}`,terms:`${item.category} ${item.description}`,brandId:brand.id,productId:item.id})),
  ]),
  ...looks.map((look,i)=>({key:`look-${i}`,title:look.title,detail:`Collection · Look ${pad2(i+1)}`,terms:look.products.map(item=>item.name).join(' '),lookIndex:i})),
];

export function StorefrontSearch({onClose,onBrand,onLook}:{onClose:()=>void;onBrand:(id:string,productId?:string)=>void;onLook:(index:number)=>void}) {
  const [query,setQuery] = useState('');
  const tokens = query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  const matches = tokens.length ? searchEntries.filter(entry=>{
    const text = `${entry.title} ${entry.detail} ${entry.terms}`.toLocaleLowerCase();
    return tokens.every(token=>text.includes(token));
  }) : searchEntries.filter(entry=>!('productId' in entry)).slice(0,7);
  return <UtilityDialog kind="search" onClose={onClose}>
    <label htmlFor="storefront-query">Products, brands, and collection looks</label>
    <input id="storefront-query" type="search" value={query} onChange={event=>setQuery(event.target.value)}
      placeholder="Try poplin, knit, or Studio Odaline" data-first-focus="" autoComplete="off"/>
    <p role="status">{tokens.length ? `${matches.length} ${matches.length===1?'match':'matches'}${matches.length>24?' · Showing the first 24':''}` : 'Explore the showroom and collection'}</p>
    <ul className="utility-results">{matches.slice(0,24).map(entry=><li key={entry.key}>
      <button type="button" onClick={()=>{
        if ('lookIndex' in entry) onLook(entry.lookIndex);
        else onBrand(entry.brandId,entry.productId);
      }}><span><strong>{entry.title}</strong><small>{entry.detail}</small></span><span aria-hidden="true">↗</span></button>
    </li>)}</ul>
    {!matches.length && <p>Try a shorter phrase or search by brand name.</p>}
  </UtilityDialog>;
}

const profileKey = 'odaline.profile.v1';
export function StorefrontProfile({onClose}:{onClose:()=>void}) {
  const initial = useMemo(()=>{try{return localStorage.getItem(profileKey)?.slice(0,48) ?? '';}catch{return '';}},[]);
  const [name,setName] = useState(initial);
  const [message,setMessage] = useState(initial ? 'A profile is saved on this browser.' : '');
  return <UtilityDialog kind="profile" onClose={onClose}>
    <p>This is a browser-only profile, not an online account. Your bag and saved pieces stay on this browser; they do not sync to other devices.</p>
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
          try{localStorage.removeItem(profileKey);setName('');setMessage('Profile removed. Your bag and saved items were kept.');}
          catch{setMessage('This browser has blocked local storage.');}
        }}>Clear profile</button>
      </div>
      <p role="status">{message}</p>
    </form>
  </UtilityDialog>;
}

const entries = [
  {look:2, label:'01 / Fabric study',title:'The shape of chalk poplin',intro:'A crisp cloth with enough body to hold a full sleeve.',text:'The shirt dress uses volume at the shoulder and a simple line at the hem. A narrow olive belt draws the eye to the waist without flattening the folds. Use Silk Wipe on Look 03 to see how chalk, espresso, and sage change the way those folds read.'},
  {look:6, label:'02 / Styling note',title:'Black knit, cocoa pleats',intro:'A close-fitting layer balances the swing of a longer skirt.',text:'On Look 07, a raised neckline frames the face while asymmetric pleats give a different outline from each angle. The muted metallic flat adds just enough contrast near the hem. Open the Size Guide to see the demo measurements before choosing a size.'},
  {look:7, label:'03 / Material note',title:'Camel shearling at the harbour',intro:'A generous collar gives weight to an otherwise quiet silhouette.',text:'Look 08 pairs the broad collar of a camel coat with a closely ribbed cream layer. Burgundy at the shoe is the only deep accent. The proportions work because the coat carries the volume and the pieces underneath keep a cleaner line.'},
];
export function StorefrontJournal({onLook}:{onLook:(index:number)=>void}) {
  return <main aria-labelledby="journal-title" className="journal-page">
    <header><p className="utility-eyebrow">Salt Line · Autumn Winter 2026</p><h1 id="journal-title">Journal</h1><p>Notes on cloth, cut, and how the collection comes together.</p></header>
    <div className="journal-entries">{entries.map(entry=><article key={entry.look}>
      <p className="utility-eyebrow">{entry.label}</p><h2>{entry.title}</h2><p>{entry.intro}</p>
      <details><summary>Read the note</summary><p>{entry.text}</p></details>
      <button type="button" onClick={()=>onLook(entry.look)}>View look {pad2(entry.look+1)} <span aria-hidden="true">↗</span></button>
    </article>)}</div>
  </main>;
}
