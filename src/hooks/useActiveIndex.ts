import {useEffect, useState} from 'react';
import {activeIndex, onFrame} from '../lib/motion';

/** Re-renders only when the front look changes, never per frame. */
export function useActiveIndex() {
  const [i, setI] = useState(activeIndex);
  useEffect(() => {
    let last = activeIndex();
    setI(last);
    return onFrame(() => {
      const a = activeIndex();
      if (a !== last) {
        last = a;
        setI(a);
      }
    });
  }, []);
  return i;
}
