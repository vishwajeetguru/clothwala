import {useEffect, useRef, useState, type ChangeEvent, type FormEvent} from 'react';
import {demoCode,demoEmail,demoPassword,fetchOrders,isExampleEmail,isPhone,portraitKey,readLocal,readProfile,
  saveProfile,setLocal,setSession,sizing,type Profile} from '../lib/account';
import {addressErrors,addressFields,addressKey,exampleAddress,savedAddress,type Address} from '../lib/checkout';
import {OrderDetail,OrderList} from './AccountOrders';
import './account.css';

const tabs=[['profile','Profile'],['orders','My orders'],['addresses','Saved addresses'],['studio','Try-on studio']] as const;
type Tab=typeof tabs[number][0];
type Route=Tab|'order';

function Auth({onOpen}:{onOpen:()=>void}) {
  const [create,setCreate]=useState(false);
  const [otp,setOtp]=useState(false);
  const [sent,setSent]=useState(false);
  const [mode,setMode]=useState<'signin'|'forgot'>('signin');
  const [name,setName]=useState('');
  const [login,setLogin]=useState('');
  const [password,setPassword]=useState('');
  const [code,setCode]=useState('');
  const [message,setMessage]=useState('');
  const codeField=useRef<HTMLInputElement>(null);
  const emailField=useRef<HTMLInputElement>(null);
  useEffect(()=>{if(sent)codeField.current?.focus();},[sent]);
  function switchTab(value:boolean) {
    setCreate(value);setOtp(false);setSent(false);setMode('signin');setPassword('');setCode('');setMessage('');
  }
  function changeMode(forgot=false) {
    setOtp(!otp||forgot);setMode(forgot?'forgot':'signin');setSent(false);setCode('');setPassword('');setMessage('');
    emailField.current?.focus({preventScroll:true});
  }
  function openGoogle() {
    setPassword('');setCode('');
    onOpen();
  }
  function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();setMessage('');
    const identity=login.trim();
    if(create&&!name.trim()){setMessage('Enter an example full name.');return;}
    if(otp) {
      if(!isExampleEmail(identity)){setMessage('Use an example email address, such as '+demoEmail+'.');return;}
      if(!sent){setSent(true);setMessage('Your test code is '+demoCode+'. No email was sent.');return;}
      if(code!==demoCode){setMessage('That code does not match. Use '+demoCode+' to test.');return;}
    } else {
      if(!isExampleEmail(identity)&&!isPhone(identity)){setMessage('Enter an example email or a valid Indian mobile number.');return;}
      if(password!==demoPassword){setMessage('Use the demo password shown under “Use demo details.”');return;}
    }
    if(create) {
      saveProfile({...readProfile(),name:name.trim(),email:isExampleEmail(identity)?identity:'',phone:isPhone(identity)?identity:''});
    }
    setPassword('');setCode('');
    onOpen();
  }
  return <main className="ac-auth" aria-labelledby="ac-auth-heading">
    <div role="group" aria-label="Account setup" className="ac-inline-tabs ac-auth-tabs">
      <button type="button" aria-pressed={!create} onClick={()=>switchTab(false)}>Sign in</button>
      <button type="button" aria-pressed={create} onClick={()=>switchTab(true)}>Create account</button>
    </div>
    <header><h1 id="ac-auth-heading" data-account-heading tabIndex={-1}>{create?'Create your account.':mode==='forgot'?'Recover demo access.':'Welcome back.'}</h1>
      <p className="ac-muted">Access your saved pieces, orders, and try-on profile.</p></header>
    <form className="ac-auth-form" onSubmit={submit} noValidate>
      {create&&<label className="ac-field">Full name<input maxLength={80} value={name} placeholder="Aarav Sharma" autoComplete="off" onChange={e=>setName(e.currentTarget.value)}/></label>}
      <label className="ac-field">{otp?'Email address':'Email or phone number'}<input ref={emailField} type={otp?'email':'text'} inputMode={otp?'email':'text'} value={login}
        maxLength={120} autoComplete="off" autoCapitalize="none" placeholder={otp?demoEmail:demoEmail+' or +91 98765 43210'} onChange={e=>{setLogin(e.currentTarget.value);setSent(false);setCode('');setMessage('');}}/></label>
      {!otp&&<div className="ac-password"><label className="ac-field">Password<input type="password" autoComplete="off" value={password}
        placeholder="Demo password only" maxLength={100} onChange={e=>setPassword(e.currentTarget.value)}/></label>
        {!create&&<button type="button" className="ac-link" onClick={()=>changeMode(true)}>Forgot?</button>}</div>}
      {otp&&sent&&<label className="ac-field">6-digit code<input ref={codeField} inputMode="numeric" autoComplete="off" maxLength={6} value={code}
        onChange={e=>setCode(e.currentTarget.value.replace(/\D/g,''))} placeholder={demoCode}/></label>}
      <div className="ac-auth-links">{!create&&<button className="ac-link" type="button" onClick={()=>changeMode()}>{otp?'Use demo password instead':'Sign in with Email OTP instead'}</button>}
        <button className="ac-link" type="button" onClick={()=>{setName('Aarav Sharma');setLogin(demoEmail);setPassword(otp?'':demoPassword);
          setSent(false);setCode('');setMessage(otp?'Demo address filled. Select Get test code.':'Demo email and password filled.');}}>Use demo details</button></div>
      {message&&<p role="status" className="ac-muted">{message}</p>}
      <button className="ac-primary ac-wide" type="submit">{create?'Create account':otp?(sent?'Verify test code':'Get test code'):'Sign in'}</button>
    </form>
    <div className="ac-or" aria-hidden="true">Or</div>
    <button className="ac-secondary ac-wide" type="button" onClick={openGoogle}><span aria-hidden="true">G</span> Continue with Google <span className="ac-tag">Demo</span></button>
    <p className="ac-auth-note">Browser-only demo. Use example details, not real credentials. No password, OTP, or Google account is sent or stored.</p>
  </main>;
}

