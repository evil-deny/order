import {orderLabel} from './order-display.js';
import {formatOrderTime} from './receipt-share.js';
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function timeLabel(value){const date=new Date(value);if(!value||!Number.isFinite(date.getTime()))return '時間未提供';return date.toLocaleDateString('sv-SE',{timeZone:'Asia/Taipei'}).slice(0,4)+'/'+formatOrderTime(value);}
export function historyReturnEntries(orders){
 return orders.filter(o=>!o.deletedAt).flatMap(order=>(order.returns||[]).map((item,index)=>({key:order.id+':'+index,orderId:order.id,createdAt:order.createdAtISO||order.createdAt,returnedAt:item.returnedAt||null,name:item.name||order.items?.find(i=>i.id===item.id)?.name||'未記錄品項',qty:item.qty,unit:item.unit||order.items?.find(i=>i.id===item.id)?.unit||'件'}))).sort((a,b)=>(Date.parse(b.returnedAt)||0)-(Date.parse(a.returnedAt)||0)||String(a.key).localeCompare(String(b.key)));
}
export function returnHistoryMarkup(entries){
 if(!entries.length)return '<div class="empty">目前沒有退貨紀錄。</div>';
 return `<div class="my-return-history">${entries.map(r=>`<article class="my-return-card"><header><h3>${esc(r.name)}</h3><div class="my-return-quantity"><strong>${esc(Number(r.qty).toLocaleString('zh-TW'))}</strong><span> / ${esc(r.unit)}</span></div></header><dl><div><dt>退貨時間</dt><dd>${esc(timeLabel(r.returnedAt))}</dd></div><div><dt>原訂單</dt><dd><strong>${esc(orderLabel(r.orderId))}</strong><span>${esc(timeLabel(r.createdAt))}</span></dd></div></dl></article>`).join('')}</div>`;
}
