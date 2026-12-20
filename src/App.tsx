import {lazy, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState} from 'react';
import {BRANDS, type ShowroomProduct} from './lib/brands';
import {StorefrontJournal} from './components/StorefrontUtilities';
import SearchArchive from './components/SearchArchive';
import StorefrontLoader from './components/StorefrontLoader';
import ShopLookDrawer from './components/ShopLookDrawer';
import {BAG_STORAGE, SAVED_STORAGE, persistShopState, restoreBag, restoreSaved} from './lib/shop-storage';
import {signedIn} from './lib/account';
import BagDrawer from './components/BagDrawer';
import {addPiece, bagLineKey, changeQuantity, changeSize, sizesFor, type BagItem} from './lib/bag';
import Cursor from './components/Cursor';
import SiteHeader, {type SitePage} from './components/SiteHeader';
import FitAtelierOverlay from './components/FitAtelierOverlay';
import {hasFitGuide, type FitSize, type FitUnit} from './lib/fit';
import LookbookGrid from './components/LookbookGrid';
import LookCounter from './components/LookCounter';
import {LookTitle, Ticks} from './components/LookMeta';
import Rail from './components/Rail';
import Runway from './components/Runway';
import RealLifeReviews from './components/RealLifeReviews';
import ReviewModeToggle from './components/ReviewModeToggle';
import SilkWipeOverlay from './components/SilkWipeOverlay';
import {SILK_ID, SILK_LOOK, type SilkColour} from './lib/silk';
import './components/silk-integration.css';
import {reviewCount} from './lib/reviews';
import './components/review-mode.css';
import SavedDrawer, {type SavedItem} from './components/SavedDrawer';
import {brand, looks, pad2} from './content';
import {useActiveIndex} from './hooks/useActiveIndex';
import {useCollectionMedia} from './hooks/useCollectionMedia';
import {useReducedMotion} from './hooks/useReducedMotion';
import {activeIndex, cancelLookRequest, goToLook, motion} from './lib/motion';

const Account = lazy(() => import('./components/Account'));
const Checkout = lazy(() => import('./components/Checkout'));
const BrandShowroomPage = lazy(() => import('./components/BrandShowroomPage'));
function routeFromHash(): {page: SitePage | 'checkout' | 'account'; id?: string; productId?: string} {
  const [page, id, productId] = window.location.hash.slice(1).split('/');
  return {page: page === 'brands' || page === 'journal' || page === 'checkout' || page === 'account' ? page : 'collection', id, productId};
}

const d = (s: number) => ({'--d': `${s}s`}) as React.CSSProperties;

