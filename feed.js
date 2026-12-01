// Lấy NẾN + KHỐI LƯỢNG + GIÁ trực tiếp từ nguồn công khai (không cần khoá, không cần máy chủ riêng).
// Dùng chung cho server (Node) và trình duyệt, nên trang web vẫn chạy khi chỉ đưa lên hosting tĩnh.
// Nguồn nến: Binance Futures XAUUSDT / XAGUSDT (có khối lượng, chạy 24/7); vàng còn có dự phòng PAXGUSDT (lịch sử dài).
// Giá nến được CĂN theo giá giao ngay hiện tại (align) để khớp giá đang hiển thị.
(function(root){
 'use strict';
 const FAPI=['https://fapi.binance.com','https://fapi1.binance.com','https://fapi2.binance.com'];
 const SPOT=['https://data-api.binance.vision','https://api.binance.com'];
 const SRC={XAU:{perp:null,spot:null},XAG:{perp:null,spot:null}}; // ĐÃ TẮT Binance (hợp đồng futures / PAXG): chỉ dùng giá giao ngay (spot)
 // Binance CHỈ dùng làm nguồn NẾN dự phòng (khi máy chủ chưa dậy); GIÁ hiển thị vẫn chỉ lấy từ TradingView FX_IDC
 const CSRC={XAU:{perp:'XAUUSDT',spot:'PAXGUSDT'},XAG:{perp:'XAGUSDT',spot:null}};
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
  const s=CSRC[sym];if(!s)throw new Error('mã không hỗ trợ: '+sym);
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
  if(opt&&opt.native&&b.perp)return rows.slice(-(n||120)); // giá hiển thị cũng lấy từ Binance → không cần căn
  return align(rows,opt&&opt.spot).slice(-(n||120));
 }

 // ---------- Phiên ngày kiểu TradingView/forex: đổi ngày lúc 17:00 giờ New York ----------
let nyFmt=null;
function nyHour(t){try{nyFmt=nyFmt||new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',hour:'numeric',hourCycle:'h23'});return+nyFmt.format(new Date(t*1000))}catch(e){return(new Date(t*1000).getUTCHours()+19)%24}}
// rows: nến 1 giờ. Trả về đóng cửa phiên trước, mở cửa / cao / thấp phiên hiện tại, cao / thấp / đóng phiên trước nữa
function session(rows){
 const B=[];for(let i=rows.length-1;i>=0&&B.length<2;i--)if(nyHour(rows[i][0]+3600)===17)B.push(i);
 if(!B.length)return null;
 const cur=rows.slice(B[0]+1),o={prev:rows[B[0]][4]};
 if(cur.length){o.open=cur[0][1];o.hi=Math.max(...cur.map(r=>r[2]));o.lo=Math.min(...cur.map(r=>r[3]))}
 if(B.length>1){const p=rows.slice(B[1]+1,B[0]+1);if(p.length){o.pH=Math.max(...p.map(r=>r[2]));o.pL=Math.min(...p.map(r=>r[3]))}}
 return o}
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
  const[D,M,H]=await Promise.all([base(sym,'1d',opt),base(sym,'1M',opt),base(sym,'1h',opt).catch(()=>null)]),sp=opt&&opt.spot;
  const al=r=>opt&&opt.native&&D.perp?r:align(r,sp),d=al(D.rows),m=al(M.rows),last=sp>0?sp:d[d.length-1][4];
  const ss=H?session(al(H.rows)):null,r=summary(d,m,last,(opt&&opt.prev)||(ss&&ss.prev));
  if(ss){ // mức đóng cửa/biên độ theo phiên 17:00 New York, khớp với TradingView
   if(ss.open!=null){r.open=ss.open;r.dayH=Math.max(ss.hi,last);r.dayL=Math.min(ss.lo,last)}
   if(ss.pH!=null){r.pH=ss.pH;r.pL=ss.pL;r.pC=r.prev}}
  return r;
 }
 // Đóng cửa 60 cây gần nhất của mọi khung (cho bảng dự báo / cảnh báo)
 async function allCloses(sym,opt){
  const o={};
  await Promise.all(Object.keys(TF).map(async t=>{try{o[t]=(await candles(sym,t,60,opt)).map(c=>c[4])}catch(e){o[t]=[]}}));
  return o;
 }

 // ---------- Giá hiện tại & tỷ giá ----------
async function price(sym,opt){
 const f=F(opt),sp=SRC[sym],Q=[];
 if(sp.perp)FAPI.forEach(h=>Q.push(['Binance '+sp.perp,async()=>{const j=await get(h+'/fapi/v1/ticker/price?symbol='+sp.perp,f,4000);if(!(+j.price>0))throw new Error('trống');return+j.price}]));
 if(sp.spot)SPOT.forEach(h=>Q.push(['Binance '+sp.spot,async()=>{const j=await get(h+'/api/v3/ticker/price?symbol='+sp.spot,f,4000);if(!(+j.price>0))throw new Error('trống');return+j.price}]));
 Q.push(['gold-api.com',async()=>{const j=await get('https://api.gold-api.com/price/'+sym,f,5000);if(!(j&&j.price>0))throw new Error('trống');return j.price}]);
 let err;
 for(const[n,q]of Q){if(isBad('p'+n+Q.indexOf(q)))continue;try{return{p:await q(),src:n,t:Date.now()}}catch(e){err=e;bad['p'+n+Q.indexOf(q)]=Date.now()}}
 throw err||new Error('không lấy được giá');
}
// ---------- Kênh trực tiếp (WebSocket) của Binance: nhận TỪNG LỆNH khớp + nến đang chạy, không trễ ----------
function stream(h){
 if(typeof WebSocket==='undefined')return null;
 const syms=Object.keys(SRC).filter(k=>SRC[k].perp),map={};if(!syms.length)return null;syms.forEach(k=>map[SRC[k].perp.toLowerCase()]=k);
 const url='wss://fstream.binance.com/stream?streams='+syms.map(k=>SRC[k].perp.toLowerCase()+'@aggTrade').join('/'),kl=i=>syms.map(k=>SRC[k].perp.toLowerCase()+'@kline_'+i);
 let ws=null,stop=false,n=0,lastMsg=0,ivl=null,idc=1,timer=null;
 const send=o=>{try{if(ws&&ws.readyState===1)ws.send(JSON.stringify(o))}catch(e){}};
 function retry(){if(stop)return;clearTimeout(timer);timer=setTimeout(open,Math.min(15000,1000*Math.pow(2,Math.min(n++,4))))}
 function open(){if(stop)return;try{ws=new WebSocket(url)}catch(e){retry();return}
  ws.onopen=()=>{n=0;lastMsg=Date.now();h.onState&&h.onState(true);if(ivl)send({method:'SUBSCRIBE',params:kl(ivl),id:idc++})};
  ws.onmessage=ev=>{lastMsg=Date.now();let m;try{m=JSON.parse(ev.data)}catch(e){return}const d=m&&(m.data||m);if(!d)return;
   if(d.e==='aggTrade'){const s=map[String(d.s).toLowerCase()];if(s&&h.onPrice)h.onPrice(s,+d.p,d.T||d.E||Date.now(),+d.q)}
   else if(d.e==='kline'&&d.k){const s=map[String(d.s).toLowerCase()],k=d.k;if(s&&h.onKline)h.onKline(s,k.i,[Math.floor(k.t/1000),+k.o,+k.h,+k.l,+k.c,+k.v])}};
  ws.onclose=()=>{h.onState&&h.onState(false);retry()};ws.onerror=()=>{try{ws.close()}catch(e){}}}
 const wd=setInterval(()=>{if(ws&&ws.readyState===1&&Date.now()-lastMsg>20000){try{ws.close()}catch(e){}}},5000);
 open();
 return{alive:()=>!!ws&&ws.readyState===1&&Date.now()-lastMsg<8000,
  setInterval(i){if(ivl&&ivl!==i)send({method:'UNSUBSCRIBE',params:kl(ivl),id:idc++});ivl=i||null;if(i)send({method:'SUBSCRIBE',params:kl(i),id:idc++})},
  close(){stop=true;clearInterval(wd);clearTimeout(timer);try{ws.close()}catch(e){}}};
}
async function fx(opt){
  const f=F(opt),Q=[
   async()=>(await get('https://open.er-api.com/v6/latest/USD',f,6000)).rates.VND,
   async()=>(await get('https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json',f,6000)).usd.vnd];
  let err;
  for(const q of Q){try{const v=+await q();if(v>1000&&v<100000)return v}catch(e){err=e}}
  throw err||new Error('không lấy được tỷ giá');
 }

 const api={TF,SRC,klines,base,agg,align,candles,summary,summaryFor,allCloses,price,fx,stream,session};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.Feed=api;
})(typeof self!=='undefined'?self:this);
