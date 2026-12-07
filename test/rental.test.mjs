import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {EXTRA_FEES,RENT_LOCATIONS,extraFeeItems,requireRentalDetails,rentalItemName,validateExtraFee,rentalDateLabel,optionalRentAmount} from '../assets/extra-fees.js';
import {RENT_OPTIONS,rentalChoice} from '../assets/extra-fees.js';
test('明細及分享圖片的租金名稱帶星期，已儲存與舊名稱皆支援且不重複添加',()=>{
 const rental={name:'龍潭',date:'2026-12-18'},item={id:'fee-rent',name:'租金位子',rental,price:2600,qty:1};
 const expected='租金位子（龍潭 · 2026-12-18（星期五））';assert.equal(rentalItemName(item),expected);
 assert.equal(rentalItemName({...item,name:'租金位子（龍潭 · 2026-12-18）'}),expected);
 assert.equal(rentalItemName({...item,rental:undefined,name:'租金位子（龍潭 · 2026-12-18）'}),expected);
 assert.equal(rentalItemName({...item,rental:undefined,name:expected}),expected);
 assert.equal(rentalItemName({...item,id:'fee-rent-2',name:'租金位子（二）'}),'租金位子（二）（龍潭 · 2026-12-18（星期五））');
 assert.equal(rentalItemName({id:'p1',name:'商品 2026-12-18'}),'商品 2026-12-18');assert.equal(item.price,2600);
});
test('租用日期顯示正確星期，兩格日期未選時不帶入日期',()=>{
 assert.equal(rentalDateLabel('2026-12-02'),'2026-12-02（星期三）');assert.equal(rentalDateLabel('2026-12-05'),'2026-12-05（星期六）');assert.equal(rentalDateLabel('2026-12-06'),'2026-12-06（星期日）');assert.equal(rentalDateLabel(''),'');assert.equal(rentalDateLabel('2026-02-30'),'');
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8'),start=html.indexOf('    function renderRentalBlock('),end=html.indexOf('    function selectRental(',start),feeAmounts={rent:'2600',rentName:'景美（平日）',rentDate:'',rent2:'2700',rent2Name:'竹北',rent2Date:'2026-12-06'};
 const context={feeAmounts,RENT_OPTIONS,attrText:String,rentalDateLabel};vm.runInNewContext(html.slice(start,end),context);
 assert.match(context.renderRentalBlock('rent'),/data-rent-detail="rentDate" value="" required/);assert.match(context.renderRentalBlock('rent2'),/2026-12-06（星期日）/);assert(!html.includes('defaultRentalDate('));
});
test('固定租金選單去重，平假日獨立金額且兩個位子各自帶價，日期留空供自行選擇',()=>{
 const expected={'景美（平日）':2600,'景美（假日）':2800,'竹北':2700,'木柵（平日）':3200,'木柵（假日）':3400,'內壢（平日）':2300,'內壢（假日）':2400,'湖口':2900,'龍潭':2600,'泰山':2500,'鳳凰城':2500,'樹林':3000,'南京':2400,'竹南':2500};
 assert.deepEqual(Object.fromEntries(RENT_OPTIONS.map(o=>[o.name,o.price])),expected);assert.equal(RENT_OPTIONS.length,14);
 for(const option of RENT_OPTIONS)assert.deepEqual(rentalChoice(option.name),{name:option.name,amount:String(option.price)});
 assert.throws(()=>rentalChoice('其他'));assert.deepEqual(rentalChoice('0'),{name:'',amount:'0'});
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8'),feeAmounts={rent:'',rentName:'',rentDate:'',rent2:'',rent2Name:'',rent2Date:''};
 let updates=0;const context={feeAmounts,rentalChoice,rentalDateLabel,renderProducts(){},updateTotal(){updates++;}};
 const start=html.indexOf('    function selectRental(');vm.runInNewContext(html.slice(start,html.indexOf('    function renderProducts(){',start)),context);
 context.selectRental('rent','景美（平日）');context.selectRental('rent2','木柵（假日）');
 assert.equal(feeAmounts.rent,'2600');assert.equal(feeAmounts.rentDate,'');assert.equal(feeAmounts.rent2Date,'');assert.equal(feeAmounts.rent2,'3400');
 assert.equal(extraFeeItems(feeAmounts).reduce((s,i)=>s+i.price,0),6000);
 feeAmounts.rentDate='2026-12-05';context.selectRental('rent','景美（假日）');assert.equal(feeAmounts.rentDate,'2026-12-05');assert.equal(feeAmounts.rent,'2800');
 context.selectRental('rent2','');assert.equal(optionalRentAmount(feeAmounts.rent2),0);assert.equal(feeAmounts.rent2Date,'');assert.equal(extraFeeItems(feeAmounts).length,1);
 context.selectRental('rent','0');assert.equal(extraFeeItems(feeAmounts).length,0);assert.equal(updates,5);
 const renderStart=html.indexOf('    function renderRentalBlock(');context.RENT_OPTIONS=RENT_OPTIONS;context.attrText=String;context.rentalDateLabel=rentalDateLabel;
 vm.runInNewContext(html.slice(renderStart,start),context);const primary=context.renderRentalBlock('rent'),second=context.renderRentalBlock('rent2');
 assert.match(primary,/data-rent-choice="rent" required/);assert.match(second,/data-rent-choice="rent2"/);assert(!primary.includes('type="number"'));assert(!second.includes('type="number"'));assert.match(primary,/無租金/);assert.match(primary,/NT\$ 2,600/);assert.match(second,/不租第二個位子/);
});
test('額外費用提供兩筆租金與選填電費，費用名稱及金額驗證',()=>{
 assert.deepEqual(EXTRA_FEES.map(f=>f.key),['rent','rent2','electricity','pillar']);const fees=extraFeeItems({rent:0,electricity:500});assert.equal(fees.length,1);assert.equal(fees[0].id,'fee-electricity');assert.equal(fees[0].price,500);assert.equal(fees[0].rental,undefined);assert.equal(extraFeeItems({rent:0,electricity:0}).length,0);assert.equal(extraFeeItems({rent:0,electricity:''}).length,0);assert.throws(()=>extraFeeItems({electricity:-1}));assert.throws(()=>extraFeeItems({electricity:1.5}));
 assert.equal(RENT_LOCATIONS.length,new Set(RENT_LOCATIONS).size);assert.equal(RENT_LOCATIONS.filter(n=>n==='湖口').length,1);assert(RENT_LOCATIONS.every(n=>n.length===2));assert(RENT_LOCATIONS.includes('鶯歌'));assert(RENT_LOCATIONS.includes('溪州'));assert(RENT_LOCATIONS.includes('泰山'));
 assert.equal(validateExtraFee({id:'fee-electricity',name:'電費',price:100,qty:1,unit:'筆'}).key,'electricity');
});
test('有租金才需名稱日期，零元不產生租金品項，圖片名稱帶入位子和日期',()=>{
 assert.equal(requireRentalDetails(0,{}),null);for(const details of [{},{name:'景美'},{name:'景美',date:'2026-02-30'},{name:' ',date:'2026-11-29'}])assert.throws(()=>requireRentalDetails(2500,details));
 const rental=requireRentalDetails(2500,{name:' 景美 ',date:'2026-11-29'});assert.deepEqual(rental,{name:'景美',date:'2026-11-29'});
 const item=extraFeeItems({rent:2500,rentName:rental.name,rentDate:rental.date})[0];assert.equal(item.price,2500);assert.equal(item.qty,1);assert.equal(rentalItemName(item),'租金位子（景美 · 2026-11-29（星期日））');assert.equal(rentalItemName({...item,name:rentalItemName(item)}),rentalItemName(item));
});
test('金額0隱藏明細，正數展開但不預設日期，切回0取消必填',()=>{
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8'),start=html.indexOf('    function syncRentalFields(){'),end=html.indexOf('    function renderProducts(){',start);
 const fields=['rentName','rentDate'].map(key=>({dataset:{rentDetail:key},required:false,value:''})),details={hidden:true,querySelectorAll:()=>fields},context={rentalDateLabel,feeAmounts:{rent:'0',rentName:'',rentDate:''},document:{getElementById:id=>id==='rentalDetails'?details:{hidden:true,querySelectorAll:()=>[]}}};
 vm.runInNewContext(html.slice(start,end),context);context.syncRentalFields();assert.equal(details.hidden,true);context.feeAmounts.rent='2500';context.syncRentalFields();assert.equal(details.hidden,false);assert(fields.every(f=>f.required));assert.equal(fields[1].value,'');assert.throws(()=>requireRentalDetails(2500,{name:'景美',date:fields[1].value}),/租用日期/);context.feeAmounts.rentDate='2026-12-03';context.syncRentalFields();assert.equal(fields[1].value,'2026-12-03');context.feeAmounts.rent='0';context.syncRentalFields();assert.equal(details.hidden,true);assert(fields.every(f=>!f.required));
});


test('第二個租金選填，填金額後獨立驗證名稱日期，兩筆各算一次',()=>{
 assert.equal(optionalRentAmount(''),0);assert.equal(requireRentalDetails(optionalRentAmount(''),{},'rent2'),null);
 assert.throws(()=>requireRentalDetails(500,{},'rent2'),e=>e.field==='rent2Name');
 const second={name:'竹北',date:'2026-12-01'},items=extraFeeItems({rent:2500,rentName:'景美',rentDate:'2026-12-01',rent2:2700,rent2Name:second.name,rent2Date:second.date});assert.equal(items.length,2);assert.equal(items.reduce((s,i)=>s+i.price,0),5200);assert.equal(items[1].id,'fee-rent-2');assert.equal(rentalItemName(items[1]),'租金位子（二）（竹北 · 2026-12-01（星期二））');assert.equal(validateExtraFee(items[1]).key,'rent2');
});


test('柱錢選填，正整數金額固定一筆、零元或空白不產生，沒有租用名稱日期欄位',async()=>{
 const fees=extraFeeItems({rent:0,pillar:800});assert.equal(fees.length,1);assert.deepEqual(fees[0],{id:'fee-pillar',name:'柱錢',price:800,qty:1,unit:'筆',category:'額外費用',custom:true,fee:true});assert.equal(validateExtraFee(fees[0]).key,'pillar');assert.equal(extraFeeItems({pillar:0}).length,0);assert.equal(extraFeeItems({pillar:''}).length,0);
 for(const price of [-1,1.5,100000001])assert.throws(()=>extraFeeItems({pillar:price}));for(const extra of [{qty:2},{name:'錯誤'},{unit:'包'},{price:0}])assert.throws(()=>validateExtraFee({...fees[0],...extra}));
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');assert.match(html,/data-fee-amount="pillar"/);assert.match(html,/柱錢金額（選填）/);const {shippingDisplayItems}=await import('../assets/fulfillment.js'),{receiptSections,receiptShareGroups}=await import('../assets/receipt-share.js');assert.equal(shippingDisplayItems({items:fees}).length,0);assert.equal(receiptSections(fees)[0].category,'額外費用');assert.equal(receiptShareGroups({items:fees}).length,1);
});
