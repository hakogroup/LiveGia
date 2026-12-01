// Chạy: node server.js  (cần Node 18+)  → mở http://localhost:3000
if(typeof fetch!=='function'){console.error('Cần Node 18 trở lên. Bản hiện tại: '+process.version);process.exit(1)}
const PORT=process.env.PORT||3000;
const http=require('http'),fs=require('fs'),path=require('path');
const Feed=require('./feed.js');
const SYM={XAU:{y:process.env.XAU_SYMBOL||'XAUUSD=X'},XAG:{y:process.env.XAG_SYMBOL||'XAGUSD=X'}}; // chỉ dùng giá giao ngay (spot), KHÔNG dùng hợp đồng tương lai GC=F/SI=F
// Cấu hình Yahoo cho từng khung: i = khoảng nến Yahoo, r = phạm vi, a = cách gộp (số giây hoặc 'd','w','M','q','y')
const YF={'1m':{i:'1m',r:'5d',a:60},'5m':{i:'5m',r:'1mo',a:300},'10m':{i:'5m',r:'1mo',a:600},'20m':{i:'5m',r:'1mo',a:1200},'40m':{i:'5m',r:'1mo',a:2400},
'1h':{i:'60m',r:'3mo',a:3600},'1d':{i:'1d',r:'2y',a:'d'},'1w':{i:'1d',r:'10y',a:'w'},'1M':{i:'1mo',r:'max',a:'M'},'1Q':{i:'1mo',r:'max',a:'q'},'1Y':{i:'1mo',r:'max',a:'y'}};
const TFS=['30s'].concat(Object.keys(YF)),INTRA=new Set(['1m','5m','10m','20m','40m','1h']);
const cache={},ticks={XAU:[],XAG:[]},live={};
// Căn số liệu lịch sử của Yahoo theo giá Webgia: off = (giá Webgia) - (giá Yahoo cùng lúc), chỉ dùng khi giá hiện tại đang lấy từ Webgia
const off={XAU:0,XAG:0},offT={XAU:0,XAG:0};
const SH=s=>(off[s]&&Date.now()-offT[s]<10*60e3)?off[s]:0;
const shiftRows=(s,rows)=>{const o=SH(s);return o?rows.map(r=>[r[0],r[1]==null?r[1]:r[1]+o,r[2]==null?r[2]:r[2]+o,r[3]==null?r[3]:r[3]+o,r[4]+o,r[5]]):rows};
const wgPrev=()=>(typeof wg!=='undefined'&&wg.prev&&Date.now()-wg.tOk<5*60e3)?wg.prev:null; // giá đóng cửa hôm trước theo Webgia
const UA={'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36','Accept':'application/json'};
const inflight={};
async function yahoo(s,i,r){const k=s+i+r,c=cache[k];if(c&&Date.now()-c.t<60000)return c.d;if(inflight[k])return inflight[k];
 inflight[k]=(async()=>{let err;try{for(const sy of [SYM[s].y])for(const h of ['query1','query2']){try{
  const u=`https://${h}.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sy)}?interval=${i}&range=${r}`;
  const j=await(await fetch(u,{headers:UA,signal:AbortSignal.timeout(8000)})).json(),x=j.chart.result[0],q=x.indicators.quote[0];
  const rows=[];x.timestamp.forEach((t,n)=>{if(q.close[n]!=null){const c=q.close[n];rows.push([t,q.open[n]!=null?q.open[n]:c,q.high[n]!=null?q.high[n]:c,q.low[n]!=null?q.low[n]:c,c,q.volume?q.volume[n]||0:0])}});
  const d={rows,prev:x.meta.chartPreviousClose,last:x.meta.regularMarketPrice,sym:sy};cache[k]={t:Date.now(),d};return d}catch(e){err=e}}
  if(c)return c.d;throw err}finally{delete inflight[k]}})();return inflight[k]}
