import {shortageItems} from '../assets/fulfillment.js';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {receiptShareGroups} from '../assets/receipt-share.js';
import {accountSummaryMarkup,showPaymentReminder} from '../assets/partner-account-ui.js';
test('歷史圖片補分享含公司庫存與兩天一次揀貨單，不送單、不改購物車，可取消再試',async()=>{
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8'),start=html.indexOf('    async function shareSavedOrder('),end=html.indexOf("    document.getElementById('myOrdersMonth').value",start),button={disabled:false},shared=[],snapshots=[];let cancel=false,placed=0;
 const original={name:'未送出的草稿'},order={id:'FY-test',name:'舊單',createdAt:'2026-11-01T00:00:00Z',status:'shipped',items:[{id:'p1',name:'商品',category:'公司庫存',qty:1,price:100},{id:'p2',name:'兩天商品',category:'兩天一次',qty:2,price:50}]};
 const context={pendingOrder:original,receiptShareGroups,shortageItems,formatOrderTime:()=> '11/01 (日) 08:00',orderLabel:id=>id,File,Blob,product:()=>null,FuyuanCloud:{place:()=>placed++,notice:()=>{}},drawShareCanvas:(items,title,receipt)=>{snapshots.push(receipt);return {toBlob:fn=>fn(new Blob([JSON.stringify({items,title,receipt})],{type:'image/png'}))};},navigator:{canShare:()=>true,share:async payload=>{if(cancel)throw Object.assign(Error('cancel'),{name:'AbortError'});shared.push(payload);}},document:{},setTimeout};
 vm.runInNewContext(html.slice(start,end),context);await context.shareSavedOrder(order,button);assert.equal(placed,0);assert.equal(shared.length,1);assert.equal(shared[0].files.length,3);assert.match(shared[0].files[1].name,/揀貨單/);assert(snapshots.every(r=>r.name==='舊單'&&r.createdAt.includes('(日)')));assert.equal(context.pendingOrder,original);assert.equal(button.disabled,false);
 cancel=true;await context.shareSavedOrder(order,button);assert.equal(button.disabled,false);cancel=false;await context.shareSavedOrder(order,button);assert.equal(shared.length,2);assert.equal(placed,0);
 const short={...order,shortagePolicy:'backorder',items:[{id:'p1',name:'缺貨商品',qty:5,shippedQty:3,price:40,unit:'包',category:'公司庫存'},{id:'p2',name:'齊貨商品',qty:1,shippedQty:1,price:50,unit:'包'}]};await context.shareSavedOrder(short,button,{shortage:true});assert.equal(shared.length,3);assert.equal(shared[2].files.length,1);assert.match(shared[2].files[0].name,/缺貨待補明細/);const png=JSON.parse(await shared[2].files[0].text());assert.equal(png.items.length,1);assert.equal(png.items[0].qty,2);assert.equal(png.items[0].price,40);assert.equal(short.items[0].qty,5);assert.equal(placed,0);
});
test('摘要以圖像進度呈現未繳款、獎金差額及電費餘額，不顯示提示段落',()=>{
 const text=accountSummaryMarkup({month:'2026-11',unpaidCount:2,monthUnpaidCount:1,pendingCount:3,bonus:{amountCents:10000000,configured:true,awardCents:0,nextThresholdCents:18000000,remainingCents:8000000,tiers:[{thresholdCents:18000000,rewardCents:200000}],mode:'cumulative',unpricedCount:0},electricity:{targetCents:1000000,paidCents:200000,billedCents:500000,pendingCents:300000,remainingCents:800000,unbilledCents:500000,overpaidCents:0}});
 for(const word of ['單未繳','NT$ 80,000','NT$ 10,000','尚需繳 NT$ 8,000','NT$ 2,000','距下個獎金還差','<progress','stroke-dasharray="20 100"'])assert(text.includes(word),word);assert(!/<p[ >]/.test(text));assert(!text.includes('account-note'));
});


test('卡片移除月底待繳標籤，超繳圓環不超過100%',()=>{
 const data={month:'2026-11',unpaidCount:2,monthUnpaidCount:1,pendingCount:0,bonus:{amountCents:0,configured:false,awardCents:0,nextThresholdCents:null,remainingCents:0,tiers:[],mode:'cumulative',unpricedCount:0},electricity:{targetCents:1000000,paidCents:500000,billedCents:500000,pendingCents:0,remainingCents:500000,unbilledCents:500000,overpaidCents:0}};
 assert(!accountSummaryMarkup(data,{now:'2026-11-24T15:59:00Z'}).includes('月底待繳'));
 const due=accountSummaryMarkup(data,{now:'2026-11-24T16:00:00Z'});assert(!due.includes('月底待繳'));assert.match(due,/NT\$ 5,000/);assert(!/<p[ >]/.test(due));
 const clear=accountSummaryMarkup({...data,unpaidCount:0,electricity:{...data.electricity,paidCents:1200000,remainingCents:0,overpaidCents:200000}},{now:'2026-11-30T00:00:00Z'});assert(!clear.includes('月底待繳'));assert.match(clear,/已繳清/);assert.match(clear,/stroke-dasharray="100 100"/);assert.match(clear,/超繳/);
 const old=accountSummaryMarkup({...data,month:'2026-10'},{now:'2026-11-30T00:00:00Z'});assert(!old.includes('月底待繳'));
});


test('25日起至月底每日可確認一次俏皮提醒，台灣日期、帳號及已繳清隔離',()=>{
 const values=new Map([['fuyuan-partner-google-grant-v1',JSON.stringify({email:'a@example.test'})]]),storage={getItem:key=>values.get(key),setItem:(key,value)=>values.set(key,value)};let active=null,shown=0;
 const create=()=>({children:[],events:{},setAttribute(){},append(...children){this.children.push(...children);},addEventListener(type,fn){this.events[type]=fn;},showModal(){shown++;active=this;},close(){active=null;this.events.close?.();},remove(){},focus(){}});
 const document={querySelector:()=>active,createElement:create,body:{append(){}}},data={month:'2026-11',unpaidCount:1,electricity:{remainingCents:500000}};
 const show=now=>showPaymentReminder(data,{now,storage,document});
 show('2026-11-24T15:59:59Z');assert.equal(shown,0);
 for(let day=25;day<=30;day++){const now=`2026-11-${day}T00:00:00Z`;show(now);assert(active);assert.equal(active.children[1].textContent,`今天 ${day} 號啦～`);assert.match(active.children[2].textContent,/該繳錢囉/);assert.equal(active.children.at(-1).textContent,'我知道了');const count=shown;show(now);assert.equal(shown,count);active.children.at(-1).onclick();show(now);assert.equal(shown,count);}
 values.set('fuyuan-partner-google-grant-v1',JSON.stringify({email:'b@example.test'}));show('2026-11-30T00:00:00Z');assert(active);active.children.at(-1).onclick();
 showPaymentReminder({...data,unpaidCount:0,electricity:{remainingCents:0}},{now:'2026-11-25T00:00:00Z',storage,document});assert.equal(active,null);
 showPaymentReminder({...data,month:'2026-10'},{now:'2026-11-25T00:00:00Z',storage,document});assert.equal(active,null);
 show('2026-12-01T00:00:00Z');assert.equal(active,null);
});


test('31號仍提醒，短月份最後一天也提醒，次月1號不提醒',()=>{
 let active=null,count=0;const values=new Map(),storage={getItem:key=>values.get(key),setItem:(key,value)=>values.set(key,value)},create=()=>({children:[],events:{},setAttribute(){},append(...c){this.children.push(...c);},addEventListener(t,f){this.events[t]=f;},showModal(){active=this;count++;},close(){active=null;this.events.close?.();},remove(){},focus(){}}),document={querySelector:()=>active,createElement:create,body:{append(){}}};
 for(const date of ['2026-12-31','2027-02-28','2028-02-29']){showPaymentReminder({month:date.slice(0,7),unpaidCount:1,electricity:{remainingCents:0}},{now:date+'T00:00:00+08:00',storage,document});assert(active);assert.match(active.children[1].textContent,new RegExp(Number(date.slice(8))+' 號'));active.children.at(-1).onclick();}
 assert.equal(count,3);showPaymentReminder({month:'2027-01',unpaidCount:1,electricity:{remainingCents:0}},{now:'2027-01-01T00:00:00+08:00',storage,document});assert.equal(active,null);
});


test('補貨卡片底部顯示全勤，累計獎金相加且門檻進度不混入全勤',()=>{
 const data={month:'2026-11',unpaidCount:0,monthUnpaidCount:0,pendingCount:0,bonus:{amountCents:18000000,configured:true,awardCents:200000,attendance:{awardCents:200000,workDays:30,status:'符合全勤'},nextThresholdCents:30000000,remainingCents:12000000,tiers:[{thresholdCents:18000000,rewardCents:200000}],mode:'cumulative',unpricedCount:0},electricity:{targetCents:1000000,paidCents:0,remainingCents:1000000,overpaidCents:0}};
 const html=accountSummaryMarkup(data);assert.match(html,/累計獎金<\/span><b>NT\$ 4,000/);assert.match(html,/全勤獎金/);assert.match(html,/30 \/ 22 天 · 符合全勤/);assert.match(html,/NT\$ 120,000/);assert(html.indexOf('account-attendance')>html.indexOf('account-milestones'));
 const clear=accountSummaryMarkup({...data,bonus:{...data.bonus,attendance:{awardCents:0,workDays:20,status:'未符合全勤'}}});assert.match(clear,/累計獎金<\/span><b>NT\$ 2,000/);
});


test('員工補貨卡清楚列出原始叫貨、退貨扣除與淨額，達標進度使用扣除後金額',()=>{
 const html=accountSummaryMarkup({month:'2026-11',unpaidCount:0,monthUnpaidCount:0,pendingCount:0,bonus:{grossCents:18000000,returnCents:180000,amountCents:17820000,configured:true,awardCents:0,remainingCents:180000,nextThresholdCents:18000000,tiers:[{thresholdCents:18000000,rewardCents:200000}],mode:'cumulative',unpricedCount:0},electricity:{targetCents:1000000,paidCents:0,remainingCents:1000000}});
 assert.match(html,/原始商品叫貨額<\/span><b>NT\$ 180,000/);assert.match(html,/退貨扣除額<\/span><b>− NT\$ 1,800/);assert.match(html,/扣除後累計<\/span><b>NT\$ 178,200/);assert.match(html,/<progress value="17820000" max="18000000"/);assert(!html.includes('class="achieved"'));assert(!/<p[ >]/.test(html));
});
