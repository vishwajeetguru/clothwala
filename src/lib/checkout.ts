import {pad2} from '../content';
import {bagDisplayColour, bagLineKey, bagProduct, type BagItem} from './bag';
import {silkLabel} from './silk';
import type {Manifest} from './assets';

export const DEMO_RATE = 100; // Fixed illustrative INR conversion, never a live or billable quote.
export const inr = (amount: number) => new Intl.NumberFormat('en-IN', {
  style: 'currency', currency: 'INR', maximumFractionDigits: 0,
}).format(amount);

export type Address = Record<'name'|'phone'|'email'|'street'|'city'|'pin'|'region', string>;
export type Method = 'upi'|'card'|'bank'|'cod';
export type Delivery = 'standard'|'express';
export const blankAddress: Address = {name:'',phone:'',email:'',street:'',city:'',pin:'',region:''};
export const exampleAddress: Address = {name:'Aarav Sharma',phone:'9876543210',email:'aarav@example.com',street:'Apartment 4B, Silver Oak Residency',city:'Mumbai',pin:'400053',region:'Maharashtra'};
export const addressFields = [
  {key:'name',label:'Full name',mode:'text',type:'text',span:'full'},
  {key:'phone',label:'Phone number',mode:'tel',type:'tel',span:'half'},
  {key:'email',label:'Email address',mode:'email',type:'email',span:'half'},
  {key:'street',label:'Delivery address',mode:'text',type:'text',span:'full'},
  {key:'city',label:'City / town',mode:'text',type:'text',span:'third'},
  {key:'pin',label:'PIN code',mode:'numeric',type:'text',span:'third'},
  {key:'region',label:'State / region',mode:'text',type:'text',span:'third'},
] as const;

export function addressErrors(address: Address) {
  const errors: Partial<Address> = {};
  for (const {key,label} of addressFields) if (!address[key].trim()) errors[key] = `Enter your ${label.toLowerCase()}.`;
  if (address.phone.trim() && !/^(?:\+91)?[6-9]\d{9}$/.test(address.phone.replace(/[\s-]/g,''))) errors.phone = 'Enter a valid 10-digit Indian mobile number.';
  if (address.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address.email.trim())) errors.email = 'Enter a valid email address.';
  if (address.pin.trim() && !/^[1-9]\d{5}$/.test(address.pin.trim())) errors.pin = 'Enter a valid 6-digit PIN code.';
  return errors;
}
export const validUpi = (value: string) => /^[a-z\d][a-z\d._-]{1,99}@[a-z\d][a-z\d.-]{1,49}$/i.test(value.trim());

export type CheckoutLine = {key:string; name:string; size:string; quantity:number; price:number; image?:string; colour?:string; house?:string};
export function checkoutLines(bag: BagItem[], shots: Manifest['products']): CheckoutLine[] {
  return bag.flatMap(item => {
    const product = bagProduct(item);
    if (!product) return [];
    const shot = item.source === 'showroom' ? undefined : shots[pad2(item.lookIndex+1)]?.[item.productIndex];
    const colour = bagDisplayColour(item);
    return [{key:bagLineKey(item),name:product.name,size:item.size,quantity:item.qty,
      price:Math.round(product.price*DEMO_RATE),image:shot?.src ?? product.image,
      house:item.source==='showroom'?product.label:'Studio Odaline', colour:colour ? silkLabel(colour) : undefined}];
  });
}

export function checkoutTotals(lines: CheckoutLine[], delivery: Delivery, promo: boolean, method: Method | null) {
  const subtotal = lines.reduce((sum,line)=>sum+line.price*line.quantity,0);
  const discount = promo ? Math.round(subtotal*.1) : 0;
  const shipping = delivery === 'express' ? 350 : 0;
  const handling = method === 'cod' ? 50 : 0;
  return {subtotal,discount,shipping,handling,total:subtotal-discount+shipping+handling};
}
export type Totals = ReturnType<typeof checkoutTotals>;
export type DemoOrder = {id:string;time:number; method:Method;delivery:Delivery; lines:CheckoutLine[]; totals:Totals; shippingAddress?: Omit<Address,'email'>};
export const addressKey = 'odaline.checkout.demo-address.v1';
const ordersKey = 'odaline.checkout.demo-orders.v1';
export function readDemoOrders(): DemoOrder[] {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(ordersKey) ?? '[]');
    if (!Array.isArray(raw)) return [];
    return raw.filter(order => typeof order?.id==='string' && Number.isFinite(order.time) &&
      Array.isArray(order.lines) && order.lines.length>0 && Number.isFinite(order.totals?.total));
  } catch {return [];}
}
export function savedAddress(): Address {
  try {
    const raw = JSON.parse(localStorage.getItem(addressKey) ?? 'null');
    if (!raw || typeof raw !== 'object') return {...blankAddress};
    const next = {...blankAddress};
    for (const {key} of addressFields) if (typeof raw[key] === 'string') next[key] = raw[key].slice(0,200);
    return next;
  } catch {return {...blankAddress};}
}
export function persistDemoOrder(order: DemoOrder) {
  try {
    const prior: unknown = JSON.parse(localStorage.getItem(ordersKey) ?? '[]');
    const orders = Array.isArray(prior) ? prior : [];
    localStorage.setItem(ordersKey,JSON.stringify([order,...orders.filter(item=>item?.id !== order.id)].slice(0,25)));
    return true;
  } catch {return false;}
}
export function deliveryEstimate(time: number, delivery: Delivery) {
  const steps = delivery === 'express' ? [1,2] : [4,6];
  const format = new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'short',year:'numeric'});
  return steps.map(days=>{const date = new Date(time); date.setDate(date.getDate()+days); return format.format(date);}).join(' – ');
}