const agg=Feed.agg;
const spotNow=s=>live[s]&&Date.now()-live[s].t<5*60e3?live[s].p:null;
async function yahooCandles(s,tf,n){const f=YF[tf],d=await yahoo(s,f.i,f.r);return agg(shiftRows(s,d.rows),f.a).slice(-n)}
async function binCandles(s,tf,n){return Feed.candles(s,tf,n,{spot:spotNow(s)})}
// Nến ngắn (≤1 giờ): Binance trước (có khối lượng), Yahoo dự phòng. Nến dài (≥1 ngày): Yahoo trước (lịch sử dài), Binance dự phòng.
// Nếu cả hai đều lỗi thì mới dùng nến dựng từ tick của chính máy chủ.
async function candles(s,tf,n=120){const fromTicks=()=>agg(ticks[s].map(x=>[x.t,x.p,x.p,x.p,x.p,1]),30);
 if(tf==='30s')return fromTicks().slice(-n);if(!YF[tf])throw 0;
 const order=INTRA.has(tf)?[binCandles,yahooCandles]:[yahooCandles,binCandles];let best=[],err;
 for(const fn of order){try{const r=await fn(s,tf,n);if(r.length>=Math.min(n,60))return r;if(r.length>best.length)best=r}catch(e){err=e;console.log('nến',fn.name,s,tf,'lỗi:',e.message)}}
 if(best.length>=5)return best;const t=fromTicks().slice(-n);if(t.length)return t;if(best.length)return best;throw err||new Error('không có dữ liệu nến')}
async function summary(s){let d,m;
 try{d=shiftRows(s,(await yahoo(s,'1d','5y')).rows);m=shiftRows(s,(await yahoo(s,'1mo','max')).rows);if(d.length<2)throw new Error('ít nến')}
 catch(e){const sp=spotNow(s),[D,M]=await Promise.all([Feed.base(s,'1d'),Feed.base(s,'1M')]);d=Feed.align(D.rows,sp);m=Feed.align(M.rows,sp)}
 const pv=s==='XAU'?wgPrev():null;return Feed.summary(d,m,(live[s]&&live[s].p)||d.at(-1)[4],pv)}
const VN=require('./vn.js');if(process.env.PNJ_URL)VN.URLS.splice(0,VN.URLS.length,process.env.PNJ_URL);
let vnData=null,vnErr=null,vnLast=0,vnSample=null;const vnHist=[];
const vnFetch=(u,o)=>fetch(u,{...o,headers:{...UA,...(o&&o.headers),'Referer':'https://giavang.pnj.com.vn/','Origin':'https://giavang.pnj.com.vn'}});
async function pollVN(){if(Date.now()-vnLast<30000)return;vnLast=Date.now();
 try{const d=await VN.load(vnFetch,8000);vnData={items:d.items,updated:d.updated,t:Date.now()};vnSample=d.sample;vnErr=null;
  const v={};d.items.forEach(x=>v[x.key]=[x.buy,x.sell]);const L=vnHist.at(-1);
  if(!L||JSON.stringify(L.v)!==JSON.stringify(v)||Date.now()-L.t>10*60e3){vnHist.push({t:Date.now(),v});if(vnHist.length>3000)vnHist.shift()}}
 catch(e){vnErr=e.message;console.log('PNJ lỗi',e.message)}}
const vnNow=()=>vnData?{items:vnData.items,updated:vnData.updated,age:Date.now()-vnData.t,err:vnErr}:{items:[],err:vnErr||'đang tải'};
async function usdvnd(){const k='fxVND',c=cache[k];if(c&&Date.now()-c.t<60000)return c.d;
 try{const j=await(await fetch('https://query1.finance.yahoo.com/v8/finance/chart/VND=X?interval=1d&range=5d',{headers:UA,signal:AbortSignal.timeout(8000)})).json();const d=j.chart.result[0].meta.regularMarketPrice;cache[k]={t:Date.now(),d};return d}catch(e){return c?c.d:null}}
