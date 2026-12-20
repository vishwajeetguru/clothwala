import {checkoutTotals, exampleAddress, readDemoOrders, type CheckoutLine, type DemoOrder} from './checkout';
import {getShowroomProduct, BRANDS} from './brands';

const sessionKey = 'odaline.account.demo-session.v1';
const profileKey = 'odaline.account.demo-profile.v1';
export const portraitKey = 'odaline.account.demo-portrait.v1';
const statusKey = 'odaline.account.demo-order-status.v1';

export const demoEmail = 'aarav@example.com';
export const demoPassword = 'OdalineDemo26';
export const demoCode = '246810';
export const isEmail = (value:string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
export const isPhone = (value:string) => /^(?:\+91)?[6-9]\d{9}$/.test(value.trim().replace(/[\s-]/g,''));
export const isExampleEmail = (value:string) => isEmail(value) && /@example\.(com|org|net)$/i.test(value.trim());

export type Profile = {name:string; email:string; phone:string; apparel:string; trousers:string; footwear:string};
const sampleProfile: Profile = {name:'Aarav Sharma',email:demoEmail,phone:'',apparel:'M',trousers:'32',footwear:'UK 9'};
export const sizing = {apparel:['XS','S','M','L','XL'],trousers:['26','28','30','32','34','36','38','40'],footwear:['UK 3','UK 4','UK 5','UK 6','UK 7','UK 8','UK 9','UK 10','UK 11','UK 12']};

export function readLocal(key:string) {
  try{return localStorage.getItem(key);}catch{return null;}
}
export function setLocal(key:string,value:string|null) {
  try{if(value===null)localStorage.removeItem(key);else localStorage.setItem(key,value);return true;}catch{return false;}
}
export function readProfile(): Profile {
  try{
    const saved=JSON.parse(readLocal(profileKey) ?? 'null');
    if(saved && typeof saved==='object'){
      const profile={...sampleProfile};
      for(const key of Object.keys(profile) as (keyof Profile)[]) if(typeof saved[key]==='string')profile[key]=saved[key].slice(0,120);
      for(const key of Object.keys(sizing) as (keyof typeof sizing)[]) if(!sizing[key].includes(profile[key]))profile[key]=sampleProfile[key];
      return profile;
    }
  }catch{/* Ignore stale local data. */}
  const legacy=readLocal('odaline.profile.v1');
  return {...sampleProfile,...(legacy?{name:legacy.slice(0,48)}:{})};
}
export function saveProfile(value:Profile) {return setLocal(profileKey,JSON.stringify(value));}
export function signedIn() {return readLocal(sessionKey)==='demo';}
export function setSession(open:boolean) {return setLocal(sessionKey,open?'demo':null);}

export type OrderState = 'confirmed'|'packed'|'shipped'|'delivered'|'returned'|'cancelled'|'return requested';
export type OrderFilter = 'all'|'active'|'delivered'|'returned';
export type AccountOrder = DemoOrder & {state:OrderState; sample?:boolean};
const mockShipping={name:exampleAddress.name,phone:exampleAddress.phone,street:exampleAddress.street,
  city:exampleAddress.city,pin:exampleAddress.pin,region:exampleAddress.region};
const tracks = ['confirmed','packed','shipped','delivered'] as const;
export function timelineIndex(state:OrderState) {
  return state==='returned'||state==='return requested' ? 3 : Math.max(0,tracks.findIndex(stage=>stage===state));
}
export const canCancel = (state:OrderState) => state==='confirmed';
export const canReturn = (state:OrderState) => state==='delivered';

function mockLine(productKey:string,name:string, price:number, size:string):CheckoutLine {
  const product=getShowroomProduct(`brand:${BRANDS[0].id}:${productKey}`);
  return {key:productKey,name,price,size,quantity:1,image:product?.image,house:'Studio Odaline'};
}
function sampleOrders(): AccountOrder[] {
  const knit=mockLine('08-2','Ribbed Knit Turtleneck',14500,'M');
  const skirt=mockLine('07-2','Pleated Silk Skirt',28000,'S');
  const dress=mockLine('03-1','Balloon-Sleeve Shirt Dress',19200,'S');
  const sample: [string,string,OrderState,CheckoutLine[],DemoOrder['delivery']][] = [
    ['ODL-84920','2026-12-20T10:30:00+05:30','confirmed',[knit,skirt],'standard'],
    ['ODL-84105','2026-12-11T10:24:00+05:30','shipped',[skirt],'express'],
    ['ODL-83542','2026-11-24T11:30:00+05:30','delivered',[knit],'standard'],
    ['ODL-82910','2026-10-18T13:00:00+05:30','returned',[dress],'standard'],
  ];
  return sample.map(([id,date,state,lines,delivery])=>({id,time:Date.parse(date),state,lines,delivery,method:'upi',sample:true,
    totals:checkoutTotals(lines,delivery,false,'upi'),shippingAddress:mockShipping}));
}
function readStatuses():Record<string,OrderState> {
  try{
    const parsed=JSON.parse(readLocal(statusKey) ?? '{}');
    return parsed && typeof parsed==='object' && !Array.isArray(parsed)?parsed:{};
  }catch{return {};}
}
export function fetchOrders():AccountOrder[] {
  const real=readDemoOrders();
  const orders:AccountOrder[]=real.length?real.map(o=>({...o,state:'confirmed'})):sampleOrders();
  const changed=readStatuses();
  return orders.map(o=>({...o,state:changed[o.id]==='cancelled'||changed[o.id]==='return requested'?changed[o.id]:o.state}));
}
export function filterOrders(orders:AccountOrder[],filter:OrderFilter) {
  return orders.filter(o=>filter==='all'||(filter==='active'?['confirmed','packed','shipped','return requested'].includes(o.state):o.state===filter));
}
export function changeOrder(id:string,state:'cancelled'|'return requested') {
  const order=fetchOrders().find(item=>item.id===id);
  if(!order || !(state==='cancelled'?canCancel(order.state):canReturn(order.state)))return false;
  return setLocal(statusKey,JSON.stringify({...readStatuses(),[id]:state}));
}
export const orderDate = (value:number) => new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'short',year:'numeric'}).format(value);
export const methodName = {upi:'UPI',card:'Credit / debit card',bank:'Netbanking',cod:'Cash on delivery'};
