import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import vm from 'node:vm';
import {historyReturnEntries,returnHistoryMarkup,monthlyReturnSummary,monthlyReturnMarkup} from '../assets/return-history.js';
import {completeStaffReturn,showReturnSuccess} from '../assets/return-success.js';
const original={id:'FY-abcdef12-1234-1234-1234-abcdef123456',createdAt:'2026-11-30T16:30:00Z',items:[{id:'n',name:'麵腸',unit:'5斤'}],returns:[{id:'n',name:'麵腸',qty:2,unit:'5斤',returnedAt:'2026-12-01T16:05:00Z'},{id:'n',name:'麵腸',qty:1,unit:'5斤',returnedAt:'2026-12-03T00:00:00Z'}]};
test('退貨明細依退貨時間排序、重複退同品項分筆列出，封存結案保留但刪除排除',()=>{
 const rows=historyReturnEntries([{...original,archivedAt:'now',returnClosedAt:'now'},{...original,id:'deleted',deletedAt:'now'},{...original,id:'no-return',returns:[]}]);assert.equal(rows.length,2);assert.equal(rows[0].qty,1);assert.equal(rows[1].qty,2);
 const html=returnHistoryMarkup(rows);assert.match(html,/FY-ABCDEF12/);assert.match(html,/2026\/12\/01 \(二\) 00:30/);assert.match(html,/2026\/12\/02 \(三\) 00:05/);assert.match(html,/>2<\/strong><span> \/ 5斤/);assert(!html.includes('deleted'));assert(!html.includes('庫存'));
 assert.match(returnHistoryMarkup([]),/目前沒有退貨紀錄/);assert.match(returnHistoryMarkup([{...rows[0],name:'<img onerror=alert(1)>',returnedAt:null}]),/&lt;img/);assert(!returnHistoryMarkup([{...rows[0],name:'<script>'}]).includes('<script>'));assert.match(returnHistoryMarkup([{...rows[0],returnedAt:null}]),/時間未提供/);
});
test('退貨查看顯示月份篩選與當月統計，明細收起且排除其他月份',()=>{
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8'),start=html.indexOf('    let myOrdersLoading='),end=html.indexOf('    async function loadMyOrders(',start),nodes=new Map(),node=id=>{if(!nodes.has(id))nodes.set(id,{value:'2026-12',innerHTML:'',textContent:'',hidden:false,attrs:{},setAttribute(k,v){this.attrs[k]=v;}});return nodes.get(id);};
 const ctx={orderMonth:value=>value.slice(0,7),historyReturnEntries,returnHistoryMarkup,monthlyReturnSummary,monthlyReturnMarkup,document:{getElementById:node},loadMyOrders(){}};vm.runInNewContext(html.slice(start,end),ctx);vm.runInNewContext(`savedOrdersById=new Map(${JSON.stringify([[original.id,{...original,paymentStatus:'paid'}],['old',{...original,id:'old',createdAt:'2026-10-01T00:00:00Z',paymentStatus:'unpaid',returns:[{id:'n',name:'十月麵腸',unit:'包',qty:3,returnedAt:'2026-10-02T00:00:00Z'}]}]])});myOrdersSection='orders';setMyOrdersPayment('returns');`,ctx);
 assert.equal(node('myOrdersMonthField').hidden,false);assert.equal(node('myReturnsTab').attrs['aria-selected'],'true');assert.equal(node('myOrdersList').attrs['aria-labelledby'],'myReturnsTab');assert.equal(node('myReturnsTab').textContent,'退貨查看');assert.match(node('myReturnsTab').attrs['aria-label'],/2 筆/);assert(!node('myOrdersList').innerHTML.includes('十月麵腸'));assert.match(node('myOrdersList').innerHTML,/當月累計退貨/);assert.match(node('myOrdersList').innerHTML,/查看詳細明細（2 筆）/);assert(!/<details[^>]+ open/.test(node('myOrdersList').innerHTML));assert.match(node('myOrdersList').innerHTML,/FY-ABCDEF12/);assert.match(html,/data-partner-payment="returns"/);
});
test('完成退貨只在API成功後顯示一次完成提示，API失敗不提示成功',async()=>{
 const items=[{id:'n',name:'麵腸',qty:2,unit:'包'}],events=[];
 const saved=await completeStaffReturn({...original,revision:3},items,{request:async(path,method,body)=>{assert.equal(method,'PATCH');assert.equal(path,'/staff/orders/'+original.id);assert.deepEqual(body.items,[{id:'n',qty:2}]);assert.equal(body.revision,3);events.push('saved');return {revision:4};},show:(order,actual)=>{events.push('shown');assert.equal(order.id,original.id);assert.deepEqual(actual,items);}});assert.equal(saved.revision,4);assert.deepEqual(events,['saved','shown']);
 await assert.rejects(()=>completeStaffReturn(original,items,{request:async()=>{throw Error('連線失敗');},show:()=>events.push('wrong')}),/連線失敗/);assert(!events.includes('wrong'));
});
test('退貨完成對話框醒目顯示品名數量單位與原單，確認後移除',()=>{
 let dialog,focused=false;const create=tag=>({tag,children:[],events:{},attrs:{},textContent:'',setAttribute(k,v){this.attrs[k]=v;},append(...nodes){this.children.push(...nodes);},addEventListener(type,fn){this.events[type]=fn;},showModal(){dialog=this;},close(){this.events.close?.();},remove(){this.removed=true;},focus(){focused=true;}}),document={createElement:create,createTextNode:text=>({textContent:text}),body:{append(){}}};
 showReturnSuccess({...original,name:'甲'},[{id:'n',name:'麵腸',qty:2,unit:'包'}],{document});assert.equal(dialog.children[1].textContent,'退貨完成！');assert.equal(dialog.children[2].textContent,'你已完成以下退貨');const row=dialog.children[3].children[0];assert.equal(row.children[0].textContent,'麵腸');assert.equal(row.children[1].children[0].textContent,'2');assert.equal(row.children[1].children[1].textContent,' / 包');assert.match(dialog.children[4].textContent,/FY-ABCDEF12/);assert.equal(focused,true);assert.equal(dialog.children.at(-1).textContent,'我知道了');dialog.children.at(-1).onclick();assert.equal(dialog.removed,true);
});

test('月統計依台灣日期區分叫貨月及退貨月，原叫貨量不扣退貨、取消刪除不計入、獨立退貨計入且更正後更新',()=>{
 const base={...original,status:'returned',items:[{id:'n',name:'麵腸',qty:8,unit:'5斤'},{id:'other',name:'豆腐',qty:99,unit:'包'}]};
 const orders=[base,{...base,id:'november',createdAt:'2026-11-30T15:59:00Z',items:[{id:'n',name:'麵腸',qty:20}],returns:[{id:'n',name:'麵腸',qty:4,returnedAt:'2026-12-03T00:00:00+08:00'}]},{...base,id:'cancelled',status:'cancelled',items:[{id:'n',name:'麵腸',qty:100}],returns:[]},{...base,id:'deleted',deletedAt:'now',returns:[]}];
 const returns=[{id:'manual',source:'staff-return',name:'麵腸',qty:5,date:'2026-12-07'},{id:'gone',source:'staff-return',name:'麵腸',qty:100,deletedAt:'now',date:'2026-12-07'},{id:'next',source:'staff-return',name:'麵腸',qty:100,date:'2027-01-01'}];
 let result=monthlyReturnSummary(orders,returns,'2026-12');assert.equal(result.orderedQty,8);assert.equal(result.returnedQty,12);assert.equal(result.entries.length,4);assert(result.entries.every(r=>r.unit==='包'));assert.equal(result.entries[0].returnedAt,'2026-12-07T00:00:00+08:00');
 const markup=monthlyReturnMarkup(result);assert.match(markup,/當月總共叫貨/);assert.match(markup,/>8<small> 包/);assert.match(markup,/>12<small> 包/);assert.match(markup,/2026\/12\/07/);
 returns[0].qty=2;result=monthlyReturnSummary(orders,returns,'2026-12');assert.equal(result.returnedQty,9);assert.equal(result.orderedQty,8);
 assert.equal(monthlyReturnSummary(orders,returns,'2026-11').orderedQty,20);assert.equal(monthlyReturnSummary(orders,returns,'2026-11').returnedQty,0);
 const empty=monthlyReturnSummary(orders,returns,'2025-01');assert.equal(empty.returnedQty,0);assert.equal(empty.orderedQty,0);assert.match(monthlyReturnMarkup(empty),/目前沒有退貨紀錄/);
});
