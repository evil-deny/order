import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {plannedQuantity,shippedQuantity,selectedQuantity,normalizePicking} from '../assets/fulfillment.js';
test('預設、部分出貨及舊版訂單數量相容',()=>{
 assert.equal(plannedQuantity({qty:5,picked:true,pickQty:5}),5);assert.equal(plannedQuantity({qty:5,picked:true,pickQty:3}),3);assert.equal(shippedQuantity({qty:5,shippedQty:3}),3);assert.equal(shippedQuantity({qty:5,picked:true}),5);assert.equal(shippedQuantity({qty:5,picked:false}),0);
});
test('快速連續變更實際數量會依序保存，不會被忙碌狀態略過',async()=>{
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8'),start=html.indexOf('    let cloudActionQueue='),end=html.indexOf("    document.addEventListener('click',e=>{",start),calls=[];
 const context={cloudBusy:false,refreshCloud:async()=>calls.push('refresh'),FuyuanCloud:{notice:()=>{}},Promise};
 vm.runInNewContext(html.slice(start,end),context);
 await Promise.all([context.cloudAction(async()=>{await Promise.resolve();calls.push(1);}),context.cloudAction(async()=>calls.push(2)),context.cloudAction(async()=>calls.push(3))]);assert.deepEqual(calls,[1,'refresh',2,'refresh',3,'refresh']);assert.equal(context.cloudBusy,false);
});
test('出貨頁預設數量五件但不勾選，改三件也不會自動打勾',()=>{
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8'),start=html.indexOf('    function shippingQuantities('),end=html.indexOf('    function returnedQty(',start),target={innerHTML:''};
 const item={id:'p1',name:'商品',qty:5,price:40,pickQty:5,picked:false,unit:'包'},state={orders:[{id:'o1',name:'測試',status:'new',createdAt:'test',items:[item]}]};
 const ctx={state,plannedQuantity,document:{getElementById:()=>target,querySelector:()=>null},attrText:s=>s,itemName:i=>i.name,itemUnit:i=>i.unit,itemPrice:i=>i.price,money:n=>'$'+n,orderLabel:s=>s,sourceLabel:()=>'',sourceClass:()=>'',statusText:()=>''};vm.runInNewContext(html.slice(start,end),ctx);
 ctx.renderShipping();assert.match(target.innerHTML,/max="5"/);assert.match(target.innerHTML,/value="5"/);assert(!target.innerHTML.includes(' checked'));item.pickQty=3;ctx.renderShipping();assert.match(target.innerHTML,/value="3"/);assert(!target.innerHTML.includes(' checked'));item.picked=true;ctx.renderShipping();assert(target.innerHTML.includes(' checked'));assert.equal(ctx.shippingQuantities(state.orders[0])[0].qty,3);item.picked=false;assert.equal(ctx.shippingQuantities(state.orders[0])[0].qty,0);
});

test('未選取數量可保留，舊自動勾選只清除尚未揀貨的訂單',()=>{
 const item={qty:5,pickQty:3,picked:false};assert.equal(plannedQuantity(item),3);assert.equal(selectedQuantity(item),0);assert.equal(selectedQuantity({...item,picked:true}),3);assert.equal(plannedQuantity({qty:5,picked:false}),5);
 const old={status:'new',items:[{qty:5,pickQty:5,picked:true}]};assert.equal(normalizePicking(old).items[0].picked,false);assert.equal(normalizePicking({...old,status:'picking'}).items[0].picked,true);assert.equal(normalizePicking({...old,pickSelectionVersion:1}).items[0].picked,true);
});
