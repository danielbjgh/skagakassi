import type { Product, Sale, Customer, Movement } from './pos';
const catalog = [
  ['Nýmjólk 1L','GRO-001','Matvara',349,210,1100,64,'milk'],
  ['Kaffi 500g','GRO-002','Matvara',1499,800,1100,32,'coffee'],
  ['Súkkulaði','GRO-003','Matvara',549,250,1100,8,'chocolate'],
  ['USB-C kapall','ELE-001','Raftæki',2490,900,2400,26,'cable'],
  ['Vatnsflaska','HOM-001','Heimili',3290,1400,2400,18,'bottle'],
  ['Vinnuhanskar','HOM-002','Heimili',1990,800,2400,5,'gloves'],
  ['Bolur · Blár / M','CLO-001','Fatnaður',4990,2000,2400,22,'shirt'],
  ['Ilmkerti','HOM-003','Heimili',2890,1100,2400,0,'candle'],
] as const;
export const demoProducts: Product[] = catalog.map((r,i) => ({ id:`demo-${i}`, name:r[0], sku:r[1], barcode:`99000000000${i+1}`, category:r[2], price:r[3],cost:r[4],vat:r[5],stock:r[6],image:r[7], brand:'Norður',variant:'',reorder:10,active:true }));
export const demoCustomers: Customer[] = [{id:'customer-1',name:'Anna Jónsdóttir',email:'anna@example.com',phone:'',kennitala:'',address:'Fictional customer'}, {id:'customer-2',name:'Ólafur Þórsson',email:'olafur@example.com',phone:'',kennitala:'',address:'Fictional customer'}];
export const demoSales: Sale[] = Array.from({length:32},(_,i) => {
 const p = demoProducts[i%8]; const quantity=1+i%3; const total=p.price*quantity; const tax=Math.round(total*p.vat/(10000+p.vat)); const date = new Date(); date.setHours(8+Math.floor(i/4),i%4*14,0,0);
 return {id:`sample-${i}`,number:1048-i,created_at:date.toISOString(),status:'completed',total,subtotal:total,discount:0,tax,cost:p.cost*quantity,paid:total,change:0,payment_method:i%3===0?'cash':'card',business_snapshot:{name:'Norður Verslun',settings:{receipt_footer:'Takk fyrir viðskiptin!'}},lines:[{product_id:p.id,name:p.name,sku:p.sku,variant:'',quantity,price:p.price,cost:p.cost,discount:0,vat:p.vat,tax,total}]};
});
export const demoMovements: Movement[] = demoSales.slice(0,4).map((s,i) => ({id:`move-${i}`,product_id:s.lines[0].product_id,previous:30,change:-s.lines[0].quantity,quantity:30-s.lines[0].quantity,type:'sale',reason:'Sample checkout',created_at:s.created_at}));
