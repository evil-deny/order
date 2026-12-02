import {test} from 'node:test';
import assert from 'node:assert/strict';
import {initStockWorkspace} from '../assets/stock-workspace.js';
test('中文組字完成即搜尋，支援名稱、全形編號、Enter與清除，不額外查詢或清掉盤點草稿',async()=>{
 const handlers={},searchField={focus(){},setSelectionRange(){}},root={innerHTML:'',addEventListener:(type,fn)=>handlers[type]=fn,querySelector:selector=>selector==='[data-stock-search]'?searchField:{textContent:''}};let reads=0;
 const products=[{id:'p1',name:'木耳',code:'P1',unit:'斤',physical:10,available:10,reserved:0,revision:1},{id:'p2',name:'麵腸',code:'P2',unit:'包',physical:20,available:20,reserved:0,revision:1}];
 const ui=initStockWorkspace({root,api:async()=>{reads++;return {products};},confirm:async()=>false,notice(){}});await ui.refresh();
 handlers.input({target:{value:'12',dataset:{stockQuantity:'p1'},matches:s=>s==='[data-stock-quantity]'}});
 const input={value:'木耳',selectionStart:2,matches:s=>s==='[data-stock-search]'};
 handlers.input({target:input,isComposing:true});assert(root.innerHTML.includes('<span>P2</span>麵腸'));
 handlers.compositionend({target:input});assert(root.innerHTML.includes('<span>P1</span>木耳'));assert(!root.innerHTML.includes('<span>P2</span>麵腸'));assert(root.innerHTML.includes('value="12"'));
 input.value=' ｐ２ ';handlers.input({target:input,isComposing:false});assert(root.innerHTML.includes('<span>P2</span>麵腸'));assert(!root.innerHTML.includes('<span>P1</span>木耳'));
 input.value='不存在';handlers.keydown({target:input,key:'Enter',isComposing:false,preventDefault(){}});assert(root.innerHTML.includes('沒有符合的公司庫存商品'));
 input.value='';handlers.search({target:input});assert(root.innerHTML.includes('<span>P1</span>木耳'));assert(root.innerHTML.includes('<span>P2</span>麵腸'));assert(root.innerHTML.includes('value="12"'));assert.equal(reads,1);
});

test('盤點與進貨帶入商品版本及單位，取消不寫入，確認後顯示差異與進出核對',async()=>{
 const handlers={},root={innerHTML:'',addEventListener:(type,fn)=>handlers[type]=fn,querySelector:()=>({textContent:''})},calls=[],notices=[];let allow=false;
 const p={id:'p1',name:'商品',code:'P1',unit:'包',physical:10,available:6,reserved:4,revision:2,opening:10,received:0,shipped:0,returned:0,adjusted:0,closing:10,consistent:true};
 const ui=initStockWorkspace({root,api:async(path,method,body)=>{if(!method)return {products:[{...p}],events:[]};calls.push({path,body});assert.equal(body.revision,p.revision);assert.equal(body.unit,'包');p.revision++;if(path.endsWith('/count')){p.adjusted+=body.quantity-p.physical;p.physical=body.quantity;}else{p.received+=body.quantity;p.physical+=body.quantity;}p.available=p.physical-p.reserved;p.closing=p.physical;return {ok:true};},confirm:async()=>allow,notice:text=>notices.push(text)});
 const click=async dataset=>handlers.click({target:{closest:()=>({dataset,hasAttribute:()=>false})}}),input=value=>handlers.input({target:{value,dataset:{stockQuantity:'p1'},matches:selector=>selector==='[data-stock-quantity]'}});
 await ui.refresh();assert.match(root.innerHTML,/待出貨預留/);assert.match(root.innerHTML,/10 \/ 包/);input('12');await click({stockSubmit:'p1'});assert.equal(calls.length,0);allow=true;await click({stockSubmit:'p1'});assert.equal(calls[0].path,'/staff/stock/count');assert.equal(calls[0].body.quantity,12);assert.equal(p.available,8);assert.match(root.innerHTML,/12 \/ 包/);
 await click({stockMode:'receipt'});input('3');await click({stockSubmit:'p1'});assert.equal(calls[1].path,'/staff/stock/receipt');assert.equal(p.physical,15);assert.equal(p.available,11);
 await click({stockMode:'reconcile'});assert.match(root.innerHTML,/期初實存/);assert.match(root.innerHTML,/期末實存/);assert.match(root.innerHTML,/有盤點／庫存調整/);assert.match(root.innerHTML,/15 \/ 包/);
 await click({stockMode:'count'});input('2');await click({stockSubmit:'p1'});assert.equal(calls.length,2);assert(notices.some(n=>n.includes('少於待出貨預留')));
});
