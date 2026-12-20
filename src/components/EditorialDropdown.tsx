import {useCallback, useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent} from 'react';
import {createPortal} from 'react-dom';
import './editorial-dropdown.css';

export interface DropdownChoice { value: string; label: string; }

interface Props {
  label: string;
  value: string;
  choices: readonly DropdownChoice[];
  onChange: (value: string) => void;
  caption?: string;
  className?: string;
}

export default function EditorialDropdown({label,value,choices,onChange,caption,className=''}: Props) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const search = useRef({text:'',at:0});
  const [open,setOpen] = useState(false);
  const [active,setActive] = useState(0);
  const [position,setPosition] = useState<CSSProperties>();
  const selected = Math.max(0,choices.findIndex(choice => choice.value === value));
  const selectedLabel = choices[selected]?.label ?? label;

  const place = useCallback(() => {
    if (!trigger.current) return;
    const rect = trigger.current.getBoundingClientRect();
    const width = Math.min(Math.max(rect.width, 156),window.innerWidth-16);
    const left = Math.min(Math.max(8,rect.left),window.innerWidth-width-8);
    const below = window.innerHeight-rect.bottom-12;
    const above = rect.top-12;
    const flipped = below < Math.min(240,choices.length*40) && above > below;
    const maxHeight = Math.max(44,Math.min(272,flipped ? above : below));
    setPosition({left,width,maxHeight, ...(flipped ? {bottom:window.innerHeight-rect.top+5,top:'auto'} : {top:rect.bottom+5,bottom:'auto'})});
  },[choices.length]);

  function show(at = selected) {
    if (!choices.length) return;
    place();
    search.current = {text:'',at:0};
    setActive(at);
    setOpen(true);
  }
  function hide() {setOpen(false);}
  function choose(i: number) {
    const choice = choices[i];
    if (!choice) return;
    hide();
    if (choice.value !== value) onChange(choice.value);
  }

  useEffect(() => {
    if (!open) return;
    function outside(event: PointerEvent) {
      if (!(event.target instanceof Node)) return;
      if (!trigger.current?.contains(event.target) && !list.current?.contains(event.target)) hide();
    }
    function scroll(event: Event) {
      if (event.target instanceof Node && list.current?.contains(event.target)) return;
      place();
    }
    document.addEventListener('pointerdown',outside,true);
    window.addEventListener('resize', place);
    window.addEventListener('scroll',scroll,true);
    return () => {document.removeEventListener('pointerdown',outside,true);window.removeEventListener('resize',place);window.removeEventListener('scroll',scroll,true);};
  },[open,place]);

  useEffect(() => {
    if (!open) return;
    const panel = list.current, item = panel?.children[active] as HTMLElement | undefined;
    if (!panel || !item) return;
    if (item.offsetTop < panel.scrollTop) panel.scrollTop = item.offsetTop;
    else if (item.offsetTop+item.offsetHeight > panel.scrollTop+panel.clientHeight) panel.scrollTop = item.offsetTop+item.offsetHeight-panel.clientHeight;
  },[active,open]);

  function keys(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === 'Tab') {hide();return;}
    if (event.key === 'Escape') {
      if (!open) return;
      event.preventDefault();event.stopPropagation();hide();return;
    }
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();event.stopPropagation();
      if (open) choose(active);else show();
      return;
    }
    if (['ArrowDown','ArrowUp','Home','End'].includes(event.key)) {
      event.preventDefault();event.stopPropagation();
      const current = open ? active : selected;
      const at = event.key === 'Home' ? 0 : event.key === 'End' ? choices.length-1 : Math.max(0,Math.min(choices.length-1,current+(event.key === 'ArrowDown'?1:-1)));
      if (open) setActive(at);else show(at);
      return;
    }
    if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
      const now = performance.now();
      const text = (now-search.current.at<620 ? search.current.text : '')+event.key.toLocaleLowerCase();
      let at = choices.findIndex(choice=>choice.label.toLocaleLowerCase().startsWith(text));
      if (at === -1) at = choices.findIndex(choice=>choice.label.toLocaleLowerCase().startsWith(event.key.toLocaleLowerCase()));
      if (at >= 0) {
        event.preventDefault();
        if (!open) show(at);else setActive(at);
        search.current = {text,at:now};
      }
    }
  }

  return <div className={`od-dropdown ${className}`} data-editorial-dropdown="">
    {caption && <span className="od-dropdown-caption" aria-hidden="true">{caption}</span>}
    <button ref={trigger} type="button" className="od-dropdown-trigger" role="combobox" aria-label={label} aria-haspopup="listbox"
      aria-expanded={open} aria-controls={id} aria-describedby={`${id}-value`} aria-activedescendant={open ? `${id}-${active}` : undefined}
      onBlur={hide} onClick={() => open ? hide() : show()} onKeyDown={keys}>
      <span id={`${id}-value`}>{selectedLabel}</span>
      <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><path d="m2 4.5 4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.05" strokeLinecap="round" strokeLinejoin="round"/></svg>
    </button>
    {typeof document !== 'undefined' && createPortal(
      <div ref={list} id={id} role="listbox" aria-label={label} className="od-dropdown-list" hidden={!open} style={position}>
        {open && choices.map((choice,i) => (
          <div key={choice.value} role="option" id={`${id}-${i}`} aria-selected={choice.value===value}
            className="od-dropdown-choice" data-current={i===active} onMouseDown={event=>event.preventDefault()}
            onPointerMove={event=>{if(event.pointerType==='mouse')setActive(i);}} onClick={()=>choose(i)}>
            <span>{choice.label}</span>{choice.value===value && <span aria-hidden="true">✓</span>}
          </div>
        ))}
      </div>,document.body)}
  </div>;
}
