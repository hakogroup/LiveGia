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
const cache={},ticks={XAU:[],XAG:[]},live={},jump={};
// Căn số liệu lịch sử của Yahoo theo giá Webgia: off = (giá Webgia) - (giá Yahoo cùng lúc), chỉ dùng khi giá hiện tại đang lấy từ Webgia
const off={XAU:0,XAG:0},offT={XAU:0,XAG:0};
const SH=s=>(off[s]&&Date.now()-offT[s]<10*60e3)?off[s]:0;
const shiftRows=(s,rows)=>{const o=SH(s);return o?rows.map(r=>[r[0],r[1]==null?r[1]:r[1]+o,r[2]==null?r[2]:r[2]+o,r[3]==null?r[3]:r[3]+o,r[4]+o,r[5]]):rows};
const wgPrev=()=>(typeof tv!=='undefined'&&tv.prev.XAU&&Date.now()-tv.t<5*60e3)?tv.prev.XAU:(typeof wg!=='undefined'&&wg.prev&&Date.now()-wg.tOk<5*60e3)?wg.prev:null; // giá đóng cửa hôm trước theo Webgia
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
 const order=[yahooCandles]; // chỉ Yahoo XAUUSD=X / XAGUSD=X (giao ngay), không dùng futureslet best=[],err;
 for(const fn of order){try{const r=await fn(s,tf,n);if(r.length>=Math.min(n,60))return r;if(r.length>best.length)best=r}catch(e){err=e;console.log('nến',fn.name,s,tf,'lỗi:',e.message)}}
 if(best.length>=5)return best;const t=fromTicks().slice(-n);if(t.length)return t;if(best.length)return best;throw err||new Error('không có dữ liệu nến')}
