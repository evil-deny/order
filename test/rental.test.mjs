import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {EXTRA_FEES,RENT_LOCATIONS,extraFeeItems,requireRentalDetails,rentalItemName,validateExtraFee,defaultRentalDate} from '../assets/extra-fees.js';
test('新增費用只有租金，名稱去重與去掉位子註記，不改既有電費資料識別',()=>{
 assert.deepEqual(EXTRA_FEES.map(f=>f.key),['rent']);assert.equal(extraFeeItems({rent:0,electricity:500}).length,0);assert.equal(extraFeeItems({rent:'',electricity:500}).length,0);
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
 const fields=['rentName','rentDate'].map(key=>({dataset:{rentDetail:key},required:false,value:''})),details={hidden:true,querySelectorAll:()=>fields},context={defaultRentalDate:()=>defaultRentalDate('2026-11-29T15:59:00Z'),feeAmounts:{rent:'0',rentName:'',rentDate:''},document:{getElementById:()=>details}};
 vm.runInNewContext(html.slice(start,end),context);context.syncRentalFields();assert.equal(details.hidden,true);context.feeAmounts.rent='2500';context.syncRentalFields();assert.equal(details.hidden,false);assert(fields.every(f=>f.required));assert.equal(fields[1].value,'2026-11-30');context.feeAmounts.rentDate='2026-12-03';context.syncRentalFields();assert.equal(fields[1].value,'2026-12-03');assert.equal(defaultRentalDate('2026-11-29T16:00:00Z'),'2026-12-01');assert.equal(defaultRentalDate('2026-12-31T02:00:00Z'),'2027-01-01');context.feeAmounts.rent='0';context.syncRentalFields();assert.equal(details.hidden,true);assert(fields.every(f=>!f.required));
});
