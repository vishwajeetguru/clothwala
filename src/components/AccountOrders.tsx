import {useRef, useState} from 'react';
import {canCancel,canReturn,changeOrder,filterOrders,methodName,orderDate,timelineIndex,type AccountOrder,type OrderFilter} from '../lib/account';
import {deliveryEstimate,inr,type CheckoutLine} from '../lib/checkout';

export function OrderPhoto({line}:{line:CheckoutLine}) {
  const [broken,setBroken]=useState<string>();
  return <span className="ac-order-photo">{line.image && broken!==line.image
    ? <img src={line.image} alt="" loading="lazy" onError={()=>setBroken(line.image)}/>
    : <span>Image unavailable</span>}</span>;
}

export function OrderList({orders,onOrder}:{orders:AccountOrder[];onOrder:(id:string)=>void}) {
  const [filter,setFilter]=useState<OrderFilter>('all');
  const list=filterOrders(orders,filter);
  return <>
    <h1 data-account-heading tabIndex={-1}>My orders</h1>
    <p className="ac-muted">Track purchases and view your order history on this browser.</p>
    {orders[0]?.sample && <p className="ac-demo-note">Sample orders. When you finish demo checkout, your own orders appear here instead.</p>}
    <div role="group" aria-label="Filter orders" className="ac-inline-tabs ac-order-filters">
      {(['all','active','delivered','returned'] as const).map(key=><button key={key} type="button" aria-pressed={filter===key}
        onClick={()=>setFilter(key)}>{key}{key==='all'?' ('+orders.length+')':''}</button>)}
    </div>
    <p role="status" className="sr-only">{list.length} {list.length===1?'order':'orders'}</p>
    {list.length?<ul className="ac-order-list">{list.map(order=><li key={order.id}>
      <div className="ac-order-meta"><strong>#{order.id}</strong><time dateTime={new Date(order.time).toISOString()}>{orderDate(order.time)}</time>
        <span className="ac-order-tag">{order.state}</span><span>{count(order)} {count(order)===1?'item':'items'}</span><strong>{inr(order.totals.total)}</strong></div>
      <div className="ac-order-row"><div className="ac-order-thumbnails">{order.lines.slice(0,5).map(line=><OrderPhoto key={line.key} line={line}/>)}
        {order.lines.length>5&&<span className="ac-muted">+{order.lines.length-5}</span>}</div>
        <button className="ac-text-button" type="button" onClick={()=>onOrder(order.id)}
          aria-label={(order.state==='shipped'?'Track':'View details for')+' order '+order.id}>
          {order.state==='shipped'?'Track':'View details'} <span aria-hidden="true">→</span></button></div>
    </li>)}</ul>:<p className="ac-empty">No {filter==='all'?'':filter+' '}orders yet.</p>}
  </>;
}
const count=(order:AccountOrder)=>order.lines.reduce((n,line)=>n+line.quantity,0);
const milestones=['Confirmed','Packed','Shipped','Delivered'];
function Timeline({order}:{order:AccountOrder}) {
  const index=timelineIndex(order.state);
  const labels=[
    orderDate(order.time), 'Prepared for dispatch', 'In transit · Mumbai Hub', 'Delivery completed',
  ];
  return <>
    <ol className="ac-timeline" aria-label="Demo delivery progress">{milestones.map((label,i)=><li key={label} data-state={i<index?'done':i===index?'active':'upcoming'}
      aria-current={i===index?'step':undefined}>
      <span className="ac-timeline-dot" aria-hidden="true">{i<index?'✓':''}</span>
      <div><p>0{i+1} {label}</p><small>{i<=index ? labels[i] : 'Pending'}</small></div>
    </li>)}</ol>
    <p className="ac-muted ac-shipping-note">Demo timeline. No carrier is connected.</p>
  </>;
}
export function OrderDetail({order,onBack,onChange}:{order:AccountOrder|undefined;onBack:()=>void;onChange:()=>void}) {
  const ref=useRef<HTMLDialogElement>(null);
  const trigger=useRef<HTMLElement|null>(null);
  const [pending,setPending]=useState<'cancelled'|'return requested'>('cancelled');
  const [feedback,setFeedback]=useState('');
  function ask(action:typeof pending,button:HTMLElement) {
    trigger.current=button;
    setPending(action);
    setFeedback('');
    ref.current?.showModal();
  }
  const close=()=>ref.current?.close();
  if(!order) return <div className="ac-detail"><button className="ac-text-button" type="button" onClick={onBack}>← Back to my orders</button>
    <h1 data-account-heading tabIndex={-1}>Order not found.</h1><p className="ac-muted">This order isn’t available on this browser.</p></div>;
  const t=order.totals;
  const cancel=canCancel(order.state);
  const exchange=canReturn(order.state);
  const address=order.shippingAddress;
  return <article className="ac-detail ac-print">
    <header className="ac-detail-head">
      <button className="ac-text-button ac-no-print" type="button" onClick={onBack}>← Back to my orders</button>
      <div><section><p className="ac-label">{order.sample?'Sample order':'Demo order'} · {order.state}</p>
        <h1 data-account-heading tabIndex={-1}>Order #{order.id}</h1>
        <p className="ac-muted">Placed on {orderDate(order.time)}{order.state!=='cancelled' && ' · Estimated delivery '+deliveryEstimate(order.time,order.delivery)}</p>
      </section><button className="ac-secondary ac-no-print" type="button" onClick={()=>window.print()}>Print / save invoice</button></div>
      <p className="ac-print-only">Odaline demo receipt. Not a tax invoice. No payment was captured.</p>
    </header>
    {order.state==='cancelled'?<p className="ac-demo-note">Demo order cancelled. No payment or shipment was made.</p>:<Timeline order={order}/>}
    <div className="ac-detail-body">
      <section>
        <h2 className="ac-label">Purchased {count(order)===1?'item':'items'}</h2>
        <ul className="ac-purchased">{order.lines.map(line=><li key={line.key}><OrderPhoto line={line}/><div>
          <h3>{line.name}</h3><p className="ac-muted">{line.house ?? 'Odaline collection'}{line.colour?' · '+line.colour:''}</p>
          <p>Size {line.size} · Qty {line.quantity} · {inr(line.price*line.quantity)}</p>
        </div></li>)}</ul>
        <div className="ac-detail-address">
          <section><h2 className="ac-label">Shipping address</h2>{address?<address>{address.name}<br/>{address.street}<br/>
            {address.city}, {address.region} {address.pin}<br/>{address.phone}</address>:<p className="ac-muted">No address was stored with this demo order.</p>}</section>
          <section><h2 className="ac-label">Payment method</h2><p>{methodName[order.method] ?? 'Demo payment'}</p>
            <p className="ac-muted">{order.method==='cod'?'No cash will be collected.':'Simulated payment. No transaction was captured.'}</p>
            {order.sample&&order.state==='shipped'&&<p className="ac-muted">Example tracking ID: DEMO-{order.id.slice(-5)}</p>}
          </section>
        </div>
      </section>
      <aside className="ac-order-summary" aria-label="Order summary">
        <h2 className="ac-label">Order summary</h2>
        <dl><div><dt>Items subtotal</dt><dd>{inr(t.subtotal)}</dd></div>
          {t.discount>0 && <div><dt>Promotion</dt><dd>−{inr(t.discount)}</dd></div>}
          <div><dt>Shipping ({order.delivery==='express'?'Express':'Standard'})</dt><dd>{t.shipping?inr(t.shipping):'Complimentary'}</dd></div>
          {t.handling>0 && <div><dt>COD handling</dt><dd>{inr(t.handling)}</dd></div>}
          <div><dt>Duties &amp; taxes</dt><dd>Included</dd></div><div className="ac-order-total"><dt>Total</dt><dd>{inr(t.total)}</dd></div></dl>
        <div className="ac-order-actions ac-no-print">
          <button type="button" className="ac-secondary" disabled={!exchange} onClick={e=>ask('return requested',e.currentTarget)}>Request return / exchange</button>
          {!exchange && <p className="ac-muted">{order.state==='return requested'?'A demo return request is recorded.':order.state==='returned'?'This sample order was returned.':'Available after delivery.'}</p>}
          <button type="button" className="ac-link" disabled={!cancel} onClick={e=>ask('cancelled',e.currentTarget)}>Cancel order</button>
          {!cancel && order.state!=='cancelled' && <p className="ac-muted">Only confirmed orders can be cancelled before packing.</p>}
          <p className="ac-muted" role="status">{feedback}</p>
        </div>
      </aside>
    </div>
    <dialog className="ac-confirm-dialog ac-no-print" ref={ref} aria-labelledby="ac-confirm-title" onClose={()=>{
      if(trigger.current instanceof HTMLButtonElement && trigger.current.disabled)document.querySelector<HTMLElement>('[data-account-heading]')?.focus();
      else trigger.current?.focus();
    }} onClick={e=>{if(e.currentTarget===e.target)close();}}>
      <div><h2 id="ac-confirm-title">{pending==='cancelled'?'Cancel this demo order?':'Request a demo return or exchange?'}</h2>
        <p className="ac-muted">This only changes the order record on this browser. No message will be sent.</p>
        <div><button className="ac-secondary" type="button" autoFocus onClick={close}>Keep order</button>
          <button className="ac-primary" type="button" onClick={()=>{
            if(changeOrder(order.id,pending)){setFeedback(pending==='cancelled'?'Demo order cancelled.':'Demo return request recorded.');onChange();}
            else setFeedback('This browser could not update the order.');
            close();
          }}>{pending==='cancelled'?'Confirm cancellation':'Confirm request'}</button></div>
      </div>
    </dialog>
  </article>;
}
