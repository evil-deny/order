import {test} from 'node:test';
import assert from 'node:assert/strict';
import {extraFeeItems,validateExtraFee,rentalItemName} from '../assets/extra-fees.js';
import {displayItemName} from '../assets/order-display.js';
test('新增與歷史廠電費名稱一致，舊名稱仍可驗證但顯示統一',()=>{
 const current=extraFeeItems({electricity:500})[0],legacy={...current,name:'電費'};assert.equal(current.name,'廠電費');assert.equal(validateExtraFee(legacy).key,'electricity');assert.equal(rentalItemName(legacy),'廠電費');assert.equal(displayItemName(legacy),'廠電費');assert.equal(rentalItemName(current),'廠電費');
});
