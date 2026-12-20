import {useEffect, useRef, useState, type FormEvent} from 'react';
import {loadManifest, type Manifest} from '../lib/assets';
import {type BagItem} from '../lib/bag';
import {DEMO_RATE, addressErrors, addressFields, addressKey, blankAddress, checkoutLines, checkoutTotals,
  deliveryEstimate, exampleAddress, inr, persistDemoOrder, savedAddress, validUpi, type Address,
  type CheckoutLine, type Delivery, type DemoOrder, type Method, type Totals} from '../lib/checkout';
import './checkout.css';

const methods = [
  {id:'upi',label:'UPI',detail:'GPay, PhonePe, Paytm, BHIM'},
  {id:'card',label:'Credit / Debit Card',detail:'Visa · Mastercard'},
  {id:'bank',label:'Netbanking',detail:'SBI, HDFC, ICICI & more'},
  {id:'cod',label:'Cash on Delivery (COD)',detail:'₹50 handling fee'},
] as const;
const banks = ['HDFC Bank','ICICI Bank','SBI','Axis Bank','Kotak Mahindra Bank'];
const mockCard = '4111 1111 1111 1111';

function AddressFields({prefix,value,onChange,errors}:{prefix:string;value:Address;onChange:(value:Address)=>void;errors:Partial<Address>}) {
  return <div className="co-address">{addressFields.map(({key,label,mode,type,span}) => {
    const id = prefix+'-'+key;
    return <div key={key} className={'co-field co-field--'+span}>
      <label htmlFor={id}>{prefix === 'billing' && key === 'street' ? 'Billing address' : label}</label>
      <input id={id} type={type} inputMode={mode} value={value[key]} placeholder={exampleAddress[key]} maxLength={key==='pin'?6:200}
        autoComplete="off" required aria-invalid={Boolean(errors[key])} aria-describedby={errors[key]?id+'-error':undefined}
        onChange={e=>onChange({...value,[key]:e.currentTarget.value})}/>
      {errors[key] && <span id={id+'-error'} className="co-error">{errors[key]}</span>}
    </div>;
  })}</div>;
}

function Photo({line}:{line:CheckoutLine}) {
  const [failed,setFailed] = useState<string>();
  return <div className="co-photo">{line.image && failed !== line.image
    ? <img src={line.image} alt="" loading="lazy" onError={()=>setFailed(line.image)}/>
    : <span className="co-photo-fallback">Image unavailable</span>}</div>;
}

