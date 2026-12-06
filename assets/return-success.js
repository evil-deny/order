import {orderLabel} from './order-display.js';
export function showReturnSuccess(order,items,{document=globalThis.document}={}){
 const dialog=document.createElement('dialog');dialog.className='return-success-dialog';dialog.setAttribute('aria-label','退貨完成');
 const icon=document.createElement('div');icon.className='return-success-icon';icon.textContent='✓';icon.setAttribute('aria-hidden','true');
 const title=document.createElement('h2');title.textContent='退貨完成！';
 const message=document.createElement('p');message.textContent='你已完成以下退貨';
 const list=document.createElement('ul');
 for(const item of items){const row=document.createElement('li'),name=document.createElement('strong'),qty=document.createElement('span'),number=document.createElement('b');name.textContent=item.name;number.textContent=Number(item.qty).toLocaleString('zh-TW');qty.append(number,document.createTextNode(' / '+(item.unit||'件')));row.append(name,qty);list.append(row);}
 const original=document.createElement('p');original.className='return-success-order';original.textContent=(order.name?order.name+' · ':'')+(order.source==='staff-return'?'退貨單 ':'原單 ')+orderLabel(order.id);
 const close=document.createElement('button');close.type='button';close.className='primary';close.textContent='我知道了';close.onclick=()=>dialog.close();
 dialog.append(icon,title,message,list,original,close);dialog.addEventListener('close',()=>dialog.remove(),{once:true});document.body.append(dialog);dialog.showModal();close.focus();return dialog;
}
export async function completeStaffReturn(order,items,{request,show=showReturnSuccess}){
 const saved=await request('/staff/orders/'+encodeURIComponent(order.id),'PATCH',{action:'return',revision:order.revision,items:items.map(({id,qty})=>({id,qty}))});
 show(order,items);return saved;
}
