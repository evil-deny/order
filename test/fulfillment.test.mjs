import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {buildShippingBatches,allocateShippingBatch} from '../assets/shipping-batches.js';
import {orderDay,orderPersonKey} from '../assets/order-groups.js';
import {groupedOrderMarkup} from '../assets/daily-group-view.js';
import {formatOrderTime} from '../assets/receipt-share.js';
import {readFileSync} from 'node:fs';
import {plannedQuantity,shippedQuantity,selectedQuantity,normalizePicking,shortageItems,shortageQuantity,shippingDisplayItems,shippingGroupKey,shippingGroupLabel,hasConfirmedShipment,isDailySupply,canStaffReturn,staffReturnQuantity,returnWindow} from '../assets/fulfillment.js';
test('缺貨待補獨立分頁，與出貨處理分開且保留姓名搜尋',()=>{
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8'),fields=Object.fromEntries(['shippingOrders','shippingSourceFilters','shippingDayTools','shippingSearchTools','shippingShortageOrders','shippingSaveStatus','stockWorkspace'].map(id=>[id,{hidden:false}])),calls=[];
 assert.match(html,/data-shipping-section="shortages"[^>]*>缺貨待補<\/button>/);assert.match(html,/#shippingSearchTools\[hidden\][^{]+\{display:none!important\}/);
 const context={shippingGroupKey,buildShippingBatches,allocateShippingBatch,orderDay,orderPersonKey,groupedOrderMarkup,staffReturnQuantity,returnWindow,shippingSection:'orders',document:{querySelectorAll:()=>[],getElementById:id=>fields[id],querySelectorAll:()=>[]},stockWorkspaceUi:{refresh:()=>calls.push('inventory')},renderShipping:()=>calls.push('orders'),renderShortagePage:()=>calls.push('shortages')};
 const start=html.indexOf('    function setShippingSection(');vm.runInNewContext(html.slice(start,html.indexOf("    document.addEventListener('click',event=>",start)),context);
 context.setShippingSection('shortages');assert.equal(fields.shippingOrders.hidden,true);assert.equal(fields.shippingShortageOrders.hidden,false);assert.equal(fields.stockWorkspace.hidden,true);assert.equal(fields.shippingSearchTools.hidden,false);assert.equal(fields.shippingSaveStatus.hidden,true);assert.equal(fields.shippingSourceFilters.hidden,true);
 context.setShippingSection('inventory');assert.equal(fields.shippingShortageOrders.hidden,true);assert.equal(fields.shippingSearchTools.hidden,true);
 context.setShippingSection('orders');assert.equal(fields.shippingOrders.hidden,false);assert.equal(fields.shippingShortageOrders.hidden,true);assert.equal(fields.shippingSearchTools.hidden,false);assert.equal(fields.shippingSaveStatus.hidden,false);assert.equal(fields.shippingSourceFilters.hidden,false);assert.deepEqual(calls,['shortages','inventory','orders']);
});
test('同一原訂單產生公司庫存與兩天一次兩張獨立出貨卡，已完成組別不再顯示',()=>{
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8'),target={innerHTML:''},search={value:''},items=[{id:'company-cold',name:'公司冷藏',category:'公司庫存',storage:'冷藏',qty:2,unit:'包',picked:true},{id:'company-dry',name:'公司乾貨',category:'公司庫存',storage:'乾貨',qty:3,unit:'包',picked:true},{id:'two',name:'兩天商品',category:'兩天一次',storage:'冷凍',qty:4,unit:'包',picked:true}],order={id:'one',name:'測試員工',status:'picking',createdAtISO:'2026-12-04T06:57:00Z',createdAt:'today',items};
 const context={shippingGroupKey,buildShippingBatches,allocateShippingBatch,orderDay,orderPersonKey,groupedOrderMarkup,staffReturnQuantity,returnWindow,state:{orders:[order]},shortageItems,plannedQuantity,shippingDisplayItems,shippingGroupKey,shippingGroupLabel,hasConfirmedShipment,isDailySupply,canStaffReturn,product:()=>null,document:{querySelectorAll:()=>[],getElementById:id=>id==='shippingEmployeeSearch'?search:target,querySelector:()=>null},attrText:String,itemName:i=>i.name,itemUnit:i=>i.unit,money:String,orderLabel:String,formatOrderTime,sourceLabel:()=>'',sourceClass:()=>'',statusText:()=>''};
 const start=html.indexOf('    function shippingQuantities(');vm.runInNewContext(html.slice(start,html.indexOf('    function returnedQty(',start)),context);context.renderShipping();assert.equal((target.innerHTML.match(/class="order-card shipping-batch-card"/g)||[]).length,1);assert.match(target.innerHTML,/data-ship-group="company"/);assert(!target.innerHTML.includes('乾貨單'));assert.match(target.innerHTML,/完成公司庫存出貨/);context.setShippingSourceFilter('two-day');assert.match(target.innerHTML,/完成兩天一次出貨/);context.setShippingSourceFilter('company');assert.match(target.innerHTML,/訂單編號 one<\/span><span>12\/04 \(五\) 14:57<\/span>/);
 assert.deepEqual(Array.from(context.shippingQuantities(order,'company'),i=>i.id),['company-cold','company-dry']);assert.deepEqual(Array.from(context.shippingQuantities(order,'two-day'),i=>i.id),['two']);
 items[0].shipmentConfirmedAt='now';items[1].shipmentConfirmedAt='now';context.renderShipping();assert(!target.innerHTML.includes('data-ship-group="company"'));context.setShippingSourceFilter('two-day');assert(target.innerHTML.includes('data-ship-group="two-day"'));assert(!target.innerHTML.includes('公司冷藏'));
});
test('每日叫貨不需出貨勾選；員工退貨只列仍可退的麵腸並保留原索引',()=>{
 const daily={id:'daily',name:'白豆腐',category:'每日叫貨',qty:2,unit:'板',price:210},noodle={id:'noodle',name:'麵腸5斤',qty:3,shippedQty:3,unit:'5斤',price:180},other={id:'other',name:'肥腸',qty:2,shippedQty:2,unit:'包',price:40};
 assert.equal(shippingDisplayItems({items:[daily]}).length,0);assert.equal(shippingDisplayItems({items:[daily,other]}).length,1);
 assert.equal(canStaffReturn(noodle),true);assert.equal(canStaffReturn({...noodle,name:'切片麵腸5斤'}),true);assert.equal(canStaffReturn(other),false);assert.equal(canStaffReturn(daily),false);assert.equal(canStaffReturn({...noodle,custom:true}),false);
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8'),target={innerHTML:''},orders=[{id:'mixed',name:'混合單',status:'shipped',shippedAt:new Date().toISOString(),items:[other,noodle,daily],returns:[{id:'noodle',qty:1}]},{id:'no-noodles',name:'只有其他商品',status:'shipped',items:[other],returns:[]}];
 const context={shippingGroupKey,buildShippingBatches,allocateShippingBatch,orderDay,orderPersonKey,groupedOrderMarkup,staffReturnQuantity,returnWindow,state:{orders},canStaffReturn,hasConfirmedShipment,shippedQty:shippedQuantity,returnedQty:(o,i)=>o.returns.filter(r=>r.id===i.id).reduce((s,r)=>s+r.qty,0),document:{querySelectorAll:()=>[],getElementById:()=>target},attrText:String,itemName:i=>i.name,itemUnit:i=>i.unit,orderLabel:String,sourceLabel:()=>'',sourceClass:()=>'',formatOrderTime:String};
 vm.runInNewContext(html.slice(html.indexOf('    function renderReturns(){'),html.indexOf('    function renderInventory(){')),context);context.renderReturns();
 assert(target.innerHTML.includes('麵腸5斤'));assert(!target.innerHTML.includes('data-return-check="mixed" data-index="0"'));assert(!target.innerHTML.includes('data-return-check="mixed" data-index="2"'));assert(!target.innerHTML.includes('只有其他商品'));assert.match(target.innerHTML,/data-index="1"/);assert.match(target.innerHTML,/max="2"/);
 orders[0].returns.push({id:'noodle',qty:2});context.renderReturns();assert(!target.innerHTML.includes('data-complete-return='));
 const start=html.indexOf('    function shippingQuantities(');context.isDailySupply=isDailySupply;vm.runInNewContext(html.slice(start,html.indexOf('    function renderShipping(){',start)),context);assert.equal(context.shippingQuantities({items:[daily]})[0].qty,2);
});
test('預設、部分出貨及舊版訂單數量相容',()=>{
 assert.equal(plannedQuantity({qty:5,picked:true,pickQty:5}),5);assert.equal(plannedQuantity({qty:5,picked:true,pickQty:3}),3);assert.equal(shippedQuantity({qty:5,shippedQty:3}),3);assert.equal(shippedQuantity({qty:5,picked:true}),5);assert.equal(shippedQuantity({qty:5,picked:false}),0);
});
test('出貨超量即顯示訂購上限與目前輸入，阻止送出，修正後清除錯誤',()=>{
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8'),start=html.indexOf('    function shippingQuantities('),end=html.indexOf('    function renderShipping(){',start);
 const item={id:'p1',name:'麵腸',qty:5,unit:'5斤',picked:true},error={hidden:true,textContent:''},attrs={},field={value:'6',setCustomValidity(v){this.message=v;},setAttribute(k,v){attrs[k]=v;},closest:()=>({querySelector:()=>error}),focus(){this.focused=true;},reportValidity(){this.reported=true;}};
 const context={shippingGroupKey,buildShippingBatches,allocateShippingBatch,orderDay,orderPersonKey,groupedOrderMarkup,staffReturnQuantity,returnWindow,isDailySupply,plannedQuantity,document:{querySelector:selector=>selector.includes('data-pick=')?{checked:true}:field}};
 vm.runInNewContext(html.slice(start,end),context);
 let message=context.showShippingQuantityError(field,item);assert.match(message,/出貨數量超過訂購數量/);assert.match(message,/最多只能出貨 5 \/ 5斤/);assert.match(message,/目前輸入 6 \/ 5斤/);assert.equal(error.hidden,false);assert.equal(error.textContent,message);assert.equal(attrs['aria-invalid'],'true');
 assert.throws(()=>context.shippingQuantities({id:'o1',items:[item]}),/出貨數量超過訂購數量/);assert(field.focused);assert(field.reported);
 field.value='5';assert.equal(context.showShippingQuantityError(field,item),'');assert.equal(error.hidden,true);assert.equal(field.message,'');assert.equal(attrs['aria-invalid'],'false');assert.equal(context.shippingQuantities({id:'o1',items:[item]})[0].qty,5);
 for(const raw of ['',-1,1.5])assert.match(context.shippingQuantityError(item,raw),/請輸入 0 至 5 的整數/);
 assert.equal(context.shippingQuantityError(item,'0'),'');
});
test('快速連續變更實際數量會依序保存，不會被忙碌狀態略過',async()=>{
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8'),start=html.indexOf('    let cloudActionQueue='),end=html.indexOf('    pickingSync=createPickingSync(',start),calls=[];
 const context={shippingGroupKey,buildShippingBatches,allocateShippingBatch,orderDay,orderPersonKey,groupedOrderMarkup,staffReturnQuantity,returnWindow,cloudBusy:false,refreshCloud:async()=>calls.push('refresh'),FuyuanCloud:{notice:()=>{}},Promise};
 vm.runInNewContext(html.slice(start,end),context);
 await Promise.all([context.cloudAction(async()=>{await Promise.resolve();calls.push(1);}),context.cloudAction(async()=>calls.push(2)),context.cloudAction(async()=>calls.push(3))]);assert.deepEqual(calls,[1,'refresh',2,'refresh',3,'refresh']);assert.equal(context.cloudBusy,false);
});
test('出貨頁預設數量五件但不勾選，改三件也不會自動打勾',()=>{
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8'),start=html.indexOf('    function shippingQuantities('),end=html.indexOf('    function returnedQty(',start),target={innerHTML:''};
 const item={id:'p1',name:'商品',qty:5,price:40,pickQty:5,picked:false,unit:'包'},state={orders:[{id:'o1',name:'測試',status:'new',createdAt:'test',items:[item]}]};
 const ctx={shippingGroupKey,buildShippingBatches,allocateShippingBatch,orderDay,orderPersonKey,groupedOrderMarkup,staffReturnQuantity,returnWindow,state,plannedQuantity,shortageItems,shippingDisplayItems,shippingGroupKey,shippingGroupLabel,hasConfirmedShipment,isDailySupply,canStaffReturn,product:()=>null,document:{querySelectorAll:()=>[],getElementById:()=>target,querySelector:()=>null},attrText:s=>s,itemName:i=>i.name,itemUnit:i=>i.unit,itemPrice:i=>i.price,money:n=>'$'+n,orderLabel:s=>s,sourceLabel:()=>'',sourceClass:()=>'',statusText:()=>''};vm.runInNewContext(html.slice(start,end),ctx);
 ctx.renderShipping();assert.match(target.innerHTML,/max="5"/);assert.match(target.innerHTML,/value="5"/);assert(!target.innerHTML.includes(' checked'));item.pickQty=3;ctx.renderShipping();assert.match(target.innerHTML,/value="3"/);assert(!target.innerHTML.includes(' checked'));item.picked=true;ctx.renderShipping();assert(target.innerHTML.includes(' checked'));assert.equal(ctx.shippingQuantities(state.orders[0])[0].qty,3);item.picked=false;assert.equal(ctx.shippingQuantities(state.orders[0])[0].qty,0);
});

test('未選取數量可保留，舊自動勾選只清除尚未揀貨的訂單',()=>{
 const item={qty:5,pickQty:3,picked:false};assert.equal(plannedQuantity(item),3);assert.equal(selectedQuantity(item),0);assert.equal(selectedQuantity({...item,picked:true}),3);assert.equal(plannedQuantity({qty:5,picked:false}),5);
 const old={status:'new',items:[{qty:5,pickQty:5,picked:true}]};assert.equal(normalizePicking(old).items[0].picked,false);assert.equal(normalizePicking({...old,status:'picking'}).items[0].picked,true);assert.equal(normalizePicking({...old,pickSelectionVersion:1}).items[0].picked,true);
});


test('出貨後缺貨卡片列出差量、分享與補齊按鈕，補齊後移除待補卡片',()=>{
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8'),start=html.indexOf('    function shippingQuantities('),end=html.indexOf('    function returnedQty(',start),target={innerHTML:''},o={id:'missing-order',name:'甲',note:'分開裝',status:'shipped',shortagePolicy:'backorder',createdAt:'2026-12-01T00:00:00Z',items:[{id:'p1',name:'商品',qty:5,shippedQty:3,price:40,unit:'包'}]},state={orders:[o]};
 const ctx={shippingGroupKey,buildShippingBatches,allocateShippingBatch,orderDay,orderPersonKey,groupedOrderMarkup,staffReturnQuantity,returnWindow,state,shortageItems,plannedQuantity,shippingDisplayItems,shippingGroupKey,shippingGroupLabel,hasConfirmedShipment,isDailySupply,canStaffReturn,product:()=>null,document:{querySelectorAll:()=>[],getElementById:()=>target},attrText:String,itemName:i=>i.name,itemUnit:i=>i.unit,money:String,orderLabel:String,formatOrderTime:String,sourceLabel:()=>'',sourceClass:()=>'',statusText:()=>''};vm.runInNewContext(html.slice(start,end),ctx);ctx.renderShipping();assert(!target.innerHTML.includes('缺貨待補'));ctx.renderShortagePage();assert.match(target.innerHTML,/缺 <b>2<\/b> \/ 包/);assert.match(target.innerHTML,/data-share-shortage="missing-order"/);assert.match(target.innerHTML,/data-complete-shortage="missing-order"/);assert.match(target.innerHTML,/分開裝/);o.items[0].shippedQty=5;ctx.renderShortagePage();assert(!target.innerHTML.includes('data-complete-shortage='));
});


test('出貨按冷藏冷凍乾貨排序並保留來源，費用不列入實體出貨',()=>{
 const o={items:[{id:'dry',name:'乾貨',qty:1,category:'公司庫存',storage:'乾貨'},{id:'frozen',name:'冷凍',qty:1,category:'兩天一次',storage:'冷凍'},{id:'cold',name:'冷藏',qty:1,category:'公司庫存',storage:'冷藏'},{id:'fee-rent',qty:1,category:'額外費用'},{id:'fee-electricity',qty:1,category:'額外費用'}]};
 const sorted=shippingDisplayItems(o);assert.deepEqual(sorted.map(i=>i.id),['cold','frozen','dry']);assert.equal(sorted[1].category,'兩天一次');assert.equal(o.items[0].id,'dry');assert.equal(shippingDisplayItems({items:[{id:'old',qty:1}]},()=>({storage:'冷藏',category:'公司庫存'}))[0].storage,'冷藏');
});
test('員工姓名搜尋同時篩選待出貨與待補訂單，分類分區且勾選整列有狀態',()=>{
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8'),search={value:''},target={innerHTML:''};
 const company={id:'company',name:'公司商品',category:'公司庫存',storage:'乾貨',qty:2,unit:'包',pickQty:2,picked:true},two={id:'two',name:'兩天商品',category:'兩天一次',storage:'冷藏',qty:3,unit:'包',picked:false};
 const context={shippingGroupKey,buildShippingBatches,allocateShippingBatch,orderDay,orderPersonKey,groupedOrderMarkup,staffReturnQuantity,returnWindow,state:{orders:[{id:'one',name:'王小明',status:'picking',createdAt:'today',items:[two,company]},{id:'two',name:'李小華',status:'new',createdAt:'today',items:[two]},{id:'short',name:'王小明',status:'shipped',shortagePolicy:'backorder',items:[{...company,shippedQty:1}]}]},shortageItems,plannedQuantity,shippingDisplayItems,shippingGroupKey,shippingGroupLabel,hasConfirmedShipment,isDailySupply,canStaffReturn,product:()=>null,document:{querySelectorAll:()=>[],getElementById:id=>id==='shippingEmployeeSearch'?search:target},attrText:String,itemName:i=>i.name,itemUnit:i=>i.unit,money:String,orderLabel:String,formatOrderTime:String,sourceLabel:()=>'',sourceClass:()=>'',statusText:()=>''};
 const start=html.indexOf('    function shippingQuantities(');vm.runInNewContext(html.slice(start,html.indexOf('    function returnedQty(',start)),context);
 search.value=' 小明 ';context.renderShipping();assert(target.innerHTML.includes('王小明'));assert(!target.innerHTML.includes('李小華'));assert(!target.innerHTML.includes('缺貨待補'));assert(target.innerHTML.includes('ship-item is-picked'));assert(target.innerHTML.includes('已確認出貨'));
 context.renderShortagePage();assert(target.innerHTML.includes('缺貨待補'));const groups=context.shippingGroups(context.state.orders[0]);assert.equal(groups[0][0],'公司庫存');assert.equal(groups[1][0],'兩天一次');assert.equal(groups[0][1][0].id,'company');assert.equal(groups[1][1][0].id,'two');
 search.value='李小華';context.setShippingSourceFilter('two-day');assert(!target.innerHTML.includes('王小明'));assert(!target.innerHTML.includes('缺貨待補'));assert(target.innerHTML.includes('待確認'));
 search.value='';context.renderShipping();assert(target.innerHTML.includes('王小明'));assert(target.innerHTML.includes('李小華'));
 const check={checked:true},label={textContent:''},classes=new Map(),row={querySelector:s=>s==='[data-pick]'?check:label,classList:{toggle:(name,on)=>classes.set(name,on)}},field={value:'2',closest:()=>row};
 context.paintShippingRow(field,company);assert.equal(classes.get('is-picked'),true);assert.equal(label.textContent,'已確認出貨');field.value='0';context.paintShippingRow(field,company);assert.equal(classes.get('is-picked'),false);field.value='3';context.paintShippingRow(field,company);assert.equal(classes.get('is-picked'),false);assert.equal(label.textContent,'待確認');
});


test('出貨分類篩選與員工搜尋可交叉使用，切換不改勾選或數量',()=>{
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8'),target={innerHTML:''},search={value:''},buttons=['company','two-day','spicy-tofu'].map(source=>({dataset:{shippingSource:source},classList:{toggle(name,value){this.active=value;}},setAttribute(name,value){this[name]=value;}}));
 const company={id:'c',name:'公司商品',category:'公司庫存',qty:2,pickQty:1,picked:true,unit:'包'},two={id:'t',name:'兩天商品',category:'兩天一次',qty:3,picked:false,unit:'包'},orders=[{id:'one',name:'王小明',status:'picking',items:[company,two]},{id:'two',name:'李小華',status:'new',items:[two]}],before=JSON.stringify(orders);
 const context={shippingGroupKey,buildShippingBatches,allocateShippingBatch,orderDay,orderPersonKey,groupedOrderMarkup,staffReturnQuantity,returnWindow,state:{orders},plannedQuantity,shortageItems,shippingDisplayItems,shippingGroupKey,shippingGroupLabel,product:()=>null,document:{querySelectorAll:()=>[],getElementById:id=>id==='shippingEmployeeSearch'?search:target,querySelectorAll:()=>buttons},attrText:String,itemName:i=>i.name,itemUnit:i=>i.unit,orderLabel:String};
 const start=html.indexOf('    function shippingQuantities(');vm.runInNewContext(html.slice(start,html.indexOf('    function returnedQty(',start)),context);
 assert.match(html,/aria-label="篩選出貨分類"/);context.setShippingSourceFilter('company');assert.match(target.innerHTML,/公司商品/);assert(!target.innerHTML.includes('兩天商品'));assert.equal(buttons[0]['aria-pressed'],'true');
 context.setShippingSourceFilter('two-day');assert(!target.innerHTML.includes('公司商品'));assert.match(target.innerHTML,/李小華/);search.value='王小明';context.renderShipping();assert.match(target.innerHTML,/王小明/);assert(!target.innerHTML.includes('李小華'));assert(!target.innerHTML.includes('公司商品'));
 context.setShippingSourceFilter('company');assert.match(target.innerHTML,/公司商品/);assert(!target.innerHTML.includes('兩天商品'));assert(!target.innerHTML.includes('李小華'));search.value='不存在';context.renderShipping();assert.match(target.innerHTML,/沒有符合的待出貨分單/);assert.equal(JSON.stringify(orders),before);
});


test('退貨顯示扣除既有退貨後的上限，超量即提示並阻止送出而不更改數量',()=>{
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8'),item={id:'noodle',name:'麵腸',qty:8,shippedQty:5,unit:'包'},order={id:'return-order',name:'員工',status:'returned',shippedAt:new Date().toISOString(),returnedAt:'2026-12-04T01:00:00Z',items:[item],returns:[{...item,qty:2}]},target={innerHTML:''},error={hidden:true,textContent:''},field={value:'4',setCustomValidity(message){this.validation=message;},setAttribute(key,value){this[key]=value;},closest:()=>({querySelector:()=>error}),focus(){this.focused=true;},reportValidity(){this.reported=true;}};
 const context={shippingGroupKey,buildShippingBatches,allocateShippingBatch,orderDay,orderPersonKey,groupedOrderMarkup,staffReturnQuantity,returnWindow,state:{orders:[order]},hasConfirmedShipment,canStaffReturn,shippedQty:shippedQuantity,attrText:String,itemUnit:i=>i.unit,itemName:i=>i.name,orderLabel:String,sourceClass:()=>'',sourceLabel:()=>'',formatOrderTime:String,document:{querySelectorAll:()=>[],getElementById:()=>target,querySelectorAll:()=>[{dataset:{index:'0'}}],querySelector:()=>field}};
 const start=html.indexOf('    function returnedQty(');vm.runInNewContext(html.slice(start,html.indexOf('    function renderInventory(',start)),context);context.renderReturns();assert.match(target.innerHTML,/剩餘可退：3 \/ 包/);assert.match(target.innerHTML,/max="3"/);assert.match(target.innerHTML,/>完成退貨<\/button>/);assert(!target.innerHTML.includes('已有退貨紀錄'));assert(!target.innerHTML.includes('完成退貨並回補庫存'));
 assert.throws(()=>context.returnQuantities(order),/最多可退 3 \/ 包/);assert.equal(field.value,'4');assert.equal(error.hidden,false);assert.equal(field['aria-invalid'],'true');assert(field.focused&&field.reported);assert.match(error.textContent,/目前輸入 4 \/ 包/);
 for(const value of ['',0,-1,1.5])assert.match(context.returnQuantityError(order,item,value),/請輸入 1 至 3/);
 field.value='3';assert.equal(context.returnQuantities(order)[0].qty,3);assert.equal(error.hidden,true);assert.equal(field.validation,'');assert.equal(field['aria-invalid'],'false');assert.equal(order.returns.length,1);
 order.returns.push({...item,qty:3});context.renderReturns();assert(!target.innerHTML.includes('data-complete-return='));
});
