// Keep the newest local selection visible while versioned writes run in order.
export function createPickingSync({getOrder,setOrder,send,enqueue,onRollback=()=>{},onStatus=()=>{}}){
 const drafts=new Map(),confirmed=new Map();let version=0;
 const key=(orderId,itemId)=>JSON.stringify([orderId,itemId]);
 const values=item=>({qty:Number.isSafeInteger(item.pickQty)?item.pickQty:item.qty,picked:!!item.picked});
 function overlay(order){
  if(!['new','picking'].includes(order.status))return order;
  const items=order.items.map(item=>{const edit=drafts.get(key(order.id,item.id));return edit?{...item,pickQty:edit.qty,picked:edit.picked}:item;});
  return {...order,items,status:items.some(i=>i.picked)?'picking':'new'};
 }
 function merge(order){const current=getOrder(order.id);if(current&&Number.isSafeInteger(order.revision)&&Number.isSafeInteger(current.revision)&&order.revision<current.revision)return overlay(current);for(const item of order.items)confirmed.set(key(order.id,item.id),values(item));return overlay(order);}
 function change(orderId,itemId,qty,picked){
  const order=getOrder(orderId),item=order?.items.find(i=>i.id===itemId);if(!item)return Promise.resolve();
  const id=key(orderId,itemId);if(!drafts.has(id))confirmed.set(id,values(item));
  const edit={qty,picked,version:++version};drafts.set(id,edit);setOrder(overlay(order));onStatus(drafts.size);
  return enqueue(async()=>{
   try{
    const current=getOrder(orderId);if(!current||!['new','picking'].includes(current.status))throw Error('訂單已完成或已取消，請重新整理後確認。');
    const saved=await send(orderId,{action:'pick',revision:current.revision,itemId,qty,picked});
    if(drafts.get(id)?.version===edit.version)drafts.delete(id);
    setOrder(merge(saved));onStatus(drafts.size);
   }catch(error){
    if(drafts.get(id)?.version===edit.version){
     drafts.delete(id);const current=getOrder(orderId),before=confirmed.get(id);
     if(current&&before&&['new','picking'].includes(current.status))setOrder(overlay({...current,items:current.items.map(i=>i.id===itemId?{...i,pickQty:before.qty,picked:before.picked}:i)}));
     onRollback();
    }
    onStatus(drafts.size,error);throw error;
   }
  },{refresh:false});
 }
 return {change,merge};
}
