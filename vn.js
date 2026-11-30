// Đọc giá vàng TRONG NƯỚC từ API công khai của PNJ (có cả dòng vàng miếng SJC).
// Dùng chung cho server (Node) và trình duyệt. Đơn vị đầu ra: đồng / lượng.
(function(root){
 const URLS=['https://edge-api.pnj.io/ecom-frontend/v1/get-gold-price?zone=00','https://edge-cf-api.pnj.io/ecom-frontend/v1/get-gold-price?zone=00'];
 const MIN=50e6,MAX=400e6; // khoảng hợp lý của 1 lượng vàng (đồng), ngoài khoảng này coi là sai
 const num=v=>{if(v==null||v==='')return null;if(typeof v==='number')return v;const s=String(v).replace(/[^\d.,-]/g,'').replace(/[.,](?=\d{3}(\D|$))/g,'');const n=parseFloat(s.replace(',','.'));return isNaN(n)?null:n};
 // PNJ trả nghìn đồng/chỉ (vd 13490) hoặc nghìn đồng/lượng (vd 143600): thử cả hai, lấy cái nằm trong khoảng hợp lý
 const luong=n=>{if(n==null)return null;for(const k of [1e4,1e3,1e1,1]){const v=n*k;if(v>=MIN&&v<=MAX)return Math.round(v)}return null};
 const noDau=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').replace(/Đ/g,'D').toLowerCase();
 const pick=(o,ks)=>{for(const k of ks)if(o[k]!=null&&o[k]!=='')return o[k]};
 function rows(j){if(Array.isArray(j))return j;if(!j||typeof j!=='object')return[];for(const k of ['data','items','result','prices','goldPrices'])if(Array.isArray(j[k]))return j[k];
  for(const k in j)if(Array.isArray(j[k])&&j[k].length&&typeof j[k][0]==='object'&&!Array.isArray(j[k][0]))return j[k];return[]}
 // Từ JSON thô → {items:[{key,name,buy,sell}], updated}
 function parse(j){
  const out=[],seen={};
  for(const r of rows(j)){
   if(!r||typeof r!=='object')continue;
   const name=String(pick(r,['tensp','TenSP','name','ten','product','loai'])||'').trim(),code=String(pick(r,['masp','MaSP','code','id'])||'').trim(),nm=noDau(name);
   const buy=luong(num(pick(r,['giamua','GiaMua','buy','mua','muavao']))),sell=luong(num(pick(r,['giaban','GiaBan','sell','ban','banra'])));
   if(!buy||!sell||sell<buy)continue;
   let key=null,label=null;
   if(/sjc/.test(nm)&&/(mieng|1l|10l|lượng|luong)/.test(nm+' '+noDau(code))||code.toUpperCase()==='SJC'){key='sjc';label='Vàng miếng SJC 999.9'}
   else if(code.toUpperCase()==='N24K'||/nhan tron.*999\.?9|nhan.*pnj.*999\.?9/.test(nm)){key='ring';label='Nhẫn trơn PNJ 999.9'}
   else if(code.toUpperCase()==='24K'||/nu trang.*999\.?9(?!\d)|nu trang 24k/.test(nm)){key='jewel';label='Nữ trang 24K (999.9)'}
   if(!key||seen[key])continue;seen[key]=1;out.push({key,name:label,src:name,buy,sell});
  }
  const ord={sjc:0,ring:1,jewel:2};out.sort((a,b)=>ord[a.key]-ord[b.key]);
  const u=j&&typeof j==='object'?pick(j,['updateDate','updatedAt','update_time','updated','date']):null;
  return{items:out,updated:u?String(u):null};
 }
 async function load(fetchFn,ms){
  const f=fetchFn||fetch;let err;
  for(const u of URLS){try{
   const c=typeof AbortController!=='undefined'?new AbortController():null,t=c?setTimeout(()=>c.abort(),ms||8000):null;
   try{const r=await f(u,{headers:{'Accept':'application/json'},signal:c?c.signal:undefined,cache:'no-store'});if(!r.ok)throw new Error('HTTP '+r.status);
    const j=await r.json(),d=parse(j);d.sample=rows(j).slice(0,4);if(!d.items.length)throw new Error('không đọc được dòng giá nào (PNJ có thể đã đổi định dạng)');return d}
   finally{if(t)clearTimeout(t)}
  }catch(e){err=e}}
  throw err;
 }
 const api={URLS,parse,load,luong,num};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.VN=api;
})(typeof self!=='undefined'?self:this);
