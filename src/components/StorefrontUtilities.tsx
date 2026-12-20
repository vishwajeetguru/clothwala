import {useEffect, useMemo, useRef, useState, type ReactNode} from 'react';
import {mediaManifest} from '../lib/assets';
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
  return <dialog ref={ref} className={`utility-dialog utility-dialog--${kind}`} data-site-utility=""
    aria-labelledby="site-utility-title"
    onCancel={event=>{event.preventDefault();onClose();}}
    onClick={event=>{if(event.currentTarget===event.target)onClose();}}>
    <div className="utility-panel">
      <header><div><p className="utility-eyebrow">Odaline</p><h2 id="site-utility-title">{kind==='search'?'Find your next piece':'Your profile'}</h2></div>
        <button type="button" aria-label={kind==='search'?'Close search':'Close'} onClick={onClose}>×</button></header>
      {children}
    </div>
  </dialog>;
}

type SearchEntry = {key:string;title:string;detail:string;terms:string;image?:string;monogram?:string;kind:'product'|'brand'|'look'} & ({brandId:string;productId?:string} | {lookIndex:number});
const searchEntries: SearchEntry[] = [
  ...BRANDS.flatMap(brand=>[
    {key:brand.id,title:brand.name,detail:brand.location,terms:brand.tagline,brandId:brand.id,kind:'brand' as const,image:brand.logoImage,monogram:brand.monogramLogo},
    ...brand.products.map(item=>({key:item.id,title:item.name,detail:`${brand.name} · ${price(item.price)}`,terms:`${item.category} ${item.description}`,brandId:brand.id,productId:item.id,image:item.image,kind:'product' as const})),
  ]),
  ...looks.map((look,i)=>({key:`look-${i}`,title:look.title,detail:`Collection · Look ${pad2(i+1)}`,terms:look.products.map(item=>item.name).join(' '),lookIndex:i,kind:'look' as const,image:mediaManifest.looks[pad2(i+1)]?.src})),
];

const normalizeSearch = (value:string) => value.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const suggestions = ['Poplin','Knitwear','Accessories','Studio Odaline'];
const searchKey = 'odaline.search.recent.v1';
const groupLabels = {product:'Pieces',brand:'Houses',look:'Runway looks'} as const;
const featured = [
  ...searchEntries.filter(entry => ['brand:studio-odaline:08-1','brand:studio-odaline:03-1','brand:studio-odaline:08-2','brand:studio-odaline:07-2'].includes(entry.key)),
  ...searchEntries.filter(entry => entry.key==='look-2' || entry.key==='studio-odaline'),
];

export function StorefrontSearch({onClose,onBrand,onLook}:{onClose:()=>void;onBrand:(id:string,productId?:string)=>void;onLook:(index:number)=>void}) {
  const [query,setQuery] = useState('');
  const [visible,setVisible] = useState(24);
  const [group,setGroup] = useState<SearchEntry['kind']|'all'>('all');
  const [recent,setRecent] = useState<string[]>(()=>{
    try{
      const values: unknown = JSON.parse(localStorage.getItem(searchKey) ?? '[]');
      return Array.isArray(values) ? values.filter((v):v is string=>typeof v==='string'&&v.length<=80).slice(0,4) : [];
    }catch{return [];}
  });
  const input = useRef<HTMLInputElement>(null);
  const term = normalizeSearch(query);
  const matches = useMemo(()=>{
    if (!term) return featured;
    const tokens = term.split(' ');
    return searchEntries.map(entry=>{
      const title=normalizeSearch(entry.title);
      const haystack=normalizeSearch(`${entry.title} ${entry.detail} ${entry.terms}`);
      const rank=title===term?4:title.startsWith(term)?3:title.includes(term)?2:tokens.every(t=>title.includes(t))?1:0;
      return {entry,rank,match:tokens.every(t=>haystack.includes(t))};
    }).filter(item=>item.match).sort((a,b)=>b.rank-a.rank).map(item=>item.entry);
  },[term]);
  const filtered = group==='all' || !term ? matches : matches.filter(entry=>entry.kind===group);
  function persist(values:string[]){
    setRecent(values);
    try{localStorage.setItem(searchKey,JSON.stringify(values));}catch{/* current-session fallback */}
  }
  function update(value:string){setQuery(value);setGroup('all');setVisible(24);}
  function open(entry:SearchEntry){
    if (term) persist([query.trim(), ...recent.filter(value=>normalizeSearch(value)!==term)].slice(0,4));
    if ('lookIndex' in entry) onLook(entry.lookIndex);
    else onBrand(entry.brandId,entry.productId);
  }
  return <UtilityDialog kind="search" onClose={onClose}>
    <form className="search-field" role="search" onSubmit={event=>{event.preventDefault();if(filtered[0]&&term)open(filtered[0]);}}>
      <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.35"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/></svg>
      <label htmlFor="storefront-query">Search pieces, houses and runway looks</label>
      <input ref={input} id="storefront-query" type="search" value={query} onChange={event=>update(event.target.value)}
        placeholder="Try poplin, suede, or a house name" maxLength={80} data-first-focus="" autoComplete="off"/>
      {query && <button type="button" aria-label="Clear search" onClick={()=>{update('');input.current?.focus();}}>×</button>}
    </form>
    {!term && <div className="search-discovery">
      {recent.length>0 && <div className="search-chip-row"><span>Recent</span>{recent.map(value=><button key={value} onClick={()=>update(value)}>{value}</button>)}<button className="search-reset" onClick={()=>persist([])}>Clear recent</button></div>}
      <div className="search-chip-row"><span>Explore</span>{suggestions.map(value=><button key={value} onClick={()=>update(value)}>{value}</button>)}</div>
    </div>}
    {term && <div className="search-chip-row search-filters" role="group" aria-label="Filter search results">
      {(['all','product','brand','look'] as const).map(kind=><button key={kind} aria-pressed={group===kind} onClick={()=>{setGroup(kind);setVisible(24);}}>{kind==='all'?'All':groupLabels[kind]} <small>{kind==='all'?matches.length:matches.filter(entry=>entry.kind===kind).length}</small></button>)}
    </div>}
    <div className="search-results-heading"><h3>{term?'Search results':'A few pieces to begin'}</h3><p role="status">{term?`${filtered.length} ${filtered.length===1?'result':'results'}`:'From the collection'}</p></div>
    {filtered.length>0 ? <ul className="utility-results">{filtered.slice(0,visible).map(entry=><li key={entry.key}>
      <button type="button" onClick={()=>open(entry)}><span className="search-thumb" data-kind={entry.kind}>{entry.image && <img src={entry.image} alt="" loading="lazy" decoding="async" onError={event=>{event.currentTarget.hidden=true;}}/>}{entry.monogram && <span aria-hidden="true">{entry.monogram}</span>}</span>
        <span className="search-result-copy"><span>{entry.kind==='product'?'Piece':entry.kind==='brand'?'House':'Runway look'}</span><strong>{entry.title}</strong><small>{entry.detail}</small></span><span className="search-arrow" aria-hidden="true">↗</span></button>
    </li>)}</ul> : <div className="search-no-match"><p>No matches for “{query.trim()}”. Try a material, silhouette, or house name.</p><button onClick={()=>{update('');input.current?.focus();}}>Start a new search</button></div>}
    {filtered.length>visible && <button className="search-more" onClick={()=>setVisible(current=>current+24)}>Show more results</button>}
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
