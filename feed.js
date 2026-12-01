// Lấy NẾN + KHỐI LƯỢNG + GIÁ trực tiếp từ nguồn công khai (không cần khoá, không cần máy chủ riêng).
// Dùng chung cho server (Node) và trình duyệt, nên trang web vẫn chạy khi chỉ đưa lên hosting tĩnh.
// Nguồn nến: Binance Futures XAUUSDT / XAGUSDT (có khối lượng, chạy 24/7); vàng còn có dự phòng PAXGUSDT (lịch sử dài).
// Giá nến được CĂN theo giá giao ngay hiện tại (align) để khớp giá đang hiển thị.
(function(root){
 'use strict';
 const FAPI=['https://fapi.binance.com','https://fapi1.binance.com','https://fapi2.binance.com'];
 const SPOT=['https://data-api.binance.vision','https://api.binance.com'];
 const SRC={XAU:{perp:'XAUUSDT',spot:'PAXGUSDT'},XAG:{perp:'XAGUSDT',spot:null}};
 const LIM={'1m':1500,'5m':1500,'1h':1500,'1d':1000,'1w':500,'1M':120};
 const TTL={'1m':15e3,'5m':20e3,'1h':45e3,'1d':60e3,'1w':120e3,'1M':300e3};
 // khung thời gian → nến gốc + cách gộp (số giây, hoặc 'q' quý / 'y' năm)
 const TF={'1m':{b:'1m'},'5m':{b:'5m'},'10m':{b:'5m',a:600},'20m':{b:'5m',a:1200},'40m':{b:'5m',a:2400},'1h':{b:'1h'},
  '1d':{b:'1d'},'1w':{b:'1w'},'1M':{b:'1M'},'1Q':{b:'1M',a:'q'},'1Y':{b:'1M',a:'y'}};
 const DAY=86400,F=o=>(o&&o.fetch)||((...a)=>fetch(...a));
 const bad={},isBad=k=>bad[k]&&Date.now()-bad[k]<45e3;

 async function get(url,f,ms){
  const c=typeof AbortController!=='undefined'?new AbortController():null,t=c?setTimeout(()=>c.abort(),ms||8000):null;
  try{const r=await f(url,{signal:c?c.signal:undefined,cache:'no-store'});if(!r.ok)throw new Error('HTTP '+r.status);return await r.json()}
  finally{if(t)clearTimeout(t)}
 }

 // ---------- Nến từ Binance ----------
 function plan(sym,iv){
  const s=SRC[sym];if(!s)throw new Error('mã không hỗ trợ: '+sym);
  const P=s.perp?FAPI.map(h=>({k:h+s.perp,u:h+'/fapi/v1/klines',s:s.perp,perp:1,n:'Binance '+s.perp})):[];
  const S=s.spot?SPOT.map(h=>({k:h+s.spot,u:h+'/api/v3/klines',s:s.spot,perp:0,n:'Binance '+s.spot})):[];
  return(iv==='1w'||iv==='1M')?S.concat(P):P.concat(S); // khung tuần/tháng: ưu tiên PAXG vì lịch sử dài hơn nhiều
 }
 async function klines(sym,iv,opt){
  const f=F(opt);let err;
  for(const h of plan(sym,iv)){
   if(isBad(h.k))continue;
   try{
    const j=await get(`${h.u}?symbol=${h.s}&interval=${iv}&limit=${LIM[iv]||500}`,f,opt&&opt.ms);
    if(!Array.isArray(j)||!j.length)throw new Error('trống');
    const rows=j.map(k=>[Math.floor(k[0]/1000),+k[1],+k[2],+k[3],+k[4],+k[5]]).filter(r=>r[4]>0&&r[1]>0&&r[2]>0&&r[3]>0);
    if(!rows.length)throw new Error('trống');
    return{rows,src:h.n,perp:h.perp};
   }catch(e){err=e;bad[h.k]=Date.now()}
  }
  throw err||new Error('Binance: tạm thời không có nguồn nào dùng được');
 }
 const cache={},fly={};
 function base(sym,iv,opt){
  const k=sym+iv,c=cache[k];
  if(c&&Date.now()-c.t<(TTL[iv]||30e3))return Promise.resolve(c.d);
  if(fly[k])return fly[k];
  fly[k]=klines(sym,iv,opt).then(d=>{cache[k]={t:Date.now(),d};return d}).catch(e=>{if(c)return c.d;throw e}).finally(()=>{delete fly[k]});
  return fly[k];
 }

 // ---------- Gộp nến ----------
 function keyOf(spec){
  if(typeof spec==='number')return t=>Math.floor(t/spec);
  const dd=t=>new Date((t+6*3600)*1000); // +6h để nến ngày của Yahoo (lệch múi giờ) rơi đúng ngày
  if(spec==='d')return t=>Math.floor((t+6*3600)/DAY);
  if(spec==='w')return t=>Math.floor((t+6*3600-4*DAY)/(7*DAY)); // tuần bắt đầu thứ Hai
  if(spec==='M')return t=>{const d=dd(t);return d.getUTCFullYear()*12+d.getUTCMonth()};
  if(spec==='q')return t=>{const d=dd(t);return d.getUTCFullYear()*4+Math.floor(d.getUTCMonth()/3)};
  if(spec==='y')return t=>dd(t).getUTCFullYear();
  throw new Error('cách gộp không hợp lệ');
 }
 function agg(rows,spec){
  const kf=keyOf(spec),b=typeof spec==='number'?spec:0,m=new Map();
  for(const[t,o,h,l,c,v]of rows){
   const k=kf(t),a=m.get(k);
   if(!a)m.set(k,[b?k*b:t,o,h,l,c,v||0]);
   else{if(h>a[2])a[2]=h;if(l<a[3])a[3]=l;a[4]=c;a[5]+=v||0}
  }
  return[...m.values()];
 }
 // Dịch toàn bộ nến một lượng cố định để nến cuối khớp giá giao ngay hiện tại (chỉ khi lệch <3%)
 function align(rows,spot){
  if(!rows.length||!(spot>0))return rows;
  const l=rows[rows.length-1][4],o=spot-l;
  if(!o||Math.abs(o/l)>0.03)return rows;
  return rows.map(r=>[r[0],r[1]+o,r[2]+o,r[3]+o,r[4]+o,r[5]]);
 }
 async function candles(sym,tf,n,opt){
  const f=TF[tf];if(!f)throw new Error('khung không hỗ trợ: '+tf);
  const b=await base(sym,f.b,opt);
  let rows=f.a?agg(b.rows,f.a):b.rows;
  return align(rows,opt&&opt.spot).slice(-(n||120));
 }

 // ---------- Tóm tắt (biên độ, % thay đổi...) từ nến ngày + nến tháng ----------
 function summary(d,m,last,prev){
  if(!d||d.length<2)throw new Error('thiếu nến ngày');
  const L=d[d.length-1],P2=d[d.length-2],pc=prev>0?prev:P2[4],lp=last>0?last:L[4],T=L[0];
  const agoT=days=>{ // giá đóng cửa tại thời điểm cách đây "days" ngày (cho phép thiếu tối đa 4%)
   const tg=T-days*DAY;let r=null;for(const x of d){if(x[0]<=tg)r=x;else break}
   if(r)return r[4];return(d[0][0]-tg)<=days*DAY*0.04?d[0][4]:null};
  const pct=b=>b?(lp/b-1)*100:null,y=d.filter(r=>r[0]>=T-365*DAY),yy=y.length?y:d;
  return{prev:pc,pH:P2[2],pL:P2[3],pC:pc,open:L[1],dayH:Math.max(L[2],lp),dayL:Math.min(L[3],lp),
   w52H:Math.max(...yy.map(r=>r[2])),w52L:Math.min(...yy.map(r=>r[3])),
   r:{'1 Ngày':pct(pc),'1 Tuần':pct(agoT(7)),'1 Tháng':pct(agoT(30)),'3 Tháng':pct(agoT(91)),'6 Tháng':pct(agoT(182)),'1 Năm':pct(agoT(365)),
    '5 năm':pct(agoT(1826)),'Tối đa':m&&m.length>=24?pct(m[0][4]):null}};
 }
 async function summaryFor(sym,opt){
  const[D,M]=await Promise.all([base(sym,'1d',opt),base(sym,'1M',opt)]),sp=opt&&opt.spot;
  const d=align(D.rows,sp),m=align(M.rows,sp);
  return summary(d,m,sp>0?sp:d[d.length-1][4],opt&&opt.prev);
 }
 // Đóng cửa 60 cây gần nhất của mọi khung (cho bảng dự báo / cảnh báo)
 async function allCloses(sym,opt){
  const o={};
  await Promise.all(Object.keys(TF).map(async t=>{try{o[t]=(await candles(sym,t,60,opt)).map(c=>c[4])}catch(e){o[t]=[]}}));
  return o;
 }

 // ---------- Giá hiện tại & tỷ giá ----------
 async function price(sym,opt){
  const f=F(opt),Q=[
   ['gold-api.com',async()=>{const j=await get('https://api.gold-api.com/price/'+sym,f,5000);if(!(j&&j.price>0))throw new Error('trống');return j.price}],
   ['Binance',async()=>{const s=SRC[sym];let e;for(const h of FAPI){try{const j=await get(h+'/fapi/v1/ticker/price?symbol='+s.perp,f,5000);if(j&&+j.price>0)return+j.price}catch(x){e=x}}throw e||new Error('trống')}]];
  let err;
  for(const[n,q]of Q){try{return{p:await q(),src:n,t:Date.now()}}catch(e){err=e}}
  throw err;
 }
 async function fx(opt){
  const f=F(opt),Q=[
   async()=>(await get('https://open.er-api.com/v6/latest/USD',f,6000)).rates.VND,
   async()=>(await get('https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json',f,6000)).usd.vnd];
  let err;
  for(const q of Q){try{const v=+await q();if(v>1000&&v<100000)return v}catch(e){err=e}}
  throw err||new Error('không lấy được tỷ giá');
 }

 const api={TF,SRC,klines,base,agg,align,candles,summary,summaryFor,allCloses,price,fx};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.Feed=api;
})(typeof self!=='undefined'?self:this);
