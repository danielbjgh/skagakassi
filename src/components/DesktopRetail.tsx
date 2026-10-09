import { useEffect, useRef, useState } from 'react';
import { Boxes, ShoppingCart, Truck, PackageCheck, Wallet, ReceiptText, History, RefreshCw, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { DesktopAPI, DesktopSettings } from '@/lib/desktop-api';
import type { LocalRetailCommand, LocalRetailData, LocalRetailResult } from '@/lib/local-retail';
import { retailText } from '@/lib/retail-text';
import { desktopText } from '@/lib/desktop-text';
import type { DesktopRequest } from './DesktopConfiguration';
import Catalogue from './local-retail/Catalogue';
import Shifts from './local-retail/Shifts';
import Purchases from './local-retail/Purchases';
import Expenses from './local-retail/Expenses';
import Sales from './local-retail/Sales';
import Checkout, { type CartLine } from './local-retail/Checkout';
const tabs=[{key:'pos',icon:ShoppingCart},{key:'products',icon:Boxes},{key:'shifts',icon:Wallet},{key:'sales',icon:History},{key:'suppliers',icon:Truck},{key:'purchases',icon:PackageCheck},{key:'expenses',icon:ReceiptText}] as const;
export default function DesktopRetail({api,settings,request,busy,onChanged}:{api:DesktopAPI;settings:DesktopSettings;request:DesktopRequest;busy:boolean;onChanged:()=>Promise<void>}) {
  const [data,setData]=useState<LocalRetailData|null>(null);const [tab,setTab]=useState<typeof tabs[number]['key']>('pos');const [cart,setCart]=useState<CartLine[]>([]);const [registerId,setRegisterId]=useState('');const [correctionOf,setCorrectionOf]=useState<string>();
  const [displayError,setDisplayError]=useState('');
  const inFlight=useRef(false);const retryKeys=useRef(new Map<string,string>());const t=retailText[settings.language];
  useEffect(()=>{
    if(!settings.hardware.customerDisplay)return;
    let active=true;
    void api.updateDisplay({phase:'cart',lines:tab==='pos'?cart.map(l=>({productId:l.product.id,quantity:l.quantity,version:l.product.version})):[]}).then(()=>{if(active)setDisplayError('');}).catch(error=>{if(active)setDisplayError(error instanceof Error?error.message:String(error));});
    return()=>{active=false;};
  },[cart,tab,settings.hardware.customerDisplay,settings.hardware.displayId,api]);
  const run=async(command:LocalRetailCommand,done?:(result:LocalRetailResult)=>void)=>{
    if(inFlight.current)return;inFlight.current=true;
    const identity=JSON.stringify({...command,key:undefined});
    if('key' in command){const requestKey=retryKeys.current.get(identity)??command.key;retryKeys.current.set(identity,requestKey);command={...command,key:requestKey};}
    try {await request(async()=>{
      if(command.type==='sale.checkout'&&settings.hardware.customerDisplay)void api.updateDisplay({phase:'payment',lines:command.lines}).catch(error=>setDisplayError(error instanceof Error?error.message:String(error)));
      const result=await api.retail(command);setData(result.data);if(!registerId)setRegisterId(result.data.registers[0]?.id??'');retryKeys.current.delete(identity);done?.(result);await onChanged();
    },command.type==='list'?undefined:t.saved);}finally{inFlight.current=false;}
  };
  useEffect(()=>{void run({type:'list'});},[]);
  const props=data?{data,language:settings.language,busy,run}:null;
  return <div className="space-y-5">{displayError&&<p role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">{desktopText[settings.language].displayWarning} {displayError}</p>}<div className="rounded-2xl border bg-primary/5 p-4 text-xs leading-relaxed">{t.boundary}</div><div className="flex flex-wrap gap-2">{tabs.map(item=><Button key={item.key} disabled={busy} variant={tab===item.key?'default':'outline'} className="h-11 rounded-xl" onClick={()=>setTab(item.key)}><item.icon size={16} />{t[item.key]}</Button>)}<Button variant="outline" className="h-11 rounded-xl" disabled={busy} onClick={()=>void run({type:'list'})}><RefreshCw size={16} />{t.refresh}</Button></div>{!props?<div className="rounded-2xl border bg-card p-8"><Loader2 className="animate-spin text-primary" /></div>:tab==='products'?<Catalogue {...props} />:tab==='suppliers'?<Catalogue {...props} suppliers />:tab==='shifts'?<Shifts {...props} />:tab==='purchases'?<Purchases {...props} />:tab==='expenses'?<Expenses {...props} />:tab==='sales'?<Sales {...props} print={id=>void request(()=>api.printSale(id),t.printed)} replace={sale=>{setCart(sale.lines.flatMap(line=>{const product=data!.products.find(p=>p.id===line.productId);return product?[{product,quantity:line.quantity}]:[];}));setRegisterId(sale.registerId);setCorrectionOf(sale.id);setTab('pos');}} />:<Checkout {...props} cart={cart} setCart={setCart} registerId={registerId} setRegisterId={setRegisterId} correctionOf={correctionOf} clearCorrection={()=>setCorrectionOf(undefined)} scannerEnabled={settings.hardware.scanner} />}</div>;
}
