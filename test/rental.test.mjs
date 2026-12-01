import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {EXTRA_FEES,RENT_LOCATIONS,extraFeeItems,requireRentalDetails,rentalItemName,validateExtraFee,defaultRentalDate,optionalRentAmount} from '../assets/extra-fees.js';
test('額外費用提供兩筆租金與選填電費，費用名稱及金額驗證',()=>{
 assert.deepEqual(EXTRA_FEES.map(f=>f.key),['rent','rent2','electricity']);const fees=extraFeeItems({rent:0,electricity:500});assert.equal(fees.length,1);assert.equal(fees[0].id,'fee-electricity');assert.equal(fees[0].price,500);assert.equal(fees[0].rental,undefined);assert.equal(extraFeeItems({rent:0,electricity:0}).length,0);assert.equal(extraFeeItems({rent:0,electricity:''}).length,0);assert.throws(()=>extraFeeItems({electricity:-1}));assert.throws(()=>extraFeeItems({electricity:1.5}));
 assert.equal(RENT_LOCATIONS.length,new Set(RENT_LOCATIONS).size);assert.equal(RENT_LOCATIONS.filter(n=>n==='湖口').length,1);assert(RENT_LOCATIONS.every(n=>n.length===2));assert(RENT_LOCATIONS.includes('鶯歌'));assert(RENT_LOCATIONS.includes('溪州'));assert(RENT_LOCATIONS.includes('泰山'));
 assert.equal(validateExtraFee({id:'fee-electricity',name:'電費',price:100,qty:1,unit:'筆'}).key,'electricity');
});
test('有租金才需名稱日期，零元不產生租金品項，圖片名稱帶入位子和日期',()=>{
 assert.equal(requireRentalDetails(0,{}),null);for(const details of [{},{name:'景美'},{name:'景美',date:'2026-02-30'},{name:' ',date:'2026-11-29'}])assert.throws(()=>requireRentalDetails(2500,details));
 const rental=requireRentalDetails(2500,{name:' 景美 ',date:'2026-11-29'});assert.deepEqual(rental,{name:'景美',date:'2026-11-29'});
 const item=extraFeeItems({rent:2500,rentName:rental.name,rentDate:rental.date})[0];assert.equal(item.price,2500);assert.equal(item.qty,1);assert.equal(rentalItemName(item),'租金位子（景美 · 2026-11-29）');assert.equal(rentalItemName({...item,name:rentalItemName(item)}),rentalItemName(item));
});
test('金額0隱藏明細，正數展開並預設台灣隔日日期，切回0取消必填',()=>{
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8'),start=html.indexOf('    function syncRentalFields(){'),end=html.indexOf('    function renderProducts(){',start);
 const fields=['rentName','rentDate'].map(key=>({dataset:{rentDetail:key},required:false,value:''})),details={hidden:true,querySelectorAll:()=>fields},context={defaultRentalDate:()=>defaultRentalDate('2026-11-29T15:59:00Z'),feeAmounts:{rent:'0',rentName:'',rentDate:''},document:{getElementById:id=>id==='rentalDetails'?details:{hidden:true,querySelectorAll:()=>[]}}};
 vm.runInNewContext(html.slice(start,end),context);context.syncRentalFields();assert.equal(details.hidden,true);context.feeAmounts.rent='2500';context.syncRentalFields();assert.equal(details.hidden,false);assert(fields.every(f=>f.required));assert.equal(fields[1].value,'2026-11-30');context.feeAmounts.rentDate='2026-12-03';context.syncRentalFields();assert.equal(fields[1].value,'2026-12-03');assert.equal(defaultRentalDate('2026-11-29T16:00:00Z'),'2026-12-01');assert.equal(defaultRentalDate('2026-12-31T02:00:00Z'),'2027-01-01');context.feeAmounts.rent='0';context.syncRentalFields();assert.equal(details.hidden,true);assert(fields.every(f=>!f.required));
});


test('第二個租金選填，填金額後獨立驗證名稱日期，兩筆各算一次',()=>{
 assert.equal(optionalRentAmount(''),0);assert.equal(requireRentalDetails(optionalRentAmount(''),{},'rent2'),null);
 assert.throws(()=>requireRentalDetails(500,{},'rent2'),e=>e.field==='rent2Name');
 const second={name:'竹北',date:'2026-12-01'},items=extraFeeItems({rent:2500,rentName:'景美',rentDate:'2026-12-01',rent2:2700,rent2Name:second.name,rent2Date:second.date});assert.equal(items.length,2);assert.equal(items.reduce((s,i)=>s+i.price,0),5200);assert.equal(items[1].id,'fee-rent-2');assert.equal(rentalItemName(items[1]),'租金位子（二）（竹北 · 2026-12-01）');assert.equal(validateExtraFee(items[1]).key,'rent2');
});