export default function App() {
  const [route, setRoute] = useState(routeFromHash);
  const [utility,setUtility] = useState<'search' | null>(null);
  const [accountActive,setAccountActive] = useState(signedIn);
  const [searchSelection,setSearchSelection] = useState(0);
  const activeBrand = BRANDS.find(brand => brand.id === route.id) ?? BRANDS[0];
  const page = route.page;
  const reduced = useReducedMotion();
  const active = useActiveIndex();
  const media = useCollectionMedia(page==='collection',active);
  const abandonLook = media.abandon;
  const [rendered,setRendered] = useState(false);
  const [renderProblem,setRenderProblem] = useState('');
  const [rendererEpoch,setRendererEpoch] = useState(0);
  const stageRef = useRef<HTMLElement>(null);
  const opening = !media.started || !rendered || !!renderProblem;

  useLayoutEffect(()=>{
    if (page!=='collection') {setRendered(false);setRenderProblem('');}
  },[page]);
  useLayoutEffect(()=>{
    if(page==='collection'&&!opening)document.documentElement.classList.add('is-in');
  },[page,opening]);

  const onReady=useCallback(()=>setRendered(true),[]);
  // The current rail assets have already decoded in the collection loader.
  const onRailReady=useCallback(()=>{},[]);
  const onRailError=useCallback(()=>setRenderProblem('Some product photos could not be displayed.'),[]);
  const onRunwayError=useCallback(()=>setRenderProblem('The runway could not start on this device.'),[]);

  function retryLoading(){
    if(renderProblem){setRendered(false);setRenderProblem('');setRendererEpoch(epoch=>epoch+1);}
    else media.retry();
  }
  const [wipeOpen, setWipeOpen] = useState(false);
  const [wipeColour, setWipeColour] = useState<SilkColour>('espresso');
  const wipeTrigger = useRef<HTMLButtonElement>(null);
  const wipeArrived = useRef(false);
  const restoreWipeFocus = useRef(false);

  const closeWipe = useCallback((restoreFocus = false) => {
    motion.wipeDragging = false;
    restoreWipeFocus.current = restoreFocus;
    setWipeOpen(false);
  }, []);

  useLayoutEffect(() => {
    motion.wipeOpen = wipeOpen;
    if (!wipeOpen && restoreWipeFocus.current) {
      restoreWipeFocus.current = false;
      const trigger=wipeTrigger.current;
      (trigger?.isConnected?trigger:stageRef.current)?.focus({preventScroll: true});
    }
    return () => {motion.wipeOpen = false; motion.wipeDragging = false;};
  }, [wipeOpen]);
  useLayoutEffect(() => {motion.wipeColour = wipeColour;}, [wipeColour]);

  useEffect(() => {
    if (!wipeOpen) return;
    if (active === SILK_LOOK) wipeArrived.current = true;
    else if (wipeArrived.current) closeWipe();
  }, [active, wipeOpen, closeWipe]);
  useLayoutEffect(()=>{
    if(wipeOpen)stageRef.current?.querySelector<HTMLElement>('[data-silk-slider]')?.focus({preventScroll:true});
  },[wipeOpen]);

  useEffect(() => {
    if (!wipeOpen) return;
    const onWipeKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || document.querySelector('dialog[open]')) return;
      if(event.key==='Escape') {event.preventDefault();closeWipe(true);return;}
      if(event.key!=='Tab') return;
      const controls=Array.from(stageRef.current?.querySelectorAll<HTMLElement>(
        '.silk-wipe button:not([disabled]), .silk-wipe [tabindex="0"]',
      ) ?? []).filter(node=>node.getClientRects().length>0);
      if(!controls.length)return;
      const index=controls.indexOf(document.activeElement as HTMLElement);
      if(index<0 || (event.shiftKey?index===0:index===controls.length-1)){
        event.preventDefault();
        controls[event.shiftKey?controls.length-1:0].focus({preventScroll:true});
      }
    };
    window.addEventListener('keydown', onWipeKey);
    return () => window.removeEventListener('keydown', onWipeKey);
  }, [wipeOpen, closeWipe]);


  const [reviewMode, setReviewMode] = useState(false);
  const [reviewLook, setReviewLook] = useState(0);
  const [reviewRailCollapsed, setReviewRailCollapsed] = useState(true);
  const [expandedReview, setExpandedReview] = useState<string | null>(null);
  const [allReviews, setAllReviews] = useState(false);

  const leaveReviews = useCallback((restoreFocus = false) => {
    setExpandedReview(null);
    setAllReviews(false);
    setReviewMode(false);
    if (restoreFocus) stageRef.current?.querySelector<HTMLButtonElement>('[data-review-runway]')?.focus({preventScroll: true});
  }, []);

  const switchReviewMode = (next: boolean) => {
    if (next === reviewMode) return;
    if (!next) {leaveReviews(); return;}
    closeWipe();
    // Select the look physically nearest to the front, not a queued future target.
    setReviewLook(activeIndex());
    setReviewRailCollapsed(true);
    motion.dragging = false;
    document.documentElement.classList.remove('is-dragging');
    motion.target = Math.round(motion.p);
    setReviewMode(true);
  };

  useLayoutEffect(() => {
    motion.reviewFocusTarget = reviewMode ? 1 : 0;
    if (reviewMode) {
      motion.reviewLook = reviewLook;
      document.body.dataset.realLife = 'true';
    } else delete document.body.dataset.realLife;
    return () => {
      motion.reviewFocusTarget = 0;
      delete document.body.dataset.realLife;
    };
  }, [reviewMode, reviewLook]);

  useEffect(() => {
    if (!reviewMode) return;
    const onEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented || document.querySelector('dialog[open]')) return;
      event.preventDefault();
      if (expandedReview) setExpandedReview(null);
      else if (allReviews) setAllReviews(false);
      else leaveReviews(true);
    };
    window.addEventListener('keydown', onEscape);
    return () => window.removeEventListener('keydown', onEscape);
  }, [reviewMode, expandedReview, allReviews, leaveReviews]);

  const [fitAtelierOpen, setFitAtelierOpen] = useState(false);
  const [fitSize, setFitSize] = useState<FitSize>('M');
  const [fitUnit, setFitUnit] = useState<FitUnit>('cm');
  const [fitPiece, setFitPiece] = useState<{id: string; lookIndex: number; productIndex: number} | null>(null);
  const [fitNotice, setFitNotice] = useState('');
  const fitTrigger = useRef<HTMLButtonElement>(null);

  const closeFit = useCallback((restoreFocus = true) => {
    setFitAtelierOpen(false);
    if (restoreFocus) fitTrigger.current?.focus({preventScroll: true});
  }, []);
  const toggleWipe = (trigger: HTMLButtonElement) => {
    if (wipeOpen) {closeWipe(true); return;}
    wipeTrigger.current = trigger;
    wipeArrived.current = activeIndex() === SILK_LOOK;
    motion.dragging = false;
    document.documentElement.classList.remove('is-dragging');
    stageRef.current?.style.setProperty('--wipe-frame-ready', '0');
    motion.wipePos = .5;
    goToLook(SILK_LOOK);
    leaveReviews();
    closeFit(false);
    setWipeOpen(true);
  };
  const openFit = (id: string, trigger: HTMLButtonElement) => {
    const [lookIndex, productIndex] = id.split('-').map(Number);
    const piece = looks[lookIndex]?.products[productIndex];
    if (!piece || !hasFitGuide(piece.kind)) return;
    leaveReviews();
    closeWipe();
    fitTrigger.current = trigger;
    stageRef.current?.style.setProperty('--fit-diagram-ready', '0');
    motion.dragging = false;
    document.documentElement.classList.remove('is-dragging');
    goToLook(lookIndex);
    setFitPiece({id, lookIndex, productIndex});
    setFitSize('M');
    setFitNotice('');
    setFitAtelierOpen(true);
  };

  useLayoutEffect(() => {
    if (fitAtelierOpen && fitPiece) {
      document.body.dataset.fitAtelier = 'true';
      motion.fitLook = fitPiece.lookIndex;
      motion.fitZoomTarget = 1;
    } else {
      delete document.body.dataset.fitAtelier;
      motion.fitZoomTarget = 0;
    }
    return () => {
      delete document.body.dataset.fitAtelier;
      motion.fitZoomTarget = 0;
    };
  }, [fitAtelierOpen, fitPiece]);

  useEffect(() => {
    if (!fitAtelierOpen) return;
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      event.preventDefault();
      closeFit();
    };
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  }, [fitAtelierOpen, closeFit]);

  const [bag, setBag] = useState<BagItem[]>(restoreBag);
  const [bagOpen, setBagOpen] = useState(false);
  const checkoutOrigin = useRef('#collection');
  const [overviewOpen, setOverviewOpen] = useState(false);
  const [saved, setSaved] = useState<SavedItem[]>(restoreSaved);
  const [shopLook, setShopLook] = useState<number | null>(null);
  useEffect(() => {persistShopState(BAG_STORAGE,bag);},[bag]);
  useEffect(() => {persistShopState(SAVED_STORAGE,saved);},[saved]);
  const [savedOpen, setSavedOpen] = useState(false);
  const openSaved = useCallback(() => {closeFit(false);setSavedOpen(true);}, [closeFit]);
  const closeSaved = useCallback(() => setSavedOpen(false), []);
  const removeSaved = (id: string) => {
    setSaved(items => items.filter(item => item.id !== id));
  };
  const toggleSaved = (id: string) => {
    if (!/^\d+-\d+$/.test(id)) return;
    const [lookIndex, productIndex] = id.split('-').map(Number);
    if (!looks[lookIndex]?.products[productIndex]) return;
    const addedAt = Date.now();
    setSaved(items => items.some(item => item.id === id)
      ? items.filter(item => item.id !== id)
      : [...items, {id, lookIndex, productIndex, addedAt}]);
  };
  const clearStageModes = useCallback(() => {
    setShopLook(null);
    cancelLookRequest();
    abandonLook();
    leaveReviews();
    closeWipe();
    closeFit(false);
    motion.dragging = false;
    motion.target = Math.round(motion.target);
    document.documentElement.classList.remove('is-dragging');
  }, [leaveReviews, closeWipe, closeFit,abandonLook]);

  useEffect(() => {
    const syncRoute = () => {
      const next = routeFromHash();
      if (next.page !== 'collection') clearStageModes();
      setRoute(next);
    };
    window.addEventListener('hashchange', syncRoute);
    return () => window.removeEventListener('hashchange', syncRoute);
  }, [clearStageModes]);

  const navigate = (next: SitePage, id?: string, productId?: string) => {
    if (next === page && (next === 'collection' || (next === 'journal' && route.id === id) ||
        (next === 'brands' && (id ?? activeBrand.id) === activeBrand.id && !productId && !route.productId))) return;
    if (next !== 'collection') {
      clearStageModes();
      document.documentElement.classList.add('is-in');
    }
    const hash = next === 'brands' && id ? `#brands/${id}${productId ? `/${productId}` : ''}` : next === 'journal' && id ? `#journal/${id}` : `#${next}`;
    window.history.pushState(null, '', hash);
    setRoute(routeFromHash());
  };

  useLayoutEffect(() => {
    if (page === 'collection') return;
    const root = document.documentElement;
    root.classList.add('is-in', 'is-showroom');
    window.scrollTo({top: 0, behavior: 'instant'});
    return () => root.classList.remove('is-showroom');
  }, [page, activeBrand.id]);

  const shopSavedLook = (index: number) => {
    leaveReviews();
    closeWipe();
    navigate('collection');
    goToLook(index);
    setSavedOpen(false);
    setShopLook(index);
  };

  const openOverview = useCallback(() => {closeFit(false);setOverviewOpen(true);}, [closeFit]);
  const closeOverview = useCallback(() => setOverviewOpen(false), []);
  const openLook = (index: number) => {
    leaveReviews();
    closeWipe();
    navigate('collection');
    goToLook(index);
    setOverviewOpen(false);
  };

  const bagCount = bag.reduce((count, item) => count + item.qty, 0);
  const openBag = useCallback(() => {closeFit(false);setBagOpen(true);}, [closeFit]);
  const closeBag = useCallback(() => setBagOpen(false), []);
  const chooseSize = (id: string, size: string) => {
    if (changeSize(bag,id,size) === bag) return false;
    setBag(items => changeSize(items,id,size));
    return true;
  };
  const adjustQuantity = (id: string, delta: -1 | 1) => {setBag(items => changeQuantity(items,id,delta));};
  const removePiece = (id: string) => {setBag(items => items.filter(item => bagLineKey(item) !== id));};


  useEffect(() => {
    motion.reduced = reduced;
  }, [reduced]);

  const add = useCallback((id: string, size: string, colour?: SilkColour) => {
    if (addPiece(bag, id, size, colour) === bag) return false;
    setBag(items => addPiece(items, id, size, colour));
    return true;
  }, [bag]);

  const addShowroom = (item: ShowroomProduct, size: string) => {
    if (!add(item.id, size)) return false;
    setBagOpen(true);
    return true;
  };

  const addWipeSelection = (colour: SilkColour, size: string) => {
    if (!add(SILK_ID, size, colour)) return false;
    setBagOpen(true);
    return true;
  };

  const addReviewedSize = (productIndex: number, size: string) => {
    const product = looks[reviewLook]?.products[productIndex];
    if (!product || !sizesFor(product.kind).includes(size)) return false;
    if (!add(`${reviewLook}-${productIndex}`, size)) return false;
    setBagOpen(true);
    return true;
  };

  const confirmFit = () => {
    if (!fitPiece || !fitAtelierOpen) return;
    if (add(fitPiece.id, fitSize)) closeFit();
    else setFitNotice('This size has reached the bag quantity limit.');
  };

  const addSaved = (id: string, size: string) => {
    const item = saved.find(piece => piece.id === id);
    const product = item && looks[item.lookIndex]?.products[item.productIndex];
    return !!product && sizesFor(product.kind).includes(size) && add(id, size);
  };
  const moveSaved = (selections: ReadonlyMap<string,string>) => {
    let nextBag = bag;
    const moved = new Set<string>();
    for (const item of saved) {
      const product = looks[item.lookIndex]?.products[item.productIndex];
      const size = selections.get(item.id);
      if (!product || !size || !sizesFor(product.kind).includes(size)) continue;
      const updated = addPiece(nextBag, item.id, size);
      if (updated === nextBag) continue;
      nextBag = updated;
      moved.add(item.id);
    }
    const failed = saved.length - moved.size;
    if (moved.size) {
      setBag(nextBag);
      setSaved(items => items.filter(item => !moved.has(item.id)));
      if (!failed) {
        setSavedOpen(false);
        setBagOpen(true);
      }
    }
    return {moved:moved.size, failed};
  };

  const look = looks[active];
  const openCheckout = () => {
    if (!bag.length) return;
    checkoutOrigin.current = window.location.hash || '#collection';
    setBagOpen(false);
    setSavedOpen(false);
    setOverviewOpen(false);
    setUtility(null);
    clearStageModes();
    window.history.pushState(null, '', '#checkout');
    setRoute(routeFromHash());
  };
  const returnToBag = () => {
    window.history.replaceState(null, '', checkoutOrigin.current);
    setRoute(routeFromHash());
    setBagOpen(true);
  };
  const openAccount = (panel = 'profile', order?: string) => {
    const hash = `#account/${panel}${order?'/'+order:''}`;
    if (window.location.hash===hash) return;
    setUtility(null);
    clearStageModes();
    window.history.pushState(null,'',hash);
    setRoute(routeFromHash());
  };
  if (page === 'checkout') return <Suspense fallback={<main className="p-6" role="status">Opening checkout…</main>}>
    <Checkout bag={bag} onBackToBag={returnToBag} onBrowse={()=>navigate('collection')} onComplete={()=>setBag([])} onTrack={id=>openAccount('order',id)}/>
  </Suspense>;

  return (<>
    <div className={page === 'collection' ? 'flex h-svh flex-col overflow-hidden' : 'flex min-h-svh flex-col'}>
      <SiteHeader page={page} onNavigate={navigate} fitAtelierOpen={fitAtelierOpen} bag={bagCount} bagOpen={bagOpen} onOpenBag={openBag} overviewOpen={overviewOpen} onOverview={openOverview} savedCount={saved.length} savedOpen={savedOpen} onSaved={openSaved} onSearch={()=>{closeFit(false);setUtility('search');}} onProfile={()=>openAccount()} accountActive={accountActive} />

      {page === 'account' ? (
        <Suspense fallback={<main className="p-6" role="status">Opening account…</main>}>
          <Account active={accountActive} route={route.id} orderId={route.productId} onNavigate={openAccount} onSession={setAccountActive}/>
        </Suspense>
      ) : page === 'brands' ? (
        <main aria-label="Digital showroom" className="flex-1 bg-paper">
          <Suspense fallback={null}>
            <BrandShowroomPage key={`${activeBrand.id}:${searchSelection}`} initialProductId={route.productId} brand={activeBrand} brands={BRANDS} onBrandChange={id => navigate('brands',id)} onAdd={addShowroom} />
          </Suspense>
        </main>
      ) : page === 'journal' ? (
        <StorefrontJournal onLook={openLook} note={route.id} />
      ) : <>
      {/* Rail on the left, runway on the right (stacked, rail last, on small screens). */}
      <main data-storefront-busy={opening || undefined}
        data-real-life={reviewMode || undefined} data-silk-wipe={wipeOpen || undefined} className="stage-bg relative flex min-h-0 flex-1 flex-col-reverse md:flex-row">
        {media.started && <>
        <Rail busy={opening} packshots={media.packshots} onReady={onRailReady} onError={onRailError} onFit={openFit} onAdd={add} wipeOpen={wipeOpen} wipeColour={wipeColour} onWipe={toggleWipe} reviewMode={reviewMode} collapsed={reviewMode && reviewRailCollapsed}
          onRailToggle={() => setReviewRailCollapsed(value => !value)} saved={new Set(saved.map(item => item.id))} onSave={toggleSaved} />

        <section
          ref={stageRef}
          data-runway
          inert={opening || undefined}
          tabIndex={wipeOpen || opening ? -1 : 0}
          data-fit-stage={fitAtelierOpen || undefined}
          data-review-stage={reviewMode || undefined}
          data-wipe-stage={wipeOpen || undefined}
          aria-roledescription="carousel"
          aria-label={`${brand.season} runway`}
          className="runway relative z-[2] min-h-0 flex-1 touch-pan-y select-none"
        >
          {!fitAtelierOpen && !wipeOpen && <ReviewModeToggle realLife={reviewMode} count={reviewCount(reviewMode ? reviewLook : active)} onChange={switchReviewMode} />}
          <div aria-hidden={fitAtelierOpen || reviewMode || undefined} className="runway-heading pointer-events-none absolute top-[clamp(1.6rem,6svh,3.8rem)] right-[clamp(1.1rem,3vw,2.8rem)] flex max-w-[24rem] flex-col items-end text-right">
            <p className="font-sans text-eyebrow text-subtext uppercase" data-in style={d(0.3)}>
              Salt Line
            </p>
            <h1 className="mt-[0.55rem] font-serif text-season uppercase" data-in style={d(0.38)}>
              {brand.season}
            </h1>
            <p className="mt-[0.7rem] max-w-[19rem] text-blurb text-subtext" data-in style={d(0.52)}>
              {brand.blurb}
            </p>
          </div>

          <div data-runway-model-area aria-hidden="true" />

          <div inert={fitAtelierOpen || reviewMode || wipeOpen || undefined} className="runway-controls absolute right-[clamp(1.1rem,3vw,2.8rem)] bottom-[clamp(1.4rem,5svh,3.4rem)] flex flex-col items-end text-right">
            <div data-in style={d(0.8)}>
              <LookTitle />
              {active === SILK_LOOK && <button type="button" className="silk-mobile-entry font-wide" onClick={e => toggleWipe(e.currentTarget)}>◧ Silk Wipe compare</button>}
            </div>
            <p className="mt-[0.35rem] font-serif text-look uppercase" data-in style={d(0.9)}>
              <span className="sr-only">
                Look {pad2(active + 1)} of {looks.length}: {look.title}
              </span>
              <span aria-hidden className="inline-flex items-baseline gap-[0.5em]">
                Look <LookCounter />
              </span>
            </p>
            <div className="mt-[1.2rem] flex items-center gap-[1.6rem]" data-in style={d(1.02)}>
              <button
                type="button"
                aria-haspopup="dialog" aria-controls="shop-look-drawer"
                onClick={() => setShopLook(active)}
                className="shop font-wide text-shop uppercase"
              >
                Shop the look
              </button>
              <Ticks />
            </div>
          </div>

          <div className="sr-only" inert={fitAtelierOpen || reviewMode || wipeOpen || undefined}>
            <p aria-live="polite">
              Look {active + 1} of {looks.length}, {look.title}
            </p>
          </div>
          {wipeOpen && <SilkWipeOverlay open={wipeOpen} colour={wipeColour} onColour={setWipeColour}
            onClose={() => closeWipe(true)} onAdd={addWipeSelection} />}
          <RealLifeReviews lookIndex={reviewLook} open={reviewMode} expandedId={expandedReview}
            onExpand={setExpandedReview} allOpen={allReviews} onAll={setAllReviews} onAdd={addReviewedSize} />
          {reviewMode && <>
          <p className="review-bottom-hint font-wide"><span aria-hidden="true">☟</span> Tap any miniature to expand <span aria-hidden="true">•</span> {reviewCount(reviewLook)} sample notes</p>
          <div className="review-look-anchor">
            <div className="review-anchor-title">
              <p className="font-serif italic">{looks[reviewLook].title}</p>
              <p className="font-serif review-look-num">Look {pad2(reviewLook + 1)}</p>
            </div>
            <div className="review-anchor-actions font-wide">
              <button type="button" aria-haspopup="dialog" aria-controls="shop-look-drawer"
                onClick={() => setShopLook(reviewLook)}>Shop the look</button>
              <span aria-hidden="true">•</span>
              <button type="button" aria-expanded={allReviews} onClick={() => {
                setExpandedReview(null);
                setAllReviews(value => !value);
              }}>View all <span className="review-footer-desktop-count">{reviewCount(reviewLook)} </span>reviews <span aria-hidden="true">→</span></button>
            </div>
          </div>
          </>}
          {fitPiece && <FitAtelierOverlay
            key={fitPiece.id} open={fitAtelierOpen} lookIndex={fitPiece.lookIndex}
            productName={looks[fitPiece.lookIndex].products[fitPiece.productIndex].name}
            size={fitSize} unit={fitUnit} notice={fitNotice}
            onSize={size => {setFitSize(size); setFitNotice('');}}
            onUnit={setFitUnit} onConfirm={confirmFit} onClose={() => closeFit()}
          />}
        </section>

        <Runway key={rendererEpoch} stageRef={stageRef} figures={media.figures} onReady={onReady} onError={onRunwayError} />
        </>}
        <StorefrontLoader open={opening || !media.ready || !!media.problem}
          compact={!opening} loaded={media.progress}
          label={opening ? (media.progress===4 ? 'Preparing the runway' : 'Loading the collection') : `Loading look ${pad2(media.requested+1)}`}
          problem={renderProblem || media.problem} onRetry={retryLoading} onBrands={()=>navigate('brands')} />
      </main>

      <div aria-hidden className="grain" />
      <Cursor />
      </>}
      <LookbookGrid open={overviewOpen} active={active} onClose={closeOverview} onSelect={openLook} />
      <SavedDrawer open={savedOpen} items={saved} onDismiss={closeSaved} onBackToRunway={()=>{closeSaved();navigate('collection');}} onRemove={removeSaved} onAdd={addSaved} onMoveAll={moveSaved} onShopLook={shopSavedLook} />
      {page === 'collection' && media.started && (shopLook === null || media.isReady(shopLook)) && !opening && <ShopLookDrawer lookIndex={shopLook} packshots={media.packshots} bagCount={bagCount}
        onClose={() => setShopLook(null)} onAdd={add} onBag={openBag} />}
      {utility==='search' && <SearchArchive onClose={()=>setUtility(null)} onAdd={add} onJournal={note=>navigate('journal',note)} onBrand={(id,productId)=>{
        setUtility(null);
        if (productId) setSearchSelection(selection=>selection+1);
        navigate('brands',id,productId);
      }} onLook={index=>{setUtility(null);openLook(index);}} />}
      <BagDrawer open={bagOpen} items={bag} onDismiss={closeBag} onSize={chooseSize} onQuantity={adjustQuantity} onRemove={removePiece} onCheckout={openCheckout} />
    </div>
  </>);
}