function Summary({lines,totals,promo,setPromo,address,onEdit,locked}:{lines:CheckoutLine[];totals:Totals;promo:boolean;
  setPromo:(value:boolean)=>void;address?:Address;onEdit:()=>void;locked:boolean}) {
  const [expanded,setExpanded] = useState(false);
  const [code,setCode] = useState(promo ? 'WELCOME10' : '');
  const [promoMessage,setPromoMessage] = useState('');
  const count = lines.reduce((sum,line)=>sum+line.quantity,0);
  function apply(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (locked) return;
    if (promo) {setPromo(false);setCode('');setPromoMessage('Promotion removed.');return;}
    if (code.trim().toUpperCase() === 'WELCOME10') {setPromo(true);setCode('WELCOME10');setPromoMessage('WELCOME10 applied. 10% off items.');}
    else setPromoMessage('Code not recognized. Try WELCOME10.');
  }
  return <aside className="co-summary" aria-label="Order summary">
    <button className="co-summary-toggle" type="button" aria-expanded={expanded} aria-controls="checkout-summary-body" onClick={()=>setExpanded(v=>!v)}>
      <span>Order summary ({count})</span><span>{inr(totals.total)} <span aria-hidden="true">{expanded?'−':'+'}</span></span>
    </button>
    <div id="checkout-summary-body" className="co-summary-body" data-expanded={expanded}>
      <h2 className="co-label">Order summary ({count} {count===1?'item':'items'})</h2>
      <ul className="co-summary-lines">{lines.map((line,index)=><li key={line.key}>
        <Photo line={line}/><div><p>{String(index+1).padStart(2,'0')} / {line.name}</p>
          <p className="co-muted">Size {line.size} · Qty {line.quantity}{line.colour && ' · '+line.colour}</p>
          <strong>{inr(line.price*line.quantity)}</strong></div>
      </li>)}</ul>
      {address && <div className="co-summary-address">
        <h3 className="co-label">Delivery address</h3>
        <p>{address.name}<br/>{address.street}<br/>{address.city}, {address.region} {address.pin}<br/>{address.phone}</p>
        <button type="button" className="co-link" disabled={locked} onClick={onEdit}>Edit shipping address</button>
      </div>}
      <form className="co-promo" onSubmit={apply}>
        <div className="co-inline"><input aria-label="Promo code or gift card" placeholder="Promo code or gift card"
          value={code} disabled={locked} readOnly={promo} maxLength={40} onChange={e=>{setCode(e.currentTarget.value);setPromoMessage('');}}/>
          <button type="submit" className="co-link" disabled={locked}>{promo?'Remove':'Apply'}</button></div>
        <p className="co-muted" role="status">{promoMessage || (promo?'WELCOME10 applied. 10% off items.':'')}</p>
      </form>
      <dl className="co-totals">
        <div><dt>Subtotal</dt><dd>{inr(totals.subtotal)}</dd></div>
        {totals.discount>0 && <div><dt>Promotion</dt><dd>−{inr(totals.discount)}</dd></div>}
        <div><dt>Shipping</dt><dd>{totals.shipping ? inr(totals.shipping) : 'Complimentary'}</dd></div>
        {totals.handling>0 && <div><dt>COD handling</dt><dd>{inr(totals.handling)}</dd></div>}
        <div><dt>Duties &amp; taxes</dt><dd>Included in demo total</dd></div>
        <div className="co-total"><dt>Total</dt><dd>{inr(totals.total)}</dd></div>
      </dl>
      <p className="co-muted co-conversion">Demo totals use a fixed ₹{DEMO_RATE}/€ conversion from the storefront catalogue.</p>
    </div>
  </aside>;
}

