import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {receiptShareGroups} from '../assets/receipt-share.js';
import {accountSummaryMarkup} from '../assets/partner-account-ui.js';
test('歷史圖片補分享含兩天一次揀貨單，不送單、不改購物車，可取消再試',async()=>{
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8'),start=html.indexOf('    async function shareSavedOrder('),end=html.indexOf("    document.getElementById('myOrdersMonth').value",start),button={disabled:false},shared=[],snapshots=[];let cancel=false,placed=0;
 const original={name:'未送出的草稿'},order={id:'FY-test',name:'舊單',createdAt:'2026-11-01T00:00:00Z',status:'shipped',items:[{id:'p1',name:'商品',category:'公司庫存',qty:1,price:100},{id:'p2',name:'兩天商品',category:'兩天一次',qty:2,price:50}]};
 const context={pendingOrder:original,receiptShareGroups,formatOrderTime:()=> '11/01 (日) 08:00',orderLabel:id=>id,File,Blob,product:()=>null,FuyuanCloud:{place:()=>placed++,notice:()=>{}},drawShareCanvas:(items,title,receipt)=>{snapshots.push(receipt);return {toBlob:fn=>fn(new Blob([JSON.stringify({items,title,receipt})],{type:'image/png'}))};},navigator:{canShare:()=>true,share:async payload=>{if(cancel)throw Object.assign(Error('cancel'),{name:'AbortError'});shared.push(payload);}},document:{},setTimeout};
 vm.runInNewContext(html.slice(start,end),context);await context.shareSavedOrder(order,button);assert.equal(placed,0);assert.equal(shared.length,1);assert.equal(shared[0].files.length,2);assert.match(shared[0].files[1].name,/揀貨單/);assert(snapshots.every(r=>r.name==='舊單'&&r.createdAt.includes('(日)')));assert.equal(context.pendingOrder,original);assert.equal(button.disabled,false);
 cancel=true;await context.shareSavedOrder(order,button);assert.equal(button.disabled,false);cancel=false;await context.shareSavedOrder(order,button);assert.equal(shared.length,2);assert.equal(placed,0);
});
test('摘要有未繳款、獎金差額與一萬元電費提醒',()=>{
 const text=accountSummaryMarkup({month:'2026-11',unpaidCount:2,monthUnpaidCount:1,pendingCount:3,bonus:{amountCents:10000000,configured:true,awardCents:0,nextThresholdCents:18000000,remainingCents:8000000,tiers:[{thresholdCents:18000000,rewardCents:200000}],mode:'cumulative',unpricedCount:0},electricity:{targetCents:1000000,paidCents:200000,billedCents:500000,pendingCents:300000,remainingCents:800000,unbilledCents:500000,overpaidCents:0}});
 for(const word of ['2 單','NT$ 80,000','NT$ 10,000','尚需繳 NT$ 8,000','NT$ 2,000','NT$ 3,000','後台標記已收款才扣除','不含租金與電費'])assert(text.includes(word),word);
});


test('每月25日起依台灣日期顯示月底提醒，已繳清與舊月份提示不誤催繳',()=>{
 const data={month:'2026-11',unpaidCount:2,monthUnpaidCount:1,pendingCount:0,bonus:{amountCents:0,configured:false,awardCents:0,nextThresholdCents:null,remainingCents:0,tiers:[],mode:'cumulative',unpricedCount:0},electricity:{targetCents:1000000,paidCents:500000,billedCents:500000,pendingCents:0,remainingCents:500000,unbilledCents:500000,overpaidCents:0}};
 assert(!accountSummaryMarkup(data,{now:'2026-11-24T15:59:00Z'}).includes('月底繳款提醒'));
 const due=accountSummaryMarkup(data,{now:'2026-11-24T16:00:00Z'});assert.match(due,/月底繳款提醒/);assert.match(due,/2 單/);assert.match(due,/NT\$ 5,000/);assert.match(due,/月底前完成繳款/);
 const clear=accountSummaryMarkup({...data,unpaidCount:0,electricity:{...data.electricity,remainingCents:0}},{now:'2026-11-30T00:00:00Z'});assert.match(clear,/月底繳款核對/);assert(!clear.includes('請於月底前完成繳款'));
 const old=accountSummaryMarkup({...data,month:'2026-10'},{now:'2026-11-30T00:00:00Z'});assert.match(old,/請切換至 <b>2026-11/);
});
