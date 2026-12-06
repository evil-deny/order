import {test} from 'node:test';
import assert from 'node:assert/strict';
import {pillarPaymentMarkup} from '../assets/partner-account-ui.js';
test('柱錢只在有已繳金額時出現，合計與逐筆繳費明細清楚顯示',()=>{
 assert.equal(pillarPaymentMarkup({month:'2026-12'}),'');assert.equal(pillarPaymentMarkup({month:'2026-12',pillar:{paidCents:0,records:[]}}),'');
 const html=pillarPaymentMarkup({month:'2026-12',pillar:{paidCents:150000,records:[{id:'a',date:'2026-12-05',amountCents:100000},{id:'b',date:'2026-12-06',amountCents:50000}]}});for(const label of ['<h3>柱錢</h3>','2026-12','已繳柱錢','NT$ 1,500','繳費明細（2 筆）','2026-12-05（六）','2026-12-06（日）','NT$ 1,000','NT$ 500'])assert(html.includes(label),label);assert(!html.includes('尚需繳'));
});