const SWISS=process.env.SWISS_URL||'https://forex-data-feed.swissquote.com/public-quotes/bboquotes/instrument/{S}/USD',GAPI=process.env.GOLDAPI_URL||'https://api.gold-api.com/price/{S}';
const liveAll={};
// Swissquote: báo giá giao ngay thời gian thực (bid/ask), lấy trung bình bid-ask
const qSwiss=async s=>{const j=await(await fetch(SWISS.replace('{S}',s),{headers:UA,signal:AbortSignal.timeout(4000)})).json();
 const sp=(j&&j[0]&&j[0].spreadProfilePrices)||[],m=sp.map(a=>(+a.bid+ +a.ask)/2).filter(x=>x>0);if(!m.length)throw new Error('không có báo giá');return m.reduce((a,b)=>a+b,0)/m.length};
const qGoldApi=async s=>{const j=await(await fetch(GAPI.replace('{S}',s),{signal:AbortSignal.timeout(5000)})).json();if(!j||!(j.price>0))throw new Error('trống');return j.price};
// Webgia.com (nguồn Kitco, giá spot XAU/USD): đọc con số $ ở ô "Giá vàng thế giới" trong HTML. Chỉ có vàng, không có bạc.
const WEBGIA=process.env.WEBGIA_URL||'https://webgia.com/gia-vang/the-gioi/';let wg={p:null,prev:null,tTry:0,tOk:0,err:null};
const qWebgia=async()=>{if(Date.now()-wg.tTry<10000){if(wg.p&&Date.now()-wg.tOk<60000)return wg.p;throw new Error(wg.err||'webgia chờ thử lại')}
 wg.tTry=Date.now();
 try{const r=await fetch(WEBGIA,{headers:{...UA,'Accept':'text/html'},signal:AbortSignal.timeout(6000)});if(!r.ok)throw new Error('HTTP '+r.status);
  const h=await r.text(),k=h.indexOf('Xem trực tiếp giá vàng thế giới'),seg=k>=0?h.slice(k,k+1200):h,re=/\$\s*(\d{1,3}(?:,\d{3})*(?:\.\d+)?)/g;
  for(const src of [seg,h])for(const m of src.matchAll(re)){const v=parseFloat(m[1].replace(/,/g,''));if(v>=1000&&v<=20000){const cm=src.slice(m.index+m[0].length,m.index+m[0].length+160).match(/([-+\u2212]\s*\d[\d,]*(?:\.\d+)?)/),c=cm?parseFloat(cm[1].replace(/[\s,]/g,'').replace('−','-')):null;
   wg.prev=(c!=null&&!isNaN(c)&&Math.abs(c)<v*0.1)?+(v-c).toFixed(2):null;wg.p=v;wg.tOk=Date.now();wg.err=null;return v}}
  throw new Error('không đọc được số $ trên webgia (trang có thể đã đổi hoặc tải giá bằng JS)')}
 catch(e){wg.err=e.message;throw e}};