type Step = 'shipping'|'payment'|'confirmed'|'failed';
export default function Checkout({bag,onBackToBag,onBrowse,onComplete}:{bag:BagItem[];onBackToBag:()=>void;onBrowse:()=>void;onComplete:()=>void}) {
  const [step,setStep] = useState<Step>('shipping');
  const [address,setAddress] = useState(savedAddress);
  const [billing,setBilling] = useState<Address>({...blankAddress});
  const [save,setSave] = useState(false);
  const [sameBilling,setSameBilling] = useState(true);
  const [shippingTried,setShippingTried] = useState(false);
  const [billingTried,setBillingTried] = useState(false);
  const [delivery,setDelivery] = useState<Delivery>('standard');
  const [method,setMethod] = useState<Method>('upi');
  const [upi,setUpi] = useState('');
  const [verified,setVerified] = useState(false);
  const [bank,setBank] = useState('');
  const [cardReady,setCardReady] = useState(false);
  const [promo,setPromo] = useState(false);
  const [notice,setNotice] = useState('');
  const [addressNotice,setAddressNotice] = useState('');
  const [processing,setProcessing] = useState(false);
  const [order,setOrder] = useState<DemoOrder|null>(null);
  const [stored,setStored] = useState(true);
  const [tracking,setTracking] = useState(false);
  const [help,setHelp] = useState(false);
  const [shots,setShots] = useState<Manifest['products']>({});
  const heading = useRef<HTMLHeadingElement>(null);
  const timer = useRef<number|null>(null);
  const reference = useRef('');
  useEffect(()=>{
    let alive = true;
    void loadManifest().then(manifest=>{if(alive)setShots(manifest.products);}).catch(()=>{});
    return ()=>{alive=false;if(timer.current!==null)window.clearTimeout(timer.current);};
  },[]);
  useEffect(()=>{
    heading.current?.focus({preventScroll:true});
    window.scrollTo({top:0,behavior:'instant'});
  },[step]);

  const lines = checkoutLines(bag,shots);
  const totals = checkoutTotals(lines,delivery,promo,step==='shipping'?null:method);
  const current = step==='shipping'?1:step==='payment'?2:3;
  const shippingErrors = shippingTried ? addressErrors(address) : {};
  const billingErrors = billingTried ? addressErrors(billing) : {};
  const focusInvalid = (prefix:string,errors:Partial<Address>) => {
    const key = addressFields.find(field=>errors[field.key])?.key;
    if(key) document.getElementById(prefix+'-'+key)?.focus();
  };

  function goShipping() {if(!processing) {setNotice('');setStep('shipping');}}
  function submitShipping(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setShippingTried(true);
    const errors = addressErrors(address);
    if(Object.keys(errors).length){focusInvalid('shipping',errors);return;}
    if(save) {
      try{localStorage.setItem(addressKey,JSON.stringify(address));setAddressNotice('Example address saved in this browser.');}
      catch{setAddressNotice('This browser blocked saving the example address.');}
    }
    setStep('payment');
  }

  function verifyUpi() {
    if(!validUpi(upi)){setVerified(false);setNotice('Enter an example UPI ID such as demo@upi.');return;}
    setVerified(true);
    setNotice('UPI format checked for this demo. No payment request will be sent.');
  }

  function attemptPayment(event?:FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    if(timer.current!==null || !lines.length)return;
    if(!sameBilling) {
      setBillingTried(true);
      const errors = addressErrors(billing);
      if(Object.keys(errors).length){focusInvalid('billing',errors);return;}
    }
    if(method==='upi' && (!verified || !validUpi(upi))) {setNotice('Check your example UPI ID before continuing.');document.getElementById('checkout-upi')?.focus();return;}
    if(method==='card' && !cardReady){setNotice('Load the test card before continuing.');document.getElementById('checkout-test-card')?.focus();return;}
    if(method==='bank' && !bank){setNotice('Choose a bank before continuing.');document.querySelector<HTMLElement>('[name="checkout-bank"]')?.focus();return;}
    if(!reference.current)reference.current='ODL-'+crypto.randomUUID().slice(0,8).toUpperCase();
    setProcessing(true);
    setNotice('');
    timer.current=window.setTimeout(()=>{
      timer.current=null;
      setProcessing(false);
      if(method==='upi' && upi.trim().toLowerCase()==='fail@upi'){setHelp(false);setStep('failed');return;}
      const completed:DemoOrder={id:reference.current,time:Date.now(),method,delivery,lines,totals};
      setOrder(completed);
      setStored(persistDemoOrder(completed));
      setStep('confirmed');
      onComplete();
    },1200);
  }

  return <div className="co-shell">
    <header className="co-masthead">
      <div>{step==='shipping' && <button className="co-back" type="button" onClick={onBackToBag}><span aria-hidden="true">←</span> Return to bag</button>}
        {step==='payment' && <button className="co-back" type="button" disabled={processing} onClick={goShipping}><span aria-hidden="true">←</span> Back to shipping</button>}</div>
      <span className="co-wordmark">ODALINE</span>
      <ol className="co-stepper" aria-label="Checkout progress">{['Shipping','Payment','Confirm'].map((label,i)=>
        <li key={label} aria-current={i+1===current?'step':undefined}>0{i+1} {label}</li>)}</ol>
      <span className="co-step-small">Step 0{current} / 03</span>
    </header>

    {step==='confirmed' && order ? <main className="co-result" aria-labelledby="checkout-title">
      <p className="co-label">Demo order confirmed</p>
      <h1 id="checkout-title" ref={heading} tabIndex={-1}>Thank you for your order.</h1>
      <p className="co-muted">This was a test order. No payment was taken and no receipt or tracking email was sent.</p>
      {!stored && <p role="status" className="co-error">This browser did not allow saving the demo order.</p>}
      <dl className="co-order-meta">
        <div><dt>Order number</dt><dd>#{order.id}</dd></div>
        <div><dt>Estimated delivery</dt><dd>{deliveryEstimate(order.time,order.delivery)}</dd></div>
        <div><dt>{order.method==='cod'?'Demo amount due':'Demo order total'}</dt><dd>{inr(order.totals.total)}</dd></div>
      </dl>
      <h2 className="co-label">Your selections ({order.lines.reduce((n,line)=>n+line.quantity,0)} items)</h2>
      <ul className="co-confirm-items">{order.lines.map(line=><li key={line.key}><Photo line={line}/><div><strong>{line.name}</strong>
        <p className="co-muted">Size {line.size} · Qty {line.quantity}{line.colour && ' · '+line.colour}</p><p>{inr(line.price*line.quantity)}</p></div></li>)}</ul>
      <div className="co-result-actions"><button type="button" className="co-primary" aria-expanded={tracking} aria-controls="co-tracking" onClick={()=>setTracking(v=>!v)}>Track order</button>
        <button type="button" className="co-secondary" onClick={onBrowse}>Continue browsing</button></div>
      <div id="co-tracking" className="co-tracking" hidden={!tracking}>#{order.id} · Demo order received. No carrier or shipment is connected.</div>
    </main> : step==='failed' ? <main className="co-result co-result--failed" aria-labelledby="checkout-title">
      <div className="co-failed-panel">
        <span className="co-alert-icon" aria-hidden="true">!</span><p className="co-label">Payment incomplete</p>
        <h1 id="checkout-title" ref={heading} tabIndex={-1}>We could not complete your payment.</h1>
        <p>No amount was deducted. Your bag and address are still here, so you can retry or choose another method.</p>
        <p className="co-fail-reference">Order #{reference.current} · Total {inr(totals.total)}</p>
        <div className="co-result-actions"><button className="co-primary" disabled={processing} type="button" onClick={()=>attemptPayment()}>{processing?'Retrying…':'Retry payment'}</button>
          <button className="co-secondary" disabled={processing} type="button" onClick={()=>{setVerified(false);setUpi('');setNotice('');setStep('payment');}}>Choose another method</button></div>
        <button type="button" className="co-link" aria-expanded={help} aria-controls="co-help" onClick={()=>setHelp(v=>!v)}>Need help? Checkout help</button>
        <p id="co-help" className="co-muted" hidden={!help}>The example fail@upi always simulates a decline. Use demo@upi or another test method to finish checkout.</p>
      </div>
    </main> : !lines.length ? <main className="co-result" aria-labelledby="checkout-title">
      <p className="co-label">Checkout</p><h1 id="checkout-title" ref={heading} tabIndex={-1}>Your bag is empty.</h1>
      <p className="co-muted">Add a piece to start checkout.</p><button className="co-primary" type="button" onClick={onBrowse}>Continue browsing</button>
    </main> : <main className="co-layout" aria-labelledby="checkout-title">
      <Summary lines={lines} totals={totals} promo={promo} setPromo={setPromo} address={step==='payment'?address:undefined} onEdit={goShipping} locked={processing}/>
      <section className="co-details">
        <h1 id="checkout-title" ref={heading} tabIndex={-1}>{step==='shipping'?'Shipping details':'Payment method'}</h1>
        <p className="co-muted">{step==='shipping'?'Deliver to your home, workplace, or studio.':'Select a test payment option.'}</p>
        <p className="co-test-note">Demo checkout · Use example details only. No money moves and nothing ships.</p>
        {step==='shipping' ? <form key="shipping" className="co-form" noValidate onSubmit={submitShipping}>
          <button type="button" className="co-link co-example" onClick={()=>setAddress({...exampleAddress})}>Use example address</button>
          <AddressFields prefix="shipping" value={address} onChange={setAddress} errors={shippingErrors}/>
          <label className="co-check"><input type="checkbox" checked={save} onChange={e=>setSave(e.currentTarget.checked)}/>Save this example address to my profile (this browser only)</label>
          {addressNotice && <p role="status" className="co-muted">{addressNotice}</p>}
          <fieldset className="co-delivery"><legend className="co-label">Shipping method</legend>
            {(['standard','express'] as const).map(id=><label className="co-choice" data-selected={delivery===id} key={id}>
              <input type="radio" name="shipping-method" checked={delivery===id} onChange={()=>setDelivery(id)}/>
              <span>{id==='standard'?'Standard delivery (4–6 days)':'Express air (1–2 days)'}</span><span>{id==='standard'?'Free':inr(350)}</span>
            </label>)}</fieldset>
          <button type="submit" className="co-primary co-wide">Continue to payment <span aria-hidden="true">→</span></button>
        </form> : <form key="payment" className="co-form" noValidate onSubmit={attemptPayment}>
          <fieldset className="co-payment-options" disabled={processing}><legend className="co-label">Payment options</legend>
            {methods.map(({id,label,detail})=><div key={id} className="co-method" data-selected={method===id}>
              <label className="co-choice"><input type="radio" name="checkout-method" checked={method===id} onChange={()=>{setMethod(id);setNotice('');}}/>
                <span>{label}</span><span>{detail}</span></label>
              {method===id && <div className="co-method-body">
                {id==='upi' && <><label className="co-label" htmlFor="checkout-upi">Example UPI ID</label>
                  <div className="co-inline"><input id="checkout-upi" autoComplete="off" autoCapitalize="none" spellCheck={false} value={upi} placeholder="demo@upi" maxLength={150}
                    onChange={e=>{setUpi(e.currentTarget.value);setVerified(false);setNotice('');}}/>
                    <button type="button" className="co-link" onClick={verifyUpi}>{verified?'Checked ✓':'Verify'}</button></div>
                  <p className="co-muted">Use <strong>demo@upi</strong> for success or <strong>fail@upi</strong> to test a decline.</p>
                  {notice && <p role="status" className="co-muted">{notice}</p>}
                </>}
                {id==='card' && <><button type="button" id="checkout-test-card" className="co-link" onClick={()=>{setCardReady(true);setNotice('');}}>{cardReady?'Test card loaded ✓':'Load test card'}</button>
                  <div className="co-address co-card-fields">
                    {[['Card number',mockCard],['Name on card','Odaline Test'],['Expiry (MM/YY)','12/30'],['CVV','123']].map(([label,value])=>
                      <label className="co-field co-field--half" key={label}>{label}<input readOnly value={cardReady?value:''} placeholder="Test details only" autoComplete="off"/></label>)}
                  </div></>}
                {id==='bank' && <div className="co-banks" role="group" aria-label="Choose a test bank">{banks.map(name=><label key={name}>
                  <input type="radio" name="checkout-bank" checked={bank===name} onChange={()=>{setBank(name);setNotice('');}}/>{name}</label>)}</div>}
                {id==='cod' && <p className="co-muted">A {inr(50)} handling fee is included in this demo total. No delivery will be booked.</p>}
                {id!=='upi' && notice && <p role="status" className="co-error">{notice}</p>}
              </div>}
            </div>)}
          </fieldset>
          <label className="co-check"><input type="checkbox" disabled={processing} checked={sameBilling} onChange={e=>setSameBilling(e.currentTarget.checked)}/>Billing address is the same as shipping address</label>
          {!sameBilling && <fieldset className="co-billing" disabled={processing}><legend className="co-label">Billing address</legend>
            <button type="button" className="co-link" onClick={()=>setBilling({...exampleAddress})}>Use example billing address</button>
            <AddressFields prefix="billing" value={billing} onChange={setBilling} errors={billingErrors}/></fieldset>}
          <p className="co-muted co-privacy">Test mode. Payment details are not sent or stored.</p>
          <button type="submit" className="co-primary co-wide" disabled={processing}>
            {processing?<><span aria-hidden="true" className="co-spinner"/> Processing demo payment…</>:method==='cod'?'Place demo order · '+inr(totals.total):'Place demo order & pay '+inr(totals.total)}
          </button>
        </form>}
      </section>
    </main>}
    <footer className="co-footer">© 2026 Odaline <span>·</span> Checkout preview</footer>
  </div>;
}
