import {useEffect, useRef, useState, type MouseEvent} from 'react';
import {brand} from '../content';
import './site-header.css';

const pages = ['collection', 'brands', 'journal'] as const;
export type SitePage = typeof pages[number];

interface Props {
  page: SitePage | 'account';
  accountActive: boolean;
  onNavigate: (page: SitePage) => void;
  bag: number;
  bagOpen: boolean;
  onOpenBag: () => void;
  overviewOpen: boolean;
  onOverview: () => void;
  savedCount: number;
  savedOpen: boolean;
  onSaved: () => void;
  fitAtelierOpen: boolean;
  onSearch: () => void;
  onProfile: () => void;
}

export default function SiteHeader({page,onNavigate,bag,bagOpen,onOpenBag,overviewOpen,onOverview,savedCount,savedOpen,onSaved,fitAtelierOpen,onSearch,onProfile,accountActive}:Props) {
  const [menuOpen,setMenuOpen] = useState(false);
  const menu = useRef<HTMLDivElement>(null);
  const menuTrigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const outside = (event: PointerEvent) => {
      if (event.target instanceof Node && !menu.current?.contains(event.target)) setMenuOpen(false);
    };
    const desktop = matchMedia('(min-width: 60rem)');
    const phone = matchMedia('(width < 48rem)');
    const dismissOnScroll = (event: Event) => {
      if (!phone.matches || (event.target instanceof Node && menu.current?.contains(event.target))) return;
      if (menu.current?.contains(document.activeElement)) menuTrigger.current?.focus({preventScroll:true});
      setMenuOpen(false);
    };
    const scrollEvents = ['scroll','wheel','touchmove'] as const;
    scrollEvents.forEach(type=>document.addEventListener(type,dismissOnScroll,{capture:true,passive:true}));
    const closeAtDesktop = () => {if (desktop.matches) setMenuOpen(false);};
    document.addEventListener('pointerdown',outside);
    desktop.addEventListener('change',closeAtDesktop);
    return () => {
      document.removeEventListener('pointerdown',outside);
      scrollEvents.forEach(type=>document.removeEventListener(type,dismissOnScroll,true));
      desktop.removeEventListener('change',closeAtDesktop);
    };
  },[menuOpen]);

  const choose = (action: () => void) => {
    if (menuOpen) menuTrigger.current?.focus({preventScroll:true});
    setMenuOpen(false);
    action();
  };
  function routeLink(event: MouseEvent<HTMLAnchorElement>, target: SitePage) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    setMenuOpen(false);
    onNavigate(target);
  }
  return (
    <header className="site-header" data-site-header>
      <div className="site-header-inner">
        <div className="site-header-menu" ref={menu}
          onKeyDown={event => {
            if (!menuOpen || event.key !== 'Escape') return;
            event.preventDefault();
            event.stopPropagation();
            setMenuOpen(false);
            menuTrigger.current?.focus({preventScroll:true});
          }}
          onBlur={event => {if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setMenuOpen(false);}}>
          <button ref={menuTrigger} type="button" aria-label="Menu" aria-expanded={menuOpen} aria-controls="site-mobile-menu" onClick={() => setMenuOpen(value => !value)}>
            <svg viewBox="0 0 18 18" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.15" aria-hidden="true"><path d="M1.5 4.5h15m-15 4.5h15m-15 4.5h15"/></svg><span>Menu</span>
          </button>
          <div id="site-mobile-menu" className="site-header-menu-panel" hidden={!menuOpen}>
            <button type="button" onClick={() => choose(onProfile)} aria-current={page==='account'?'page':undefined}>{accountActive?'Profile':'Sign in'}</button>
            <button type="button" onClick={() => choose(onOverview)} aria-haspopup="dialog" aria-controls="lookbook-overview">Overview grid</button>
            <button type="button" onClick={() => choose(onSaved)} aria-haspopup="dialog" aria-controls="saved-items">Saved ({savedCount})</button>
          </div>
        </div>

        <nav className="site-header-nav" aria-label="Main navigation">
          <ul>
            {pages.map((target,i) => <li key={target}>
              <a href={`#${target}`} onClick={event => routeLink(event,target)} aria-current={page === target ? 'page' : undefined}>
                <span>{brand.tabs[i]}</span>
              </a>
            </li>)}
          </ul>
        </nav>

        <a href="#collection" onClick={event => routeLink(event,'collection')} className="site-header-logo" aria-label="Odaline, collection">{brand.name}</a>

        <div className="site-header-utilities">
          <button type="button" className="site-header-desktop-utility" onClick={onProfile} aria-current={page==='account'?'page':undefined}>{accountActive?'Profile':'Sign in'}</button>
          <button type="button" aria-label="Search" onClick={onSearch} aria-haspopup="dialog" className="site-header-search">
            <svg viewBox="0 0 18 18" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.3" aria-hidden="true">
              <circle cx="7.7" cy="7.7" r="5.3"/><path d="m11.7 11.7 4.1 4.1"/>
            </svg>
          </button>
          <button type="button" onClick={onOverview} className="site-header-desktop-utility" aria-label={overviewOpen ? 'Close overview' : 'Overview grid'} aria-haspopup="dialog" aria-expanded={overviewOpen} aria-controls="lookbook-overview" title="Overview grid">
            <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.2" aria-hidden="true">
              <path d="M2 2h4.5v4.5H2zm7.5 0H14v4.5H9.5zM2 9.5h4.5V14H2zm7.5 0H14V14H9.5z" />
            </svg>
          </button>
          <button type="button" onClick={onSaved} className="site-header-desktop-utility" aria-label={`Saved items, ${savedCount} ${savedCount === 1 ? 'item' : 'items'}`} aria-haspopup="dialog" aria-expanded={savedOpen} aria-controls="saved-items">
            <svg viewBox="0 0 16 16" width="14" height="14" fill={savedCount ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.25" aria-hidden="true"><path d="M8 13.6 2.6 8.3a3.5 3.5 0 0 1 5-5l.4.4.4-.4a3.5 3.5 0 0 1 5 5Z"/></svg>
            <span>Saved ({savedCount})</span>
          </button>
          <button type="button" onClick={onOpenBag} className="site-header-bag" aria-label={`Open shopping bag, ${bag} ${bag === 1 ? 'item' : 'items'}`} aria-haspopup="dialog" aria-controls="shopping-bag" aria-expanded={bagOpen}>
            <svg viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.2" aria-hidden="true">
              <path d="M2.5 5.5h11l-.8 9h-9.4Z"/><path d="M5.5 5.5V4a2.5 2.5 0 0 1 5 0v1.5"/>
            </svg>
            <span>Bag (<span key={bag} className="bag-count inline-block">{bag}</span>)</span>
          </button>
        </div>
      </div>
      {fitAtelierOpen && <span className="site-header-fit" role="status"><span aria-hidden="true">• </span>Fit Atelier active</span>}
    </header>
  );
}
