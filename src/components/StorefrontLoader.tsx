import type {CSSProperties} from 'react';
import './storefront-loader.css';

interface Props {
  open:boolean;
  compact:boolean;
  loaded:number;
  label:string;
  problem:string;
  onRetry:()=>void;
  onBrands:()=>void;
}

export default function StorefrontLoader({open,compact,loaded,label,problem,onRetry,onBrands}:Props) {
  const percent=Math.round(loaded/4*100);
  return <div className="storefront-loader" data-open={open} data-compact={compact || undefined} data-problem={!!problem || undefined}
    aria-hidden={!open || undefined} inert={!open || undefined}>
    <div className="storefront-loader-panel">
      {!compact && <>
        <span className="storefront-loader-mark" aria-hidden="true">ODALINE</span>
        <p className="storefront-loader-season">Salt Line <span aria-hidden="true">·</span> Autumn Winter 2026</p>
      </>}
      <p className="storefront-loader-caption" role={problem ? 'alert' : 'status'}>{problem || label}</p>
      {problem ? <div className="storefront-loader-actions">
        <button type="button" className="storefront-loader-retry" onClick={onRetry}>Retry</button>
        <a className="storefront-loader-retry" href="#brands" onClick={event=>{
          if(event.ctrlKey||event.metaKey||event.altKey||event.shiftKey)return;
          event.preventDefault();
          onBrands();
        }}>Browse Brands</a>
      </div> : <>
        <div className="storefront-loader-rule" role="progressbar" aria-label={label} aria-valuenow={percent}>
          <span style={{'--loader-progress':percent/100} as CSSProperties}/>
        </div>
        {!compact && <p className="storefront-loader-count" aria-hidden="true">{loaded} / 4 images</p>}
      </>}
    </div>
  </div>;
}
