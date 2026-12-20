import {useCallback,useEffect,useLayoutEffect,useRef,useState} from 'react';
import {looks} from '../content';
import {createCollectionCache} from '../lib/assets';
import {activeIndex,gateLookNavigation,releaseLoadedLook,wrap} from '../lib/motion';

/** Keep one asset cache alive across in-app navigation and prioritise user intent. */
export function useCollectionMedia(enabled:boolean,active:number) {
  const [cache]=useState(createCollectionCache);
  const [packshots,setPackshots]=useState<Record<string,string>>({});
  const [started,setStarted]=useState(false);
  const [requested,setRequested]=useState(activeIndex);
  const [progress,setProgress]=useState(0);
  const [problem,setProblem]=useState('');
  const target=useRef(activeIndex());
  const requestId=useRef(0);
  const backgroundFailures=useRef(new Set<number>());
  const invalidate=useCallback(()=>{requestId.current++;},[]);

  const request=useCallback((index:number, retry=false)=>{
    const token=++requestId.current;
    target.current=index;
    setRequested(index);
    setProblem('');
    if (cache.has(index)) {
      setProgress(4);
      setPackshots({...cache.packshots});
      setStarted(true);
      return;
    }
    setProgress(0);
    void cache.load(index,loaded=>{if(token===requestId.current)setProgress(loaded);},retry?Date.now():0).then(()=>{
      if(token!==requestId.current)return;
      releaseLoadedLook();
      setPackshots({...cache.packshots});
      setStarted(true);
    },()=>{
      if(token===requestId.current)setProblem(`Look ${String(index+1).padStart(2,'0')} could not load. Check your connection and try again.`);
    });
  },[cache]);

  useLayoutEffect(()=>gateLookNavigation({ready:cache.has,intent:index=>request(index)}),[cache,request]);

  useEffect(()=>{
    if(!enabled) return;
    request(target.current);
    return invalidate;
  },[enabled,request,invalidate]);

  useEffect(()=>{
    if(!enabled||!started)return;
    let cancelled=false;
    const sequence=[1,-1,2,-2,3,-3,4].map(delta=>wrap(active+delta,looks.length));
    void (async()=>{
      for(const index of sequence) {
        if(cancelled)return;
        if(cache.has(index)||backgroundFailures.current.has(index))continue;
        // The same in-flight job is promoted when the user requests it.
        try {
          await cache.load(index);
          // A drag may pass through this ready look before another explicit request.
          if(!cancelled)setPackshots({...cache.packshots});
        } catch {backgroundFailures.current.add(index);}
      }
    })();
    return ()=>{cancelled=true;};
  },[active,cache,enabled,started]);

  const abandon=useCallback(()=>{
    target.current=activeIndex();
    invalidate();
    setRequested(target.current);
    setProblem('');
    setProgress(cache.has(target.current)?4:0);
  },[cache,invalidate]);
  const retry=()=>request(target.current,true);
  return {figures:cache.figures,packshots,started,requested,progress,problem,retry,abandon,ready:cache.has(requested),isReady:cache.has};
}
