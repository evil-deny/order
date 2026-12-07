export const EXTRA_FEES=[{id:'fee-rent',key:'rent',name:'租金位子'},{id:'fee-rent-2',key:'rent2',name:'租金位子（二）'},{id:'fee-electricity',key:'electricity',name:'廠電費'},{id:'fee-pillar',key:'pillar',name:'柱錢'}];
const SUPPORTED_FEES=EXTRA_FEES;
export const RENT_LOCATIONS=['景美','竹北','木柵','內壢','湖口','龍潭','泰山','鳳凰','樹林','南京','竹南','鶯歌','溪州'];
export const RENT_OPTIONS=[
 {name:'景美（平日）',price:2600},{name:'景美（假日）',price:2800},
 {name:'竹北',price:2700},{name:'木柵（平日）',price:3200},{name:'木柵（假日）',price:3400},
 {name:'內壢（平日）',price:2300},{name:'內壢（假日）',price:2400},
 {name:'湖口',price:2900},{name:'龍潭',price:2600},{name:'泰山',price:2500},
 {name:'鳳凰城',price:2500},{name:'樹林',price:3000},{name:'南京',price:2400},{name:'竹南',price:2500}
];
export function rentalChoice(value){
 if(value==='')return {name:'',amount:''};
 if(value==='0')return {name:'',amount:'0'};
 const option=RENT_OPTIONS.find(o=>o.name===value);
 if(!option)throw Error('請從選單選擇租金位子。');
 return {name:option.name,amount:String(option.price)};
}
export const isExtraFee=item=>SUPPORTED_FEES.some(f=>f.id===item.id);
const invalid=()=>{throw Object.assign(Error('額外費用請輸入 0 至 100000000 元的整數金額，每項固定一筆'),{status:400});};
export function extraFeeItems(amounts){
 return EXTRA_FEES.flatMap(f=>{const raw=amounts[f.key];if(raw===''||raw===undefined)return [];const price=Number(raw);if(!Number.isSafeInteger(price)||price<0||price>100000000)invalid();return price?[{id:f.id,name:f.name,price,qty:1,unit:'筆',category:'額外費用',custom:true,fee:true,...(!f.key.startsWith('rent')?{}:{rental:{name:amounts[f.key+'Name']||'',date:amounts[f.key+'Date']||''}})}]:[];});
}
export function validateExtraFee(item){
 const f=SUPPORTED_FEES.find(f=>f.id===item.id);if(!f)return null;
 if((item.name!==f.name&&!(f.key==='electricity'&&item.name==='電費'))||item.qty!==1||item.unit!=='筆'||!Number.isSafeInteger(item.price)||item.price<=0||item.price>100000000)invalid();
 return f;
}

export function requireRentAmount(value){
 if(value===undefined||value===null||String(value).trim()==='')throw Object.assign(Error('請先選擇租金位子，沒有租用請選「無租金」。'),{status:400});
 const amount=Number(value);if(!Number.isSafeInteger(amount)||amount<0||amount>100000000)invalid();return amount;
}

export function requireRentalDetails(amount,details,prefix='rent'){
 if(requireRentAmount(amount)===0)return null;
 const name=typeof details?.name==='string'?details.name.trim():'';
 if(!name||name.length>60)throw Object.assign(Error('請選擇租金位子名稱。'),{status:400,field:prefix+'Name'});
 const date=typeof details?.date==='string'?details.date:'';
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date)throw Object.assign(Error('請選擇有效的租用日期。'),{status:400,field:prefix+'Date'});
 return {name,date};
}
export function rentalItemName(item){
 const fee=EXTRA_FEES.find(f=>f.id===item.id);
 if(!fee)return item.name;
 if(fee.key==='electricity')return '廠電費';
 if(item.rental?.name&&item.rental?.date)return `${fee.name}（${item.rental.name} · ${rentalDateLabel(item.rental.date)||item.rental.date}）`;
 // Older saved orders may keep the location and date only in their item name.
 return String(item.name||'').replace(/\d{4}-\d{2}-\d{2}(?![\d]|[（(](?:星期|週|周))/g,date=>rentalDateLabel(date)||date);
}

export const defaultRentalDate=(now=new Date())=>new Date(new Date(now).getTime()+86400000).toLocaleDateString('sv-SE',{timeZone:'Asia/Taipei'});
export function rentalDateLabel(value){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(value||''))return '';
 const date=new Date(value+'T00:00:00Z');
 if(!Number.isFinite(date.getTime())||date.toISOString().slice(0,10)!==value)return '';
 return `${value}（星期${'日一二三四五六'[date.getUTCDay()]}）`;
}

export const optionalRentAmount=value=>value===undefined||value===null||String(value).trim()===''?0:requireRentAmount(value);
