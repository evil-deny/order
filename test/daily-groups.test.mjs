import {test} from 'node:test';
import assert from 'node:assert/strict';
import {orderDay,dailyOrderGroups,aggregateOrderItems,orderPersonKey} from '../assets/order-groups.js';
import {staffReturnQuantity,returnWindow} from '../assets/fulfillment.js';
import {groupedOrderMarkup} from '../assets/daily-group-view.js';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
test('同人同日三單合計且可回溯三張原單，不混日期、人員、來源、單位或價格',()=>{
 const item={id:'n',name:'麵腸',qty:2,price:180,unit:'包',category:'公司庫存'},base={name:'甲',channel:'order',phone:'',createdAt:'2026-12-05T00:00:00Z',items:[item]},orders=[{...base,id:'a'},{...base,id:'b',items:[{...item,qty:3}]},{...base,id:'c',items:[{...item,qty:1}]}],before=JSON.stringify(orders);
 const groups=dailyOrderGroups([...orders,{...base,id:'d',createdAt:'2026-12-04T15:59:59Z'},{...base,id:'e',name:'乙'},{...base,id:'f',channel:'customer'}]);assert.equal(groups.length,4);const group=groups.find(g=>g.orders.length===3);assert(group);assert.equal(aggregateOrderItems(group.orders)[0].qty,6);assert.equal(aggregateOrderItems(group.orders)[0].amount,1080);assert.deepEqual(aggregateOrderItems(group.orders)[0].orderIds,['a','b','c']);assert.equal(JSON.stringify(orders),before);assert.equal(orderDay({...base,createdAt:'2026-12-04T16:00:00Z'}),'2026-12-05');assert.equal(aggregateOrderItems([{...base,items:[item,{...item,unit:'5斤'},{...item,price:200}]}]).length,3);
 const html=groupedOrderMarkup(orders,{title:'叫貨合計',itemsFor:o=>o.items,renderOrder:o=>`<article>原單 ${o.id}</article>`});assert.match(html,/3 張原單/);assert.match(html,/6 \/ 包/);for(const id of ['a','b','c'])assert(html.includes('原單 '+id));
});
test('退貨期限按台灣出貨日期含當天七日，逐項確認，舊單、刪除、結案、未出貨不混入',()=>{
 const item={id:'n',name:'麵腸',qty:5,shippedQty:4,unit:'包'},order={status:'shipped',shippedAt:'2026-12-01T16:01:00Z',items:[item],returns:[{id:'n',name:'舊名稱麵腸',qty:1}]};
 assert.equal(staffReturnQuantity(order,item,'2026-12-08T15:59:59Z'),3);assert.equal(returnWindow(order,item,'2026-12-08T15:59:59Z').deadline,'2026-12-08');assert.equal(staffReturnQuantity(order,item,'2026-12-08T16:00:00Z'),0);
 const now='2026-12-04T00:00:00Z';for(const patch of [{deletedAt:'now'},{archivedAt:'now'},{returnClosedAt:'now'},{status:'cancelled'},{status:'picking'}])assert.equal(staffReturnQuantity({...order,...patch},item,now),0);
 assert.equal(staffReturnQuantity({...order,status:'picking'}, {...item,shipmentConfirmedAt:'2026-12-03T00:00:00Z'},now),3);assert.equal(staffReturnQuantity(order,{...item,name:'肥腸'},now),0);
});
test('退貨先選批發人後展開全部期限內可退原單，不列其他人、過期或無麵腸訂單，不再有日期搜尋與原單展開區',()=>{
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8'),today=new Date().toISOString(),prior={id:'old',channel:'order',name:'甲',createdAtISO:'2026-12-04T00:00:00Z',shippedAt:today,status:'shipped',items:[{id:'n',name:'麵腸',qty:3,shippedQty:3,unit:'包'}],returns:[],note:'不應出現的備註'},current={...prior,id:'new',createdAtISO:'2026-12-05T00:00:00Z',items:[{id:'p',name:'木耳',qty:2,shippedQty:2}]},otherDay={...prior,id:'other-day',createdAtISO:'2026-12-03T00:00:00Z',returns:[]},expired={...prior,id:'expired',shippedAt:new Date(Date.now()-8*86400000).toISOString()},other={...prior,id:'other',name:'乙'},person={value:''},target={innerHTML:''};
 const context={state:{orders:[prior,current,otherDay,expired,other]},orderPersonKey,staffReturnQuantity,returnWindow,attrText:String,itemName:i=>i.name,itemUnit:i=>i.unit,orderLabel:String,formatOrderTime:String,document:{getElementById:id=>id==='returnPerson'?person:target}};
 vm.runInNewContext(html.slice(html.indexOf('    function renderReturns(){'),html.indexOf('    function renderInventory(){')),context);context.renderReturns();assert.match(target.innerHTML,/請先選擇批發人/);person.value=orderPersonKey(prior);context.renderReturns();for(const id of ['old','other-day'])assert(target.innerHTML.includes('data-complete-return="'+id+'"'));for(const id of ['new','expired','other'])assert(!target.innerHTML.includes('data-complete-return="'+id+'"'));for(const text of ['木耳','不應出現的備註','逐張核對原單','查看本張原單品項','<details'])assert(!target.innerHTML.includes(text));assert(!html.includes('id="returnDateFilter"'));assert(!html.includes('id="allReturnDates"'));assert(!html.includes('待出貨商品合計'));assert(!html.includes('id="shippingDateFilter"'));
 prior.returns.push({...prior.items[0],qty:3});context.renderReturns();assert(!target.innerHTML.includes('data-complete-return="old"'));assert(target.innerHTML.includes('data-complete-return="other-day"'));
});
