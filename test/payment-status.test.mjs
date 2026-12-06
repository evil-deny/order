import {rentalItemName} from '../assets/extra-fees.js';
import {historyReturnEntries,returnHistoryMarkup} from '../assets/return-history.js';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {historyDaysMarkup} from '../assets/history-days.js';
test('明細獨立顯示收款與出貨狀態，重新讀取後由未收款變成已收款',async()=>{
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8'),start=html.indexOf('    let myOrdersLoading='),end=html.indexOf('    async function shareSavedOrder(',start),target={textContent:'',innerHTML:'',setAttribute(){}};
 let paid=false,fail=false;
 const month={value:'2026-11'},summary={innerHTML:''},nodes=new Map();const node=id=>{if(!nodes.has(id))nodes.set(id,{hidden:false,textContent:'',attrs:{},setAttribute(k,v){this.attrs[k]=v;}});return nodes.get(id);};const ctx={rentalItemName,historyReturnEntries,returnHistoryMarkup,historyDaysMarkup,shareSavedOrder:()=>{},accountSummaryMarkup:()=>'<p>統計摘要</p>',orderMonth:()=> '2026-11',document:{getElementById:id=>id==='myOrdersMonth'?month:id==='myAccountSummary'?summary:id==='myOrdersList'?target:node(id)},FuyuanCloud:{request:async path=>{if(fail)throw Error('暫時失敗');if(path.includes('account-summary'))return {};return [{id:'one',name:'甲',createdAt:'2026-11-30T00:00:00Z',status:'shipped',paymentStatus:paid?'paid':'unpaid',items:[],returns:[],total:100}];},notice:()=>{}},attrText:String,orderLabel:String,formatOrderTime:String,money:String,receiptSections:()=>[]};
 vm.runInNewContext(html.slice(start,end),ctx);await ctx.loadMyOrders();assert.match(target.innerHTML,/is-unpaid.*未收款/);assert.match(target.innerHTML,/已出貨/);ctx.setMyOrdersSection('orders');assert.equal(node('myAccountPage').hidden,true);assert.equal(node('myOrderHistoryPage').hidden,false);assert.match(node('myUnpaidTab').textContent,/1/);
 paid=true;await ctx.loadMyOrders({silent:true});assert.match(target.innerHTML,/沒有未收款訂單/);assert.match(node('myPaidTab').textContent,/1/);ctx.setMyOrdersPayment('paid');assert.match(target.innerHTML,/is-paid.*已收款/);assert(!target.innerHTML.includes('未收款'));assert.match(target.innerHTML,/已出貨/);
 const rendered=target.innerHTML;fail=true;await ctx.loadMyOrders({silent:true});assert.equal(target.innerHTML,rendered);fail=false;await ctx.loadMyOrders();assert.match(target.innerHTML,/已收款/);ctx.setMyOrdersSection('account');assert.equal(node('myAccountPage').hidden,false);assert.equal(node('myOrderHistoryPage').hidden,true);
});


test('未收款跨月全部列出，已收款才按月份篩選，月份欄位同步切換',()=>{
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8'),start=html.indexOf('    let myOrdersLoading='),end=html.indexOf('    async function loadMyOrders(',start),nodes=new Map();const node=id=>{if(!nodes.has(id))nodes.set(id,{value:'2026-12',innerHTML:'',textContent:'',hidden:false,setAttribute(){}});return nodes.get(id);};
 const ctx={rentalItemName,historyReturnEntries,returnHistoryMarkup,historyDaysMarkup,document:{getElementById:node},orderMonth:date=>date.slice(0,7),attrText:String,orderLabel:String,formatOrderTime:String,receiptSections:()=>[],money:String,loadMyOrders(){}};vm.runInNewContext(html.slice(start,end),ctx);vm.runInNewContext(`savedOrdersById=new Map([['old-unpaid',{id:'old-unpaid',name:'上月未付款',createdAt:'2026-11-01',paymentStatus:'unpaid',status:'shipped',items:[],returns:[],total:100}],['new-unpaid',{id:'new-unpaid',name:'當月未付款',createdAt:'2026-12-01',paymentStatus:'unpaid',status:'new',items:[],returns:[],total:100}],['old-paid',{id:'old-paid',name:'上月已付款',createdAt:'2026-11-01',paymentStatus:'paid',status:'shipped',items:[],returns:[],total:100}],['new-paid',{id:'new-paid',name:'當月已付款',createdAt:'2026-12-01',paymentStatus:'paid',status:'shipped',items:[],returns:[],total:100}]]);`,ctx);
 ctx.setMyOrdersSection('orders');ctx.renderMyOrderHistory();assert(node('myOrdersMonthField').hidden);assert.match(node('myOrdersList').innerHTML,/上月未付款/);assert.match(node('myOrdersList').innerHTML,/當月未付款/);assert.match(node('myUnpaidTab').textContent,/2/);assert(!node('myOrdersList').innerHTML.includes('上月已付款'));
 ctx.setMyOrdersPayment('paid');assert(!node('myOrdersMonthField').hidden);assert.match(node('myOrdersList').innerHTML,/當月已付款/);assert(!node('myOrdersList').innerHTML.includes('上月已付款'));node('myOrdersMonth').value='2026-11';ctx.renderMyOrderHistory();assert.match(node('myOrdersList').innerHTML,/上月已付款/);assert(!node('myOrdersList').innerHTML.includes('當月已付款'));
});
