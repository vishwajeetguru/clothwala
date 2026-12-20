import type {CSSProperties} from 'react';
import './storefront-loader.css';

interface Props {
  open: boolean;
  section: 'collection' | 'brands';
  loaded: number;
  total: number;
  problem: string;
  onRetry: () => void;
}

export default function StorefrontLoader({open,section,loaded,total,problem,onRetry}:Props) {
  const determinate = total > 0;
  const percent = determinate ? Math.round(loaded / total * 100) : 0;
  const caption = section === 'brands' ? 'Opening the showroom'
    : loaded === total ? 'Preparing the runway' : 'Loading the collection';
  return <div className="storefront-loader" data-open={open} aria-hidden={!open || undefined} inert={!open || undefined}>
    <div className="storefront-loader-panel">
      <span className="storefront-loader-mark" aria-hidden="true">ODALINE</span>
      <p className="storefront-loader-season">Salt Line <span aria-hidden="true">·</span> Autumn Winter 2026</p>
      <p className="storefront-loader-caption" role={problem ? 'alert' : 'status'}>{problem || caption}</p>
      {problem ? <button type="button" className="storefront-loader-retry" onClick={onRetry}>Try again</button> :
        <>
          <div className="storefront-loader-rule" role="progressbar" aria-label={caption}
            aria-valuenow={determinate ? percent : undefined} data-indeterminate={!determinate || undefined}>
            <span style={{'--loader-progress':percent / 100} as CSSProperties}/>
          </div>
          {determinate && <p className="storefront-loader-count" aria-hidden="true">{loaded} / {total} images · {percent}%</p>}
        </>}
    </div>
  </div>;
}
