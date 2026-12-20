import {useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react';
import {brand,looks,pad2,price} from '../content';
import {mediaManifest} from '../lib/assets';
import {BRANDS, type ShowroomProduct} from '../lib/brands';
import {journalEntries} from '../lib/journal';
import './search-archive.css';

type Filter = 'all'|'pieces'|'houses'|'editorial';
type Entry = {id:string;title:string;sub:string;terms:string;image?:string;monogram?:string} & (
  | {kind:'pieces';product:ShowroomProduct}
  | {kind:'houses';houseId:string}
  | {kind:'editorial';look:number;note?:string}
);
const tabs: readonly [Filter,string][] = [['all','All'],['pieces','Pieces'],['houses','Houses'],['editorial','Editorial']];
const suggestions = [
  {wide:'Cashmere Knitwear',phone:'Cashmere'},
  {wide:'Tailored Outerwear',phone:'Outerwear'},
  {wide:'Silk Skirts',phone:'Silk Skirts'},
  {wide:'Studio Odaline',phone:'Studio Odaline'},
  {wide:'Leather Bags',phone:'Leather Bags',desktopOnly:true},
];
const houses: Entry[] = BRANDS.map(house=>({id:house.id,houseId:house.id,kind:'houses',title:house.name,sub:house.location,terms:house.tagline,image:house.logoImage,monogram:house.monogramLogo}));
const pieces: Entry[] = BRANDS.flatMap(house=>house.products.map(product=>({
  id:product.id,kind:'pieces',product,title:product.name,sub:house.name,image:product.image,
  terms:`${product.category} ${product.description} ${price(product.price)}`,
})));
const figure = (look:number)=>mediaManifest.looks[pad2(look+1)]?.src;
const editorial: Entry[] = [
  ...journalEntries.map(entry=>({id:`note-${entry.look}`,kind:'editorial' as const,look:entry.look,note:String(entry.look),title:entry.title,sub:'Journal · Salt Line',image:figure(entry.look),terms:`${entry.intro} ${entry.text} ${brand.season}`})),
  ...looks.map((look,i)=>({id:`look-${i}`,kind:'editorial' as const,look:i,title:look.title,sub:`Runway · Look ${pad2(i+1)}`,image:figure(i),terms:`${brand.season} Salt Line ${look.products.map(product=>product.name).join(' ')}`})),
];
const all = [...pieces,...houses,...editorial];
const curated = ['08-2','08-1','03-1','07-2'].flatMap(key=>pieces.filter(item=>item.id===`brand:studio-odaline:${key}`));
const normalize = (value:string)=>value.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const tokenBase = (token:string)=>token.length>4 && token.endsWith('s') ? token.slice(0,-1) : token;
const batch = 24;

type Props = {
  onClose:()=>void;
  onBrand:(id:string,productId?:string)=>void;
  onLook:(look:number)=>void;
  onJournal:(note?:string)=>void;
  onAdd:(id:string,size:string)=>boolean;
};

export default function SearchArchive({onClose,onBrand,onLook,onJournal,onAdd}:Props) {
  const dialogRef=useRef<HTMLDialogElement>(null);
  const appendedIndex=useRef<number|null>(null);
  const inputRef=useRef<HTMLInputElement>(null);
  const options=useRef<HTMLFieldSetElement>(null);
  const addTrigger=useRef<HTMLButtonElement|null>(null);
  const closeTimer=useRef<number|undefined>(undefined);
  const [query,setQuery]=useState('');
  const [filter,setFilter]=useState<Filter>('all');
  const [limit,setLimit]=useState(batch);
  const [mobile,setMobile]=useState(()=>matchMedia('(width < 48rem)').matches);
  const [closing,setClosing]=useState(false);
  const [sizing,setSizing]=useState<string|null>(null);
  const [feedback,setFeedback]=useState<{id:string;text:string}|null>(null);

  useLayoutEffect(()=>{
    const dialog=dialogRef.current;
    const header=document.querySelector<HTMLElement>('[data-site-header]');
    if (!dialog || !header) return;
    const opener=document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const narrow=matchMedia('(width < 48rem)');
    const root=document.documentElement;
    const previousOverflow=root.style.overflowY;
    const previousGutter=root.style.scrollbarGutter;
    const hasScrollbar=window.innerWidth>root.clientWidth;
    document.body.dataset.searchArchive='true';
    if (hasScrollbar) root.style.scrollbarGutter='stable';
    root.style.overflowY='hidden';
    const viewport=window.visualViewport;
    const measure=()=>{
      const headerBottom=Math.max(0,header.getBoundingClientRect().bottom);
      const viewportTop=viewport?.offsetTop ?? 0;
      const viewportHeight=viewport?.height ?? window.innerHeight;
      const top=Math.max(headerBottom,viewportTop);
      dialog.style.setProperty('--archive-header',`${headerBottom}px`);
      dialog.style.setProperty('--archive-top',`${top}px`);
      dialog.style.setProperty('--archive-visible-height',`${Math.max(0,viewportTop+viewportHeight-top)}px`);
      const focused=document.activeElement;
      if(focused instanceof HTMLElement && options.current?.contains(focused)) revealInside(dialog,focused);
    };
    const updateViewport=()=>{setMobile(narrow.matches);measure();};
    measure();
    const observer=new ResizeObserver(measure);
    observer.observe(header);
    narrow.addEventListener('change',updateViewport);
    window.addEventListener('resize',measure);
    viewport?.addEventListener('resize',measure);
    viewport?.addEventListener('scroll',measure);
    dialog.showModal();
    inputRef.current?.focus({preventScroll:true});
    return ()=>{
      window.clearTimeout(closeTimer.current);
      observer.disconnect();
      narrow.removeEventListener('change',updateViewport);
      window.removeEventListener('resize',measure);
      viewport?.removeEventListener('resize',measure);
      viewport?.removeEventListener('scroll',measure);
      delete document.body.dataset.searchArchive;
      root.style.overflowY=previousOverflow;
      root.style.scrollbarGutter=previousGutter;
      dialog.close();
      opener?.focus({preventScroll:true});
    };
  },[]);

  useEffect(()=>{
    if(!sizing) return;
    const first=options.current?.querySelector<HTMLButtonElement>('button');
    first?.focus({preventScroll:true});
    if(first && dialogRef.current) revealInside(dialogRef.current,first);
  },[sizing]);
  useLayoutEffect(()=>{
    const index=appendedIndex.current;
    appendedIndex.current=null;
    const dialog=dialogRef.current;
    if(index===null||!dialog) return;
    const first=dialog.querySelectorAll<HTMLButtonElement>('.archive-card-open')[index];
    if(first){first.focus({preventScroll:true});revealInside(dialog,first);}
  },[limit]);

  const term=normalize(query);
  const results=useMemo(()=>{
    if (!term) return filter==='houses' ? houses : filter==='editorial' ? editorial : curated;
    const matchTerm=term==='tailored outerwear'?'outerwear':term;
    const tokens=matchTerm.split(' ').map(tokenBase);
    return all.filter(entry=>filter==='all'||entry.kind===filter).map(entry=>{
      const title=normalize(entry.title);
      const haystack=normalize(`${entry.title} ${entry.sub} ${entry.terms}`);
      const rank=title===term?4:title.startsWith(term)?3:title.includes(term)?2:tokens.every(token=>title.includes(token))?1:0;
      return {entry,rank,found:tokens.every(token=>haystack.includes(token))};
    }).filter(item=>item.found).sort((a,b)=>b.rank-a.rank).map(item=>item.entry);
  },[filter,term]);
  const curatedView=!term&&(filter==='all'||filter==='pieces');
  const clear=()=>{changeQuery('');inputRef.current?.focus({preventScroll:true});};
  function changeQuery(next:string){setQuery(next);setLimit(batch);setSizing(null);setFeedback(null);}
  function changeFilter(next:Filter){setFilter(next);setLimit(batch);setSizing(null);setFeedback(null);}
  function close(after?:()=>void) {
    if (closing || closeTimer.current!==undefined) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {onClose();after?.();return;}
    setClosing(true);
    closeTimer.current=window.setTimeout(()=>{onClose();after?.();},220);
  }
  function open(entry:Entry){
    close(()=>{
      if(entry.kind==='pieces') onBrand(entry.product.brandId,entry.id);
      else if(entry.kind==='houses') onBrand(entry.houseId);
      else if(entry.note) onJournal(entry.note);
      else onLook(entry.look);
    });
  }
  function add(product:ShowroomProduct,size:string){
    const added=onAdd(product.id,size);
    setFeedback({id:product.id,text:added?`${size} added to Bag`:'Bag limit reached for this size.'});
    if(added){setSizing(null);addTrigger.current?.focus({preventScroll:true});}
  }

  return <dialog ref={dialogRef} className="search-archive" data-site-utility="" data-closing={closing||undefined}
    aria-labelledby="search-archive-title"
    onCancel={event=>{
      event.preventDefault();
      if(sizing){
        setSizing(null);
        const trigger=addTrigger.current;
        trigger?.focus({preventScroll:true});
        if(trigger) revealInside(event.currentTarget,trigger);
        return;
      }
      close();
    }}
    onFocus={event=>{if(event.target instanceof HTMLElement&&options.current?.contains(event.target)) revealInside(event.currentTarget,event.target);}}
    onClick={event=>{if(event.target===event.currentTarget)close();}}>
    <div className="archive-panel">
      <div className="archive-top">
        <h2 className="archive-eyebrow" id="search-archive-title">Search Archive</h2>
        <button className="archive-close" type="button" aria-label="Close search archive" onClick={()=>close()}><span className="archive-esc">Esc / </span>Close <span aria-hidden="true">×</span></button>
        <div className="archive-tabs" role="group" aria-label="Filter search results">{tabs.map(([key,label])=>
          <button key={key} type="button" aria-pressed={filter===key} onClick={()=>changeFilter(key)}>{label}</button>
        )}</div>
      </div>
      <form className="archive-form" role="search" onSubmit={event=>{event.preventDefault();if(term&&results[0])open(results[0]);}}>
        <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.35"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/></svg>
        <label htmlFor="archive-query" className="sr-only">Search garments, silhouettes, or houses</label>
        <input id="archive-query" ref={inputRef} type="search" value={query} onChange={event=>changeQuery(event.target.value)}
          placeholder={mobile?'Search garments, houses…':'Search garments, silhouettes, or houses…'}
          maxLength={100} autoComplete="off" />
        {query && <button className="archive-clear" type="button" onClick={clear}>Clear</button>}
      </form>
      <div className="archive-suggestions">
        <span>Suggestions:</span>
        <div className="archive-links">{suggestions.filter(suggestion=>!mobile||!suggestion.desktopOnly).map(suggestion=>
          <button key={suggestion.wide} type="button" onClick={()=>{changeFilter('all');changeQuery(mobile?suggestion.phone:suggestion.wide);}}>{mobile?suggestion.phone:suggestion.wide}</button>
        )}</div>
      </div>
      <div className="archive-layout">
        <section className="archive-results" aria-labelledby="archive-result-heading">
          <h3 id="archive-result-heading" className="archive-result-heading">
            {term?`Results (${results.length})`:curatedView?'Curated for you':filter==='houses'?'Explore the houses':'From the Journal and runway'}
          </h3>
          <p className="sr-only" aria-live="polite" aria-atomic="true">{term ? `${results.length} ${filter==='all'?'matching results':filter==='editorial'?'matching editorial entries':`matching ${filter}`}` : `${results.length} results`}</p>
          {results.length ? <ul className="archive-grid">{results.slice(0,limit).map((entry,index)=>{
            const product=entry.kind==='pieces'?entry.product:undefined;
            const expanded=sizing===entry.id;
            return <li key={entry.id} className="archive-card">
              <button type="button" className="archive-card-open" onClick={()=>open(entry)} aria-label={product?`${entry.title}, ${entry.sub}, ${price(product.price)}`:entry.title}>
                <ArchiveThumb key={entry.image??entry.id} entry={entry} eager={curatedView} />
                <span className="archive-meta"><span className="archive-number" aria-hidden="true">{pad2(index+1)}</span>
                  <span><strong className="archive-title">{entry.title}</strong><span className="archive-price">{product?price(product.price):entry.sub}</span>
                    {product&&term&&<small className="archive-card-house">{entry.sub}</small>}</span>
                </span>
              </button>
              {product&&<button className="archive-add" type="button" aria-label={expanded?`Cancel size selection for ${entry.title}`:`Add ${entry.title}`} aria-expanded={product.sizes.length>1?expanded:undefined}
                onClick={event=>{
                  addTrigger.current=event.currentTarget;
                  setFeedback(null);
                  if(product.sizes.length===1){setSizing(null);add(product,product.sizes[0]);}
                  else setSizing(expanded?null:entry.id);
                }}><span aria-hidden="true">{expanded?'−':'+'}</span> {expanded?'Cancel':'Add'}</button>}
              {product&&expanded&&<fieldset className="archive-sizes" ref={options}>
                <legend>Choose size<span className="sr-only"> for {entry.title}</span></legend>
                <div className="archive-options">{product.sizes.map(size=>
                  <button key={size} type="button" aria-label={`Add size ${size}`} onClick={()=>add(product,size)}>{size}</button>)}</div>
              </fieldset>}
              {feedback?.id===entry.id&&<p className="archive-feedback" role="status">{feedback.text}</p>}
            </li>;
          })}</ul> : <div className="archive-empty"><p>{filter==='houses'?'No houses found':filter==='pieces'?'No pieces found':filter==='editorial'?'No editorial results':'No results'} for “{query.trim()}”.</p><button type="button" onClick={clear}>Clear search</button></div>}
          {results.length>limit&&<button className="archive-more" type="button" onClick={()=>{appendedIndex.current=limit;setLimit(count=>count+batch);}}>Show more results</button>}
        </section>
        <aside className="archive-side" aria-label="Archive discovery">
          <div className="archive-side-group"><h3>Featured houses</h3><div className="archive-side-links">{houses.map(house=>
            <button type="button" key={house.id} onClick={()=>open(house)}>{house.title} <span aria-hidden="true">→</span></button>
          )}</div></div>
          <div className="archive-side-group"><h3>Seasonal edits</h3><div className="archive-side-links">
            <button type="button" onClick={()=>close(()=>onLook(0))}>{brand.season}</button>
            <button type="button" onClick={()=>close(()=>onJournal())}>Salt Line</button>
          </div></div>
        </aside>
      </div>
    </div>
  </dialog>;
}

function revealInside(dialog:HTMLDialogElement,target:HTMLElement){
  const view=dialog.getBoundingClientRect();
  const item=target.getBoundingClientRect();
  const padding=8;
  if(item.top<view.top+padding || item.height>view.height-padding*2) dialog.scrollTop+=item.top-view.top-padding;
  else if(item.bottom>view.bottom-padding) dialog.scrollTop+=item.bottom-view.bottom+padding;
}

function ArchiveThumb({entry,eager}:{entry:Entry;eager:boolean}){
  const [failed,setFailed]=useState(false);
  return <span className="archive-thumb" data-kind={entry.kind}>
    {failed || (!entry.image&&!entry.monogram) ? <span className="archive-thumb-fallback">Image unavailable</span>
      : entry.image ? <img src={entry.image} alt="" loading={eager?'eager':'lazy'} decoding="async" onError={()=>setFailed(true)} />
        : <span aria-hidden="true">{entry.monogram}</span>}
  </span>;
}