const qYahoo=async s=>{const d=await yahoo(s,'1m','1d');if(!(d.last>0))throw new Error('trống');return d.last};
// Lấy cả 3 nguồn, loại nguồn lệch xa số đông (>0,4% so với trung vị khi có ≥3 nguồn), chọn theo thứ tự ưu tiên
async function poll(){for(const s of Object.keys(SYM)){
 const S=[['Swissquote',qSwiss],['gold-api.com',qGoldApi],['Yahoo Finance',qYahoo]];if(s==='XAU')S.unshift(['Webgia (Kitco)',qWebgia]);
 const R=await Promise.allSettled(S.map(x=>x[1](s))),ok=[];
 R.forEach((r,n)=>{if(r.status==='fulfilled')ok.push({src:S[n][0],p:r.value});else console.log(S[n][0]+' lỗi',s,r.reason&&r.reason.message)});
 if(!ok.length){try{const b=await Feed.price(s);ok.push({src:b.src,p:b.p})}catch(e){console.log('Binance giá lỗi',s,e.message)}}
 if(!ok.length)continue;
 const wgx=ok.find(x=>x.src.startsWith('Webgia')),rest=ok.filter(x=>x!==wgx),ps=rest.map(x=>x.p).sort((a,b)=>a-b),med=ps.length?ps[Math.floor((ps.length-1)/2)]:wgx.p;
 // Webgia được ưu tiên số 1; chỉ bỏ khi lệch >3% so với các nguồn còn lại (phòng đọc nhầm số). Các nguồn khác giữ luật cũ (lệch >0,4% so với trung vị thì loại)
 const pick=(wgx&&(!rest.length||Math.abs(wgx.p/med-1)<0.03))?wgx:(rest.find(x=>rest.length<3||Math.abs(x.p/med-1)<0.004)||rest[0]||ok[0]);
 live[s]={p:pick.p,t:Date.now(),src:pick.src};
 if(s==='XAU'){const y=cache['XAU1m1d'],yl=y&&y.d.rows.length?y.d.rows.at(-1)[4]:null;
  if(pick===wgx&&yl&&Math.abs(pick.p/yl-1)<0.03){off.XAU=pick.p-yl;offT.XAU=Date.now()}else if(pick!==wgx)off.XAU=0}liveAll[s]={t:Date.now(),chosen:pick.src,sources:ok,median:med};
 ticks[s].push({t:Math.floor(Date.now()/1000),p:pick.p});if(ticks[s].length>3000)ticks[s].shift()}}
const COMBOS=[['1m','1d'],['1d','5y'],['1mo','max']],BASES=['1m','5m','1h','1d','1w','1M'];
let warming=false;async function warm(){if(warming)return;warming=true;try{await usdvnd();
 for(const s of Object.keys(SYM)){for(const[i,r]of COMBOS){try{await yahoo(s,i,r)}catch(e){console.log('Yahoo lỗi',s,i,r,e.message)}}
  await Promise.all(BASES.map(b=>Feed.base(s,b,{spot:spotNow(s)}).catch(e=>console.log('Binance lỗi',s,b,e.message))))}}finally{warming=false}}