type ProfileProps={profile:Profile;onSave:(profile:Profile)=>boolean};
function ProfilePage({profile,onSave,address,onAddress,portrait,onPortrait}:ProfileProps&{address:Address;onAddress:()=>void;portrait:string|null;onPortrait:(src:string|null)=>boolean}) {
  const [value,setValue]=useState(profile);
  const [notice,setNotice]=useState('');
  const [sizeNotice,setSizeNotice]=useState('');
  const [editing,setEditing]=useState(false);
  const [sizes,setSizes]=useState({apparel:profile.apparel,trousers:profile.trousers,footwear:profile.footwear});
  return <>
    <h1 data-account-heading tabIndex={-1}>Profile details</h1>
    <p className="ac-muted">Manage your personal information, sizing, and try-on portrait.</p>
    <section className="ac-section"><h2 className="ac-label">Personal information</h2>
      <form className="ac-profile-form" noValidate onSubmit={e=>{
        e.preventDefault();
        const name=value.name.trim(),email=value.email.trim(),phone=value.phone.trim();
        if(!name||(email&&!isExampleEmail(email))||(phone&&!isPhone(phone))){setNotice('Enter a name and valid example contact details.');return;}
        setNotice(onSave({...profile,name,email,phone})?'Profile updated on this browser.':'The browser did not save your changes.');
      }}>
        <div className="ac-profile-fields">{([['name','Full name'],['email','Email address'],['phone','Phone number']] as const).map(([key,label])=>
          <label className="ac-field" key={key}>{label}<input type={key==='email'?'email':key==='phone'?'tel':'text'} autoComplete="off" maxLength={100} value={value[key]}
            onChange={e=>{setValue({...value,[key]:e.currentTarget.value});setNotice('');}}/></label>)}</div>
        <button className="ac-primary" type="submit">Save changes</button>
        {!!notice&&<p className="ac-muted" role="status">{notice}</p>}
      </form>
    </section>
    <section className="ac-section"><h2 className="ac-label">Saved address</h2>
      <div className="ac-address-summary"><p>{address.street?[address.street,address.city,address.region,address.pin,address.phone].filter(Boolean).join(' · '):'No example address saved yet.'}</p>
        <button className="ac-link" type="button" onClick={onAddress}>{address.street?'Edit':'Add address'}</button></div>
    </section>
    <section className="ac-section"><h2 className="ac-label">Size preferences</h2>
      <div className="ac-size-summary"><span>Apparel: {profile.apparel}</span><span>Trousers: {profile.trousers}</span><span>Footwear: {profile.footwear}</span>
        <button className="ac-link" type="button" aria-expanded={editing} onClick={()=>{setSizes({apparel:profile.apparel,trousers:profile.trousers,footwear:profile.footwear});setEditing(!editing);setSizeNotice('');}}>{editing?'Close size editor':'Edit sizes'}</button></div>
      {editing&&<form className="ac-size-edit" onSubmit={e=>{e.preventDefault();
        if(onSave({...profile,...sizes})){setEditing(false);setSizeNotice('Size preferences saved.');}
        else setSizeNotice('The browser did not save your sizes.');
      }}>{(Object.keys(sizing) as (keyof typeof sizing)[]).map(key=><fieldset key={key}>
        <legend className="ac-label">{key}</legend><div className="ac-size-choices">{sizing[key].map(size=><button key={size} aria-pressed={sizes[key]===size} type="button"
          className="ac-secondary" onClick={()=>setSizes({...sizes,[key]:size})}>{size}</button>)}</div>
      </fieldset>)}<button className="ac-primary" type="submit">Save sizes</button></form>}
      {!!sizeNotice&&<p className="ac-muted" role="status">{sizeNotice}</p>}
    </section>
    <section className="ac-section"><h2 className="ac-label">My try-on photo</h2>
      <PortraitControls portrait={portrait} onPortrait={onPortrait}/>
    </section>
  </>;
}