async function summary(s){let d,m;
 try{d=shiftRows(s,(await yahoo(s,'1d','5y')).rows);m=shiftRows(s,(await yahoo(s,'1mo','max')).rows);if(d.length<2)throw new Error('ít nến')}
 catch(e){throw e}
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
const WEBGIA=process.env.WEBGIA_URL||'https://webgia.com/gia-vang/the-gioi/';let wg={p:null,prev:null,tTry:0,tOk:0,err:null,hold:0};const WG_MS=+process.env.WEBGIA_MS||1000;
const qWebgia=async()=>{if(Date.now()<wg.hold||Date.now()-wg.tTry<WG_MS){if(wg.p&&Date.now()-wg.tOk<60000)return wg.p;throw new Error(wg.err||'webgia chờ thử lại')}
 wg.tTry=Date.now();
 try{const r=await fetch(WEBGIA,{headers:{...UA,'Accept':'text/html'},signal:AbortSignal.timeout(6000)});if(!r.ok)throw new Error('HTTP '+r.status);
  const h=await r.text(),k=h.indexOf('Xem trực tiếp giá vàng thế giới'),seg=k>=0?h.slice(k,k+1200):h,re=/\$\s*(\d{1,3}(?:,\d{3})*(?:\.\d+)?)/g;
  for(const src of [seg,h])for(const m of src.matchAll(re)){const v=parseFloat(m[1].replace(/,/g,''));if(v>=1000&&v<=20000){const cm=src.slice(m.index+m[0].length,m.index+m[0].length+160).match(/([-+\u2212]\s*\d[\d,]*(?:\.\d+)?)/),c=cm?parseFloat(cm[1].replace(/[\s,]/g,'').replace('−','-')):null;
   wg.prev=(c!=null&&!isNaN(c)&&Math.abs(c)<v*0.1)?+(v-c).toFixed(2):null;wg.p=v;wg.tOk=Date.now();wg.err=null;wg.hold=0;return v}}
  throw new Error('không đọc được số $ trên webgia (trang có thể đã đổi hoặc tải giá bằng JS)')}
 catch(e){wg.err=e.message;wg.hold=Date.now()+10000;throw e}};
const qYahoo=async s=>{const d=await yahoo(s,'1m','1d');if(!(d.last>0))throw new Error('trống');return d.last};
// ===== Giá giao ngay: mỗi nguồn lưu riêng (SRCS). Vòng NHANH mỗi 1 giây: Webgia + Swissquote. Vòng CHẬM mỗi 5 giây: gold-api, Yahoo, Binance dự phòng.
// Nguồn nào về trước thì chọn lại giá ngay và ĐẨY về trình duyệt (SSE /api/stream), không chờ nguồn chậm nhất như trước.
const SRCS={XAU:{},XAG:{}},errT={},busy={},clients=new Set();
const isSlow=n=>n==='gold-api.com'||n==='Yahoo Finance'||/^Binance/.test(n);
function note(s,name,p,t){const o=SRCS[s][name],T=t||Date.now(),same=o&&o.p===p;SRCS[s][name]={p,t:T,c:same?o.c:T,n:(o?o.n:0)+(same?0:1)}}
const logOnce=(k,e)=>{if(Date.now()-(errT[k]||0)>30000){errT[k]=Date.now();console.log(k+' lỗi:',e&&e.message||e)}};
async function grab(s,name,fn){const k=s+name;if(busy[k])return;busy[k]=1;try{note(s,name,await fn(s));choose(s)}catch(e){logOnce(name+' '+s,e)}finally{busy[k]=0}}
async function grabWg(){if(busy.wg)return;busy.wg=1;const b0=wg.tOk;try{await qWebgia();if(wg.tOk!==b0){note('XAU','Webgia (Kitco)',wg.p,wg.tOk);choose('XAU')}}catch(e){logOnce('Webgia (Kitco) XAU',e)}finally{busy.wg=0}}
// ===== TradingView FX_IDC XAUUSD/XAGUSD: ĐÚNG nguồn của khung giá trên Webgia, đẩy từng tick qua WebSocket (không quét HTML nữa vì trang HTML bị cache nên giá đứng im rồi nhảy) =====
const tv={t:0,prev:{},lp:{},bid:{},ask:{},err:null,on:false},TVSYM={'FX_IDC:XAUUSD':'XAU','FX_IDC:XAGUSD':'XAG'};
let WSK=null,WSLIB=false;try{WSK=require('ws');WSLIB=true}catch(e){WSK=typeof WebSocket==='function'?WebSocket:null}
let tvTry=0;
function tvStart(){if(!WSK||process.env.TV_OFF){tv.err='thiếu thư viện ws: chạy npm install';return}
 let ws,last=Date.now(),dead=false;const sid='qs_'+Math.random().toString(36).slice(2,14);
 const fr=m=>'~m~'+m.length+'~m~'+m,tx=(m,p)=>{try{ws.send(fr(JSON.stringify({m,p})))}catch(e){}};
 const retry=()=>{if(dead)return;dead=true;tv.on=false;try{ws.close()}catch(e){}setTimeout(tvStart,Math.min(15000,1000*Math.pow(2,Math.min(tvTry++,4))))};
 try{ws=WSLIB?new WSK((process.env.TV_URL||'wss://data.tradingview.com/socket.io/websocket?from=symbols%2FXAUUSD%2F'),{headers:{'Origin':'https://www.tradingview.com','User-Agent':UA['User-Agent']}}):new WSK(process.env.TV_URL||'wss://data.tradingview.com/socket.io/websocket')}catch(e){tv.err=e.message;return setTimeout(tvStart,5000)}
 ws.addEventListener('open',()=>{tvTry=0;tv.on=true;tv.err=null;last=Date.now();tx('set_auth_token',['unauthorized_user_token']);tx('quote_create_session',[sid]);
  tx('quote_set_fields',[sid,'lp','bid','ask','prev_close_price','lp_time','ch','chp']);Object.keys(TVSYM).forEach(k=>tx('quote_add_symbols',[sid,k]))});
 ws.addEventListener('message',ev=>{last=Date.now();const raw=String(ev.data);
  for(const part of raw.split(/~m~\d+~m~/)){if(!part)continue;
   if(/^~h~\d+$/.test(part)){try{ws.send(fr(part))}catch(e){}continue}
   let j;try{j=JSON.parse(part)}catch(e){continue}
   if(j&&j.m==='qsd'&&j.p&&j.p[1]&&j.p[1].v){const s=TVSYM[j.p[1].n],v=j.p[1].v;if(!s)continue;
    if(v.prev_close_price>0)tv.prev[s]=v.prev_close_price;if(v.bid>0)tv.bid[s]=v.bid;if(v.ask>0)tv.ask[s]=v.ask;
    if(v.lp>0){tv.lp[s]=v.lp;tv.t=Date.now();note(s,'TradingView FX_IDC',v.lp);choose(s)}}}});
 ws.addEventListener('close',retry);ws.addEventListener('error',e=>{tv.err=(e&&e.message)||'lỗi kết nối';retry()});
 const wd=setInterval(()=>{if(dead){clearInterval(wd);return}if(Date.now()-last>20000)retry()},5000)}
const tvLive=()=>tv.on&&Date.now()-tv.t<8000;
const pollFast=()=>{if(TV_ONLY)return;for(const s of Object.keys(SYM))grab(s,'Swissquote',qSwiss);if(!tvLive())grabWg()};
function pollSlow(){if(TV_ONLY)return;for(const s of Object.keys(SYM)){grab(s,'gold-api.com',qGoldApi);grab(s,'Yahoo Finance',qYahoo);
}}
// Chọn giá: Webgia ưu tiên số 1 (bỏ nếu lệch >3% so với các nguồn còn lại); nguồn khác lệch >0,4% so với trung vị (khi có ≥3 nguồn) thì loại
// CHỈ DÙNG TradingView FX_IDC (giống Webgia). Muốn bật lại các nguồn phụ: đặt biến môi trường ANY_SRC=1
const TV_ONLY=!process.env.ANY_SRC;
function choose(s){const now=Date.now(),ok=[];
 for(const n in SRCS[s]){if(TV_ONLY&&!/^TradingView/.test(n))continue;const o=SRCS[s][n];if(now-o.t<(/^TradingView/.test(n)?6e3:isSlow(n)?90e3:15e3))ok.push({src:n,p:o.p,c:o.c,n:o.n})}
 if(!ok.length)return;
 const wgx=ok.find(x=>x.src.startsWith('TradingView'))||ok.find(x=>x.src.startsWith('Webgia')),rest=ok.filter(x=>x!==wgx),ps=rest.map(x=>x.p).sort((a,b)=>a-b),med=ps.length?ps[Math.floor((ps.length-1)/2)]:wgx.p;
 const dev=(a,b)=>Math.abs(a/b-1),L0=live[s],fresh=L0&&now-L0.t<60e3;
 // TradingView/Webgia chỉ nhận khi gần các nguồn còn lại (≥2 nguồn: lệch <0,5%; chỉ 1 nguồn: <3%)
 const wgOk=wgx&&(!rest.length||dev(wgx.p,med)<(rest.length>=2?0.005:0.03));
 // Mốc tham chiếu để loại nguồn lạ: giá TradingView nếu hợp lệ, không thì giá đang hiển thị, không thì trung vị
 const ref=wgOk?wgx.p:(fresh?L0.p:med),PRI={'Swissquote':0,'gold-api.com':1,'Yahoo Finance':2},pr=x=>PRI[x.src]!==undefined?PRI[x.src]:3;
 const good=rest.filter(x=>dev(x.p,ref)<0.004).sort((a,b)=>pr(a)-pr(b));
 let pick=wgOk?wgx:good[0];
 if(!pick){ // không nguồn nào khớp mốc: giữ giá cũ nếu còn mới, hết cách mới lấy nguồn ưu tiên cao nhất
  if(fresh&&now-L0.t<30e3)return;
  pick=rest.slice().sort((a,b)=>pr(a)-pr(b))[0]||ok[0]}
 // Chặn giá nhảy đột ngột (>0,35% trong vài giây): chỉ chấp nhận khi giá mới giữ nguyên ≥3 giây qua ≥2 lần đọc
 if(L0&&now-L0.t<30e3&&dev(pick.p,L0.p)>0.0035){
  const J=jump[s];
  if(J&&dev(pick.p,J.p)<0.0015){J.n++;if(!(now-J.t>=3000&&J.n>=2))return;delete jump[s]}
  else{jump[s]={p:pick.p,t:now,n:1};return}
 }else delete jump[s];
 // Webgia đứng yên >30 giây trong khi Swissquote vẫn nhảy → Webgia chưa cập nhật, tạm dùng Swissquote
 if(pick===wgx&&now-wgx.c>30e3){const q=rest.find(x=>x.src==='Swissquote'&&now-x.c<10e3);if(q)pick=q}
 const prev=live[s];live[s]={p:pick.p,t:now,src:pick.src};
 if(s==='XAU'){const y=cache['XAU1m1d'],yl=y&&y.d.rows.length?y.d.rows.at(-1)[4]:null;
  if(pick===wgx&&yl&&Math.abs(pick.p/yl-1)<0.03){off.XAU=pick.p-yl;offT.XAU=now}else if(pick!==wgx)off.XAU=0}
 liveAll[s]={t:now,chosen:pick.src,sources:ok,median:med};
 const sec=Math.floor(now/1000),T=ticks[s],L=T[T.length-1];if(L&&L.t===sec)L.p=pick.p;else{T.push({t:sec,p:pick.p});if(T.length>9000)T.shift()}
 if(!prev||prev.p!==pick.p||prev.src!==pick.src)bcast(s)}
function bcast(s){if(!clients.size)return;const m='data: '+JSON.stringify({[s]:priceOf(s)})+'\n\n';for(const c of clients){try{c.write(m)}catch(e){clients.delete(c)}}}
const COMBOS=[['1m','1d'],['1d','5y'],['1mo','max']],BASES=['1m','5m','1h','1d','1w','1M'];
let warming=false;async function warm(){if(warming)return;warming=true;try{await usdvnd();
 for(const s of Object.keys(SYM)){for(const[i,r]of COMBOS){try{await yahoo(s,i,r)}catch(e){console.log('Yahoo lỗi',s,i,r,e.message)}}
  }}finally{warming=false}}
function priceOf(s){const c=cache[s+'1m1d'];return{...live[s],prev:(s==='XAU'&&wgPrev())||(c?c.d.prev+SH(s):null)}}
function pricesNow(){const o={};for(const s in SYM)o[s]=priceOf(s);const f=cache.fxVND;o.fx=f?f.d:null;o.vn=vnNow();return o}
let lastHit=Date.now();const KEEP=(+process.env.KEEP_HOURS||3)*3600e3;
if(process.env.RENDER_EXTERNAL_URL)setInterval(()=>{if(Date.now()-lastHit<KEEP)fetch(process.env.RENDER_EXTERNAL_URL+'/api/health').catch(()=>{})},10*60*1000);
const active=()=>clients.size>0||Date.now()-lastHit<15*60e3;
setInterval(()=>{if(clients.size){lastHit=Date.now();for(const c of clients){try{c.write(': ping\n\n')}catch(e){clients.delete(c)}}}},15000);
let slowT=0,slowN=0;setInterval(()=>{if(active()){pollFast();if(++slowN%5===0)pollSlow()}else if(Date.now()-slowT>30000){slowT=Date.now();pollFast();pollSlow()}},1000);tvStart();pollFast();pollSlow();warm();pollVN();setInterval(()=>{if(active())pollVN()},60000);setInterval(()=>{if(active())warm()},50000);

const CHAT_KEY=process.env.ANTHROPIC_API_KEY||'',CHAT_MODEL=process.env.CHAT_MODEL||'claude-haiku-5-5',CHAT_URL=process.env.CHAT_URL||'https://api.anthropic.com/v1/messages',CHAT_HOUR=+process.env.CHAT_MAX_PER_HOUR||300;
const chatHits={},chatAll=[];
const SYSP='Bạn là trợ lý AI tích hợp trong trang web theo dõi giá vàng, bạc trực tuyến. Trả lời bằng tiếng Việt, ngắn gọn, dễ hiểu (thường dưới 150 từ), chỉ dùng văn bản thuần: không dùng markdown, không dùng dấu * hay #.\n'+
'Khối "DỮ LIỆU HIỆN TẠI" là số liệu thật vừa lấy từ trang: giá giao ngay thế giới XAU/USD và XAG/USD (đơn vị USD mỗi troy ounce), giá vàng trong nước PNJ/SJC (triệu đồng một lượng), tỷ giá USD/VND và các chỉ báo kỹ thuật. Khi trả lời về giá hay tín hiệu, dùng đúng các số đó; không tự bịa và không dùng số nhớ từ trước. Nếu thiếu số liệu thì nói rõ là chưa có.\n'+
'Bạn có thể giải thích khái niệm (RSI, MACD, Bollinger, giá giao ngay và hợp đồng tương lai, lượng, chỉ, ounce, chênh lệch giá trong nước và thế giới), phân tích xu hướng dựa trên số liệu được cung cấp, so sánh vàng với bạc, quy đổi đơn vị (1 lượng = 37,5 gam; 1 troy ounce = 31,1035 gam; 1 lượng ≈ 1,2057 troy ounce).\n'+
'Đây chỉ là công cụ tham khảo: không cam kết lợi nhuận. Khi được hỏi nên mua hay bán, đưa nhận định kỹ thuật kèm rủi ro và gợi ý quản lý vốn (cắt lỗ, tỷ lệ vốn), nhắc ngắn gọn rằng đây không phải lời khuyên đầu tư. Chỉ trả lời các chủ đề về vàng, bạc, thị trường, đầu tư cơ bản hoặc cách dùng trang này; câu hỏi ngoài lề thì từ chối lịch sự và mời hỏi lại về vàng bạc.';
const sendC=(r,c,o)=>{r.writeHead(c,{'Content-Type':'application/json','Access-Control-Allow-Origin':'*'});r.end(JSON.stringify(o))};
const readBody=q=>new Promise((ok,no)=>{let b='';q.on('data',c=>{b+=c;if(b.length>40000){no(new Error('quá lớn'));q.destroy()}});q.on('end',()=>ok(b));q.on('error',no)});
async function chatRoute(q,r){
 if(!CHAT_KEY)return sendC(r,503,{error:'nokey'});
 const ip=String(q.headers['x-forwarded-for']||q.socket.remoteAddress||'').split(',')[0].trim(),now=Date.now();
 if(Object.keys(chatHits).length>2000)for(const k in chatHits)if(!chatHits[k].length||now-chatHits[k][chatHits[k].length-1]>60e3)delete chatHits[k];
 const h=(chatHits[ip]=(chatHits[ip]||[]).filter(t=>now-t<60e3));
 if(h.length>=8)return sendC(r,429,{error:'rate',msg:'Bạn hỏi hơi nhanh, đợi vài giây rồi hỏi tiếp nhé.'});
 while(chatAll.length&&now-chatAll[0]>3600e3)chatAll.shift();
 if(chatAll.length>=CHAT_HOUR)return sendC(r,429,{error:'rate',msg:'Chatbot đã hết lượt trong giờ này, thử lại sau ít phút.'});
 let j;try{j=JSON.parse(await readBody(q)||'{}')}catch(e){return sendC(r,400,{error:'body'})}
 const qq=String(j.q||'').trim().slice(0,600),cx=String(j.ctx||'').slice(0,6000);if(!qq)return sendC(r,400,{error:'empty'});
 h.push(now);chatAll.push(now);
 const M=[];for(const m of Array.isArray(j.hist)?j.hist.slice(-6):[]){const role=m&&m.r==='a'?'assistant':'user',t=String(m&&m.t||'').slice(0,900);if(!t)continue;if(!M.length&&role!=='user')continue;if(M.length&&M[M.length-1].role===role)M[M.length-1].content+='\n'+t;else M.push({role,content:t})}
 const cur='DỮ LIỆU HIỆN TẠI (lấy lúc '+new Date().toISOString()+'):\n'+cx+'\n\nCÂU HỎI: '+qq;
 if(M.length&&M[M.length-1].role==='user')M[M.length-1].content+='\n\n'+cur;else M.push({role:'user',content:cur});
 try{const a=await fetch(CHAT_URL,{method:'POST',headers:{'content-type':'application/json','x-api-key':CHAT_KEY,'anthropic-version':'2023-06-01'},body:JSON.stringify({model:CHAT_MODEL,max_tokens:700,system:SYSP,messages:M}),signal:AbortSignal.timeout(30000)});
  const d=await a.json().catch(()=>({}));if(!a.ok)throw new Error((d&&d.error&&d.error.message)||('HTTP '+a.status));
  const text=(d.content||[]).filter(b=>b.type==='text').map(b=>b.text).join('\n').trim();return sendC(r,200,{a:text||'(AI không trả về nội dung)'})}
 catch(e){console.log('Chat lỗi',e.message);return sendC(r,502,{error:'upstream'})}}
const ttsCache=new Map();
const send=(r,o,t='application/json')=>{r.writeHead(200,{'Content-Type':t,'Access-Control-Allow-Origin':'*'});r.end(typeof o==='string'?o:JSON.stringify(o))};
http.createServer(async(q,r)=>{const u=new URL(q.url,'http://x');try{
 if(q.method==='OPTIONS'){r.writeHead(204,{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'GET,POST,OPTIONS','Access-Control-Allow-Headers':'Content-Type','Access-Control-Max-Age':'86400'});return r.end()}
 if(u.pathname==='/api/health')return send(r,{ok:true,ready:!!(live.XAU&&live.XAU.p),t:Date.now()});
 if(u.pathname==='/'||u.pathname.startsWith('/api/')){if(!active()){pollFast();pollSlow();warm();pollVN()}lastHit=Date.now()}
 if(u.pathname==='/api/stream'){r.writeHead(200,{'Content-Type':'text/event-stream; charset=utf-8','Cache-Control':'no-cache, no-transform','Connection':'keep-alive','X-Accel-Buffering':'no','Access-Control-Allow-Origin':'*'});
  try{q.socket.setNoDelay(true);q.socket.setTimeout(0)}catch(e){}
  r.write('retry: 2000\n\n');for(const s in SYM)if(live[s])r.write('data: '+JSON.stringify({[s]:priceOf(s)})+'\n\n');
  clients.add(r);q.on('close',()=>clients.delete(r));return}
 if(u.pathname==='/api/chat'&&q.method==='POST')return chatRoute(q,r);
 if(u.pathname==='/api/price')return send(r,pricesNow());
 if(u.pathname==='/api/vn')return send(r,vnNow());
 if(u.pathname==='/api/tts'){const q=(u.searchParams.get('q')||'').slice(0,200);if(!q){r.writeHead(400);return r.end()}
  let a=ttsCache.get(q);if(!a){const x=await fetch('https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=vi&q='+encodeURIComponent(q),{headers:{'User-Agent':UA['User-Agent'],'Referer':'https://translate.google.com/'},signal:AbortSignal.timeout(8000)});
   if(!x.ok)throw new Error('tts HTTP '+x.status);a=Buffer.from(await x.arrayBuffer());ttsCache.set(q,a);if(ttsCache.size>200)ttsCache.delete(ttsCache.keys().next().value)}
  r.writeHead(200,{'Content-Type':'audio/mpeg','Cache-Control':'public, max-age=86400','Access-Control-Allow-Origin':'*'});return r.end(a)}
 if(u.pathname==='/api/spot-debug'){const now=Date.now(),d={};for(const s in SRCS){d[s]={};for(const n in SRCS[s]){const o=SRCS[s][n];d[s][n]={p:o.p,tuoi_giay:+((now-o.t)/1e3).toFixed(1),doi_gia_cach_day_giay:+((now-o.c)/1e3).toFixed(1),so_lan_doi_gia:o.n}}}return send(r,{symbols:SYM,live:liveAll,nguon:d,nguoi_xem_sse:clients.size,tradingview:{noi:tv.on,loi:tv.err,tuoi_giay:tv.t?+((now-tv.t)/1e3).toFixed(1):null,lp:tv.lp,bid:tv.bid,ask:tv.ask},usdvnd:cache.fxVND?cache.fxVND.d:null})}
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
