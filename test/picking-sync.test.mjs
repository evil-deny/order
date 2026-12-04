import {test} from 'node:test';
import assert from 'node:assert/strict';
const tick=()=>new Promise(resolve=>setImmediate(resolve));
import {createPickingSync} from '../assets/picking-sync.js';

function setup(){
 let order={id:'o1',revision:1,status:'new',items:[{id:'p1',qty:5,pickQty:5,picked:false},{id:'p2',qty:3,pickQty:3,picked:false}]},queue=Promise.resolve(),rollbacks=0;
 const requests=[],statuses=[],options=[];
 const enqueue=(action,config)=>{options.push(config);queue=queue.catch(()=>{}).then(action);return queue;};
 const sync=createPickingSync({getOrder:()=>order,setOrder:next=>order=next,send:(id,body)=>new Promise((resolve,reject)=>requests.push({id,body,resolve,reject})),enqueue,onRollback:()=>rollbacks++,onStatus:(count,error)=>statuses.push({count,error})});
 const saved=(revision,p1,p2=false)=>({id:'o1',revision,status:p1||p2?'picking':'new',items:[{id:'p1',qty:5,pickQty:5,picked:p1},{id:'p2',qty:3,pickQty:3,picked:p2}]});
 return {sync,requests,statuses,options,enqueue,saved,get order(){return order;},get rollbacks(){return rollbacks;}};
}
test('快速勾選取消再勾選立即反映，逐筆保存時使用最新版本且不閃回舊狀態',async()=>{
 const s=setup(),a=s.sync.change('o1','p1',5,true),b=s.sync.change('o1','p1',5,false),c=s.sync.change('o1','p1',5,true);
 assert.equal(s.order.items[0].picked,true);await tick();assert.equal(s.requests.length,1);
 s.requests[0].resolve(s.saved(2,true));await a;await tick();assert.equal(s.order.items[0].picked,true);assert.equal(s.requests[1].body.revision,2);
 s.requests[1].resolve(s.saved(3,false));await b;await tick();assert.equal(s.order.items[0].picked,true);assert.equal(s.requests[2].body.revision,3);
 const complete=s.enqueue(async()=>s.order.revision);s.requests[2].resolve(s.saved(4,true));await c;assert.equal(await complete,4);assert.equal(s.order.items[0].picked,true);assert.equal(s.statuses.at(-1).count,0);assert(s.options.slice(0,3).every(o=>o.refresh===false));
 const stale=s.sync.merge(s.saved(2,false));assert.equal(stale.revision,4);assert.equal(stale.items[0].picked,true);
});
test('不同品項的未儲存勾選不被另一筆回傳或背景更新覆蓋',async()=>{
 const s=setup(),a=s.sync.change('o1','p1',5,true),b=s.sync.change('o1','p2',3,true);await tick();
 assert(s.order.items.every(i=>i.picked));assert(s.sync.merge(s.saved(1,false)).items.every(i=>i.picked));
 s.requests[0].resolve(s.saved(2,true,false));await a;await tick();assert(s.order.items.every(i=>i.picked));assert.equal(s.requests[1].body.revision,2);
 s.requests[1].resolve(s.saved(3,true,true));await b;assert(s.order.items.every(i=>i.picked));
});
test('儲存失敗還原已確認狀態並顯示錯誤，重新點選仍能保存',async()=>{
 const s=setup(),failed=s.sync.change('o1','p1',5,true);await tick();assert.equal(s.order.items[0].picked,true);
 s.requests[0].reject(Error('連線失敗'));await assert.rejects(failed,/連線失敗/);assert.equal(s.order.items[0].picked,false);assert.equal(s.rollbacks,1);assert.equal(s.statuses.at(-1).error.message,'連線失敗');
 const retry=s.sync.change('o1','p1',5,true);await tick();await tick();assert.equal(s.requests[1].body.revision,1);s.requests[1].resolve(s.saved(2,true));await retry;assert.equal(s.order.items[0].picked,true);assert.equal(s.statuses.at(-1).error,undefined);
});