function SavedAddresses({value,onSave}:{value:Address;onSave:(value:Address|null)=>boolean}) {
  const [draft,setDraft]=useState(value);
  const [errors,setErrors]=useState<Partial<Address>>({});
  const [message,setMessage]=useState('');
  return <>
    <h1 data-account-heading tabIndex={-1}>Saved addresses</h1>
    <p className="ac-muted">Manage the default example address used by checkout on this browser.</p>
    <form className="ac-section" noValidate onSubmit={e=>{
      e.preventDefault();
      const invalid=addressErrors(draft);
      if(draft.email.trim()&&!isExampleEmail(draft.email))invalid.email='Use an example address such as aarav@example.com.';
      setErrors(invalid);
      const first=addressFields.find(field=>invalid[field.key]);
      if(first){document.getElementById('ac-address-'+first.key)?.focus();return;}
      setMessage(onSave(draft)?'Address saved for checkout.':'This browser could not save the address.');
    }}>
      <div className="ac-address-editor">{addressFields.map(({key,label,mode,type,span})=><div className={'ac-address-field ac-address-field--'+span} key={key}>
        <label className="ac-field" htmlFor={'ac-address-'+key}>{label}<input id={'ac-address-'+key} type={type} inputMode={mode} required
          autoComplete="off" maxLength={key==='pin'?6:180} value={draft[key]} placeholder={exampleAddress[key]} aria-invalid={!!errors[key]}
          aria-describedby={errors[key]?'ac-address-error-'+key:undefined} onChange={e=>{setDraft({...draft,[key]:e.currentTarget.value});setMessage('');}}/></label>
        {errors[key]&&<p className="ac-error" id={'ac-address-error-'+key}>{errors[key]}</p>}
      </div>)}</div>
      <div className="ac-controls">
        <button className="ac-primary" type="submit">Save address</button>
        <button className="ac-link" type="button" onClick={()=>{setDraft({...exampleAddress});setErrors({});setMessage('');}}>Use example address</button>
        {value.street&&<button className="ac-link" type="button" onClick={()=>{
          if(onSave(null)){setDraft(savedAddress());setErrors({});setMessage('Saved address removed.');}
          else setMessage('This browser could not remove the saved address.');
        }}>Remove saved address</button>}
      </div>
      {!!message&&<p role="status" className="ac-muted">{message}</p>}
    </form>
  </>;
}

function Portrait({src}:{src:string|null}) {
  return <div className="ac-portrait">{src?<img src={src} alt="Saved try-on portrait"/>:<><svg viewBox="0 0 90 100" width="74" height="82" aria-hidden="true" fill="none" stroke="currentColor">
    <path d="M5 97c6-15 25-20 31-27v-7c-8-7-13-17-13-27 0-15 9-26 22-26s22 11 22 26c0 10-5 20-13 27v7c6 7 25 12 31 27" /></svg><span>No photo uploaded</span></>}</div>;
}

function PortraitControls({portrait,onPortrait}:{portrait:string|null;onPortrait:(src:string|null)=>boolean}) {
  const input=useRef<HTMLInputElement>(null);
  const revision=useRef(0);
  const [notice,setNotice]=useState('');
  const [busy,setBusy]=useState(false);
  useEffect(()=>()=>{revision.current++;},[]);
  async function upload(event:ChangeEvent<HTMLInputElement>) {
    const file=event.currentTarget.files?.[0];
    event.currentTarget.value='';
    if(!file)return;
    if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>12*1024*1024){setNotice('Choose a JPG, PNG, or WebP image up to 12 MB.');return;}
    const job=++revision.current;
    setBusy(true);setNotice('');
    let bitmap:ImageBitmap|undefined;
    try {
      bitmap=await createImageBitmap(file);
      if(revision.current!==job)return;
      const scale=Math.min(1,768/Math.max(bitmap.width,bitmap.height));
      const canvas=document.createElement('canvas');
      canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
      const context=canvas.getContext('2d');
      if(!context)throw Error('Image preview unavailable');
      context.fillStyle='#f4f0e8';context.fillRect(0,0,canvas.width,canvas.height);
      context.drawImage(bitmap,0,0,canvas.width,canvas.height);
      const saved=onPortrait(canvas.toDataURL('image/jpeg',.84));
      setNotice(saved?'Photo saved only to this browser.':'This browser could not save the photo.');
    }catch{if(revision.current===job)setNotice('This image could not be opened. Try a different file.');}
    finally{bitmap?.close();if(revision.current===job)setBusy(false);}
  }
  return <div className="ac-portrait-row">
      <Portrait src={portrait}/><div><p>Choose a front-facing JPG, PNG, or WebP.</p>
        <p className="ac-muted">It stays on this browser, without uploading or processing by a try-on service. Use a test image on shared devices.</p>
        <input hidden ref={input} type="file" accept="image/jpeg,image/png,image/webp" aria-label="Choose portrait file" onChange={upload}/>
        <div className="ac-controls"><button type="button" disabled={busy} className="ac-secondary" onClick={()=>input.current?.click()}>{busy?'Preparing photo…':portrait?'Replace photo':'Upload photo'}</button>
          {portrait&&<button type="button" className="ac-link" disabled={busy} onClick={()=>setNotice(onPortrait(null)?'Photo deleted from this browser.':'This browser could not delete the photo.')}>Delete photo</button>}</div>
        {!!notice&&<p className="ac-muted" role="status">{notice}</p>}
      </div></div>;
}