function pricesNow(){const o={};for(const s in SYM){const c=cache[s+'1m1d'];o[s]={...live[s],prev:(s==='XAU'&&wgPrev())||(c?c.d.prev+SH(s):null)}}const f=cache.fxVND;o.fx=f?f.d:null;o.vn=vnNow();return o}
let lastHit=Date.now();const KEEP=(+process.env.KEEP_HOURS||3)*3600e3;
if(process.env.RENDER_EXTERNAL_URL)setInterval(()=>{if(Date.now()-lastHit<KEEP)fetch(process.env.RENDER_EXTERNAL_URL+'/api/health').catch(()=>{})},10*60*1000);
const active=()=>Date.now()-lastHit<15*60e3;
let slowT=0;setInterval(()=>{if(active()||Date.now()-slowT>30000){slowT=Date.now();poll()}},3000);poll();warm();pollVN();setInterval(()=>{if(active())pollVN()},60000);setInterval(()=>{if(active())warm()},50000);
const ttsCache=new Map();
const send=(r,o,t='application/json')=>{r.writeHead(200,{'Content-Type':t,'Access-Control-Allow-Origin':'*'});r.end(typeof o==='string'?o:JSON.stringify(o))};
http.createServer(async(q,r)=>{const u=new URL(q.url,'http://x');try{
 if(u.pathname==='/api/health')return send(r,{ok:true,ready:!!(live.XAU&&live.XAU.p),t:Date.now()});
 if(u.pathname==='/'||u.pathname.startsWith('/api/')){if(!active()){poll();warm();pollVN()}lastHit=Date.now()}
 if(u.pathname==='/api/price')return send(r,pricesNow());
 if(u.pathname==='/api/vn')return send(r,vnNow());
 if(u.pathname==='/api/tts'){const q=(u.searchParams.get('q')||'').slice(0,200);if(!q){r.writeHead(400);return r.end()}
  let a=ttsCache.get(q);if(!a){const x=await fetch('https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=vi&q='+encodeURIComponent(q),{headers:{'User-Agent':UA['User-Agent'],'Referer':'https://translate.google.com/'},signal:AbortSignal.timeout(8000)});
   if(!x.ok)throw new Error('tts HTTP '+x.status);a=Buffer.from(await x.arrayBuffer());ttsCache.set(q,a);if(ttsCache.size>200)ttsCache.delete(ttsCache.keys().next().value)}
  r.writeHead(200,{'Content-Type':'audio/mpeg','Cache-Control':'public, max-age=86400','Access-Control-Allow-Origin':'*'});return r.end(a)}
 if(u.pathname==='/api/spot-debug')return send(r,{symbols:SYM,live:liveAll,usdvnd:cache.fxVND?cache.fxVND.d:null});
 if(u.pathname==='/api/vn-hist')return send(r,{h:vnHist});
 if(u.pathname==='/api/vn-debug')return send(r,{err:vnErr,age:vnData?Date.now()-vnData.t:null,urls:VN.URLS,parsed:vnData&&vnData.items,rawSample:vnSample});
 if(u.pathname==='/api/boot'){const s=u.searchParams.get('s')||'XAU',tf=u.searchParams.get('tf')||'5m',n=Math.min(600,+u.searchParams.get('n')||100);
  const[cs,a,b]=await Promise.all([candles(s,tf,n).catch(()=>[]),summary('XAU').catch(()=>null),summary('XAG').catch(()=>null)]);return send(r,{price:pricesNow(),sum:{XAU:a,XAG:b},candles:cs})}
 if(u.pathname==='/api/candles')return send(r,await candles(u.searchParams.get('s'),u.searchParams.get('tf'),Math.min(600,+u.searchParams.get('n')||120)));
 if(u.pathname==='/api/summary')return send(r,await summary(u.searchParams.get('s')));
 if(u.pathname==='/api/all'){const s=u.searchParams.get('s'),o={};
  await Promise.all(TFS.map(async t=>{try{o[t]=(await candles(s,t,60)).map(c=>c[4])}catch(_){o[t]=[]}}));return send(r,o)}
 const F={'/':['index.html','text/html; charset=utf-8'],'/index.html':['index.html','text/html; charset=utf-8'],'/manifest.webmanifest':['manifest.webmanifest','application/manifest+json'],'/sw.js':['sw.js','application/javascript'],'/vn.js':['vn.js','application/javascript'],'/feed.js':['feed.js','application/javascript'],'/icon-192.png':['icon-192.png','image/png'],'/icon-512.png':['icon-512.png','image/png']}[u.pathname];
 if(!F){r.writeHead(404);return r.end('404')}
 r.writeHead(200,{'Content-Type':F[1],'Cache-Control':'no-cache'});r.end(fs.readFileSync(path.join(__dirname,F[0])))
}catch(e){console.log('Lỗi',u.pathname,e.message);r.writeHead(500,{'Access-Control-Allow-Origin':'*'});r.end('{"error":"upstream"}')}}).listen(PORT,'0.0.0.0',()=>{const url='http://localhost:'+PORT;console.log('Đã chạy: '+url+'  (đóng cửa sổ này để tắt)');
 const ips=[].concat(...Object.values(require('os').networkInterfaces())).filter(i=>i.family==='IPv4'&&!i.internal).map(i=>i.address);
 ips.forEach(ip=>console.log('  Điện thoại / TV cùng Wi-Fi mở: http://'+ip+':'+PORT));
 if(!process.env.PORT)try{require('child_process').exec((process.platform==='win32'?'start ""':process.platform==='darwin'?'open':'xdg-open')+' '+url)}catch(e){}});
