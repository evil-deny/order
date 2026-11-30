import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
test('明細獨立顯示收款與出貨狀態，重新讀取後由未收款變成已收款',async()=>{
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8'),start=html.indexOf('    let myOrdersLoading='),end=html.indexOf('    async function shareSavedOrder(',start),target={textContent:'',innerHTML:''};
 let paid=false,fail=false;
 const month={value:'2026-11'},summary={innerHTML:''};const ctx={shareSavedOrder:()=>{},accountSummaryMarkup:()=>'<p>統計摘要</p>',orderMonth:()=> '2026-11',document:{getElementById:id=>id==='myOrdersMonth'?month:id==='myAccountSummary'?summary:target},FuyuanCloud:{request:async path=>{if(fail)throw Error('暫時失敗');if(path.includes('account-summary'))return {};return [{id:'one',name:'甲',createdAt:'2026-11-30T00:00:00Z',status:'shipped',paymentStatus:paid?'paid':'unpaid',items:[],returns:[],total:100}];},notice:()=>{}},attrText:String,orderLabel:String,formatOrderTime:String,money:String,receiptSections:()=>[]};
 vm.runInNewContext(html.slice(start,end),ctx);await ctx.loadMyOrders();assert.match(target.innerHTML,/is-unpaid.*未收款/);assert.match(target.innerHTML,/已出貨/);
 paid=true;await ctx.loadMyOrders({silent:true});assert.match(target.innerHTML,/is-paid.*已收款/);assert(!target.innerHTML.includes('未收款'));assert.match(target.innerHTML,/已出貨/);
 const rendered=target.innerHTML;fail=true;await ctx.loadMyOrders({silent:true});assert.equal(target.innerHTML,rendered);fail=false;await ctx.loadMyOrders();assert.match(target.innerHTML,/已收款/);
});