export default function Account({active,route,orderId,onNavigate,onSession}:{active:boolean;route?:string;orderId?:string;
  onNavigate:(route:Route,id?:string)=>void;onSession:(value:boolean)=>void}) {
  const [profile,setProfile]=useState(readProfile);
  const [orders,setOrders]=useState(fetchOrders);
  const [address,setAddress]=useState(savedAddress);
  const [portrait,setPortrait]=useState(()=>{const value=readLocal(portraitKey);return value?.startsWith('data:image/jpeg;base64,')?value:null;});
  const frame=useRef<HTMLDivElement>(null);
  const tab:Tab=tabs.find(([key])=>key===route)?.[0]??'profile';
  useEffect(()=>{
    frame.current?.querySelector<HTMLElement>('[data-account-heading]')?.focus({preventScroll:true});
    window.scrollTo({top:0,behavior:'instant'});
    const nav=frame.current?.querySelector<HTMLElement>('.ac-sidebar');
    const selection=nav?.querySelector<HTMLElement>('[aria-current="page"]');
    if(nav&&selection&&nav.scrollWidth>nav.clientWidth){
      const bounds=nav.getBoundingClientRect(), target=selection.getBoundingClientRect();
      if(target.left<bounds.left)nav.scrollLeft+=target.left-bounds.left-12;
      if(target.right>bounds.right)nav.scrollLeft+=target.right-bounds.right+12;
    }
  },[route,orderId,active]);
  function session(open:boolean) {
    setSession(open);
    onSession(open);
    if(!open)onNavigate('profile');
  }
  function updateProfile(value:Profile) {if(!saveProfile(value))return false;setProfile(value);return true;}
  function updateAddress(value:Address|null) {if(!setLocal(addressKey,value?JSON.stringify(value):null))return false;setAddress(savedAddress());return true;}
  function updatePortrait(value:string|null) {if(!setLocal(portraitKey,value))return false;setPortrait(value);return true;}
  return <div ref={frame} className="ac-root">
    {!active?<Auth onOpen={()=>{setProfile(readProfile());session(true);}}/>:route==='order'?
      <main className="ac-order-main"><OrderDetail key={orderId} order={orders.find(o=>o.id===orderId)}
        onBack={()=>onNavigate('orders')} onChange={()=>setOrders(fetchOrders())}/></main>:
      <div className="ac-shell"><nav className="ac-sidebar" aria-label="Account navigation">
        <p className="ac-label">Account</p>
        {(tabs).map(([key,label])=><button type="button" key={key} aria-current={tab===key?'page':undefined} onClick={()=>onNavigate(key)}>{label}</button>)}
        <button type="button" onClick={()=>session(false)}>Sign out</button>
      </nav>
      <main className="ac-main" key={tab}>
        {tab==='profile'&&<ProfilePage profile={profile} onSave={updateProfile} address={address} onAddress={()=>onNavigate('addresses')} portrait={portrait} onPortrait={updatePortrait}/>}
        {tab==='orders'&&<OrderList orders={orders} onOrder={id=>onNavigate('order',id)}/>}
        {tab==='addresses'&&<SavedAddresses value={address} onSave={updateAddress}/>}
        {tab==='studio'&&<>
          <h1 data-account-heading tabIndex={-1}>Try-on studio</h1>
          <p className="ac-muted">Add or remove a portrait for this demo.</p>
          <section className="ac-section"><h2 className="ac-label">My try-on photo</h2><PortraitControls portrait={portrait} onPortrait={updatePortrait}/></section>
        </>}
      </main></div>}
  </div>;
}
