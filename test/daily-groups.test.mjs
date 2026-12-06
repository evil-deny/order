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
test('退貨沒有期限但仍逐項確認，刪除、結案、未出貨不混入',()=>{
 const item={id:'n',name:'麵腸',qty:5,shippedQty:4,unit:'包'},order={status:'shipped',shippedAt:'2026-12-01T16:01:00Z',items:[item],returns:[{id:'n',name:'舊名稱麵腸',qty:1}]};
 assert.equal(staffReturnQuantity(order,item,'2026-12-08T15:59:59Z'),3);assert.equal(returnWindow(order,item,'2026-12-08T15:59:59Z').deadline,null);assert.equal(staffReturnQuantity(order,item,'2027-12-08T16:00:00Z'),3);
 const now='2026-12-04T00:00:00Z';for(const patch of [{deletedAt:'now'},{archivedAt:'now'},{returnClosedAt:'now'},{status:'cancelled'},{status:'picking'}])assert.equal(staffReturnQuantity({...order,...patch},item,now),0);
 assert.equal(staffReturnQuantity({...order,status:'picking'}, {...item,shipmentConfirmedAt:'2026-12-03T00:00:00Z'},now),3);assert.equal(staffReturnQuantity(order,{...item,name:'肥腸'},now),0);
});
test('退貨按批發人輸入麵腸包數，不展開原單、不依訂購數量限制，也不顯示備註',async()=>{
 const {personReturnMarkup}=await import('../assets/person-return-ui.js'),html=readFileSync(new URL('../index.html',import.meta.url),'utf8'),person={value:''},target={innerHTML:''},entry={key:'person',name:'甲'},context={personReturnMarkup,personReturnConfig:{people:[entry],product:{unitPriceCents:18000,inventoryUnit:'5斤'}},personReturnDraft:{qty:'99',date:'2026-11-10'},personReturnBusy:false,document:{getElementById:id=>id==='returnPerson'?person:target}};
 const start=html.indexOf('    function renderReturns(){');vm.runInNewContext(html.slice(start,html.indexOf("    document.addEventListener('click'",start)),context);context.renderReturns();assert.match(target.innerHTML,/請先選擇批發人/);person.value='person';context.renderReturns();assert.match(target.innerHTML,/甲 · 麵腸退貨/);assert.match(target.innerHTML,/value="99"/);assert(!/data-person-return-qty[^>]*max=/.test(target.innerHTML));for(const word of ['data-complete-return','data-return-check','原單','備註','可退數量'])assert(!target.innerHTML.includes(word));assert(!html.includes('id="returnDateFilter"'));assert(!html.includes('待出貨商品合計'));
});
