import {canStaffReturn} from './fulfillment.js';
import {orderLabel,displayItemName} from './order-display.js?v=returns-form-20261206';
import {formatOrderTime} from './receipt-share.js';
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function timeLabel(value){const date=new Date(value);if(!value||!Number.isFinite(date.getTime()))return '時間未提供';return date.toLocaleDateString('sv-SE',{timeZone:'Asia/Taipei'}).slice(0,4)+'/'+formatOrderTime(value);}
export function historyReturnEntries(orders,returnRecords=[]){
 return orders.filter(o=>!o.deletedAt).flatMap(order=>(order.returns||[]).filter(item=>!item.deletedAt&&item.qty>0).map((item,index)=>({key:order.id+':'+index,orderId:order.id,createdAt:order.createdAtISO||order.createdAt,returnedAt:item.returnedAt||null,name:item.name||order.items?.find(i=>i.id===item.id)?.name||'未記錄品項',qty:item.qty,unit:item.unit||order.items?.find(i=>i.id===item.id)?.unit||'件'}))).concat(returnRecords.filter(r=>r.source==='staff-return'&&!r.deletedAt&&r.qty>0).map(r=>({key:'person-return:'+r.id,orderId:null,returnId:r.id,dateOnly:true,createdAt:null,returnedAt:r.date+'T00:00:00+08:00',name:r.name,qty:r.qty,unit:r.unit||'包'}))).sort((a,b)=>(Date.parse(b.returnedAt)||0)-(Date.parse(a.returnedAt)||0)||String(a.key).localeCompare(String(b.key)));
}
export function returnHistoryMarkup(entries){
 if(!entries.length)return '<div class="empty">目前沒有退貨紀錄。</div>';
 return `<div class="my-return-history">${entries.map(r=>`<article class="my-return-card"><header><h3>${esc(displayItemName(r))}</h3><div class="my-return-quantity"><strong>${esc(Number(r.qty).toLocaleString('zh-TW'))}</strong><span> / ${esc(r.unit)}</span></div></header><dl><div><dt>${r.dateOnly?'退貨日期':'退貨時間'}</dt><dd>${esc(r.dateOnly?timeLabel(r.returnedAt).replace(/ \d{2}:\d{2}$/,''):timeLabel(r.returnedAt))}</dd></div>${r.orderId?`<div><dt>原訂單</dt><dd><strong>${esc(orderLabel(r.orderId))}</strong><span>${esc(timeLabel(r.createdAt))}</span></dd></div>`:`<div><dt>批發人退貨登記</dt><dd>RT-${esc(String(r.returnId).slice(0,8).toUpperCase())}</dd></div>`}</dl></article>`).join('')}</div>`;
}

const monthOf=value=>{const date=new Date(value);return value&&Number.isFinite(date.getTime())?date.toLocaleDateString('sv-SE',{timeZone:'Asia/Taipei'}).slice(0,7):'';};
export function monthlyReturnSummary(orders,returnRecords,month){
 const entries=historyReturnEntries(orders,returnRecords).filter(entry=>monthOf(entry.returnedAt)===month).map(entry=>({...entry,unit:String(entry.name||'').includes('麵腸')?'包':entry.unit}));
 const returnedQty=entries.filter(entry=>String(entry.name||'').includes('麵腸')).reduce((sum,entry)=>sum+(Number(entry.qty)||0),0);
 const orderedQty=orders.filter(order=>!order.deletedAt&&order.status!=='cancelled'&&monthOf(order.createdAtISO||order.createdAt)===month).flatMap(order=>order.items||[]).filter(canStaffReturn).reduce((sum,item)=>sum+(Number(item.qty)||0),0);
 return {month,entries,returnedQty,orderedQty};
}
export function monthlyReturnMarkup(summary){
 const qty=value=>esc(Number(value).toLocaleString('zh-TW'));
 return `<section class="my-return-overview" aria-label="${esc(summary.month)} 麵腸叫退貨統計"><h3>${esc(summary.month.replace('-',' 年 '))} 月・麵腸</h3><div class="my-return-totals"><div><span>當月累計退貨</span><strong>${qty(summary.returnedQty)}<small> 包</small></strong></div><div><span>當月總共叫貨</span><strong>${qty(summary.orderedQty)}<small> 包</small></strong></div></div></section><details class="my-return-details"><summary>查看詳細明細（${summary.entries.length} 筆）</summary>${returnHistoryMarkup(summary.entries)}</details>`;
}
