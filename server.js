// Chạy: node server.js  (cần Node 18+)  → mở http://localhost:3000
if(typeof fetch!=='function'){console.error('Cần Node 18 trở lên. Bản hiện tại: '+process.version);process.exit(1)}
const PORT=process.env.PORT||3000;
const http=require('http'),fs=require('fs'),path=require('path');
const SYM={XAU:{y:'GC=F'},XAG:{y:'SI=F'}};
const TF={'30s':{b:30},'1m':{i:'1m',r:'1d',b:60},'5m':{i:'1m',r:'1d',b:300},'10m':{i:'1m',r:'5d',b:600},
'20m':{i:'5m',r:'5d',b:1200},'40m':{i:'5m',r:'5d',b:2400},'1h':{i:'60m',r:'1mo',b:3600},'1d':{i:'1d',r:'1y',b:86400},
'1w':{i:'1d',r:'5y',b:604800},'1M':{i:'1d',r:'10y',b:2592000},'1Q':{i:'1mo',r:'10y',b:7776000},'1Y':{i:'1mo',r:'max',b:31536000}};
const cache={},ticks={XAU:[],XAG:[]},live={};
const UA={'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36','Accept':'application/json'};
const inflight={};
async function yahoo(s,i,r){const k=s+i+r,c=cache[k];if(c&&Date.now()-c.t<60000)return c.d;if(inflight[k])return inflight[k];
 inflight[k]=(async()=>{let err;try{for(const h of ['query1','query2']){try{
  const u=`https://${h}.finance.yahoo.com/v8/finance/chart/${SYM[s].y}?interval=${i}&range=${r}`;
  const j=await(await fetch(u,{headers:UA,signal:AbortSignal.timeout(8000)})).json(),x=j.chart.result[0],q=x.indicators.quote[0];
  const rows=[];x.timestamp.forEach((t,n)=>{if(q.close[n]!=null)rows.push([t,q.open[n],q.high[n],q.low[n],q.close[n],q.volume?q.volume[n]||0:0])});
  const d={rows,prev:x.meta.chartPreviousClose,last:x.meta.regularMarketPrice};cache[k]={t:Date.now(),d};return d}catch(e){err=e}}
  if(c)return c.d;throw err}finally{delete inflight[k]}})();return inflight[k]}
function agg(rows,b){const m=new Map();for(const[t,o,h,l,c,v]of rows){const k=Math.floor(t/b);const a=m.get(k);
 if(!a)m.set(k,[k*b,o,h,l,c,v||0]);else{a[2]=Math.max(a[2],h);a[3]=Math.min(a[3],l);a[4]=c;a[5]+=v||0}}return[...m.values()]}
async function candles(s,tf,n=120){const f=TF[tf];if(!f)throw 0;
 const fromTicks=()=>agg(ticks[s].map(x=>[x.t,x.p,x.p,x.p,x.p,1]),f.b).slice(-n);
 if(tf==='30s')return fromTicks();
 try{return agg((await yahoo(s,f.i,f.r)).rows,f.b).slice(-n)}catch(e){const t=fromTicks();if(t.length)return t;throw e}}
async function summary(s){const d=(await yahoo(s,'1d','5y')).rows,m=(await yahoo(s,'1mo','max')).rows,L=d.at(-1),pc=d.length>1?d.at(-2)[4]:L[1],last=(live[s]&&live[s].p)||L[4];
 const ago=k=>d.length>k?d[d.length-1-k][4]:d[0][4],pct=b=>(last/b-1)*100,y=d.slice(-252);
 const P2=d.length>1?d.at(-2):L;return{prev:pc,pH:P2[2],pL:P2[3],pC:pc,open:L[1],dayH:L[2],dayL:L[3],w52H:Math.max(...y.map(r=>r[2])),w52L:Math.min(...y.map(r=>r[3])),
 r:{'1 Ngày':pct(pc),'1 Tuần':pct(ago(5)),'1 Tháng':pct(ago(21)),'3 Tháng':pct(ago(63)),'6 Tháng':pct(ago(126)),'1 Năm':pct(ago(252)),'5 năm':pct(d[0][4]),'Tối đa':pct(m[0][4])}}}
async function usdvnd(){const k='fxVND',c=cache[k];if(c&&Date.now()-c.t<60000)return c.d;
 try{const j=await(await fetch('https://query1.finance.yahoo.com/v8/finance/chart/VND=X?interval=1d&range=5d',{headers:UA,signal:AbortSignal.timeout(8000)})).json();const d=j.chart.result[0].meta.regularMarketPrice;cache[k]={t:Date.now(),d};return d}catch(e){return c?c.d:null}}
async function poll(){for(const s of Object.keys(SYM)){let ok=false;
 try{const j=await(await fetch('https://api.gold-api.com/price/'+s,{signal:AbortSignal.timeout(5000)})).json();
  if(j&&j.price){live[s]={p:j.price,t:Date.now(),src:'gold-api.com'};ticks[s].push({t:Math.floor(Date.now()/1000),p:j.price});if(ticks[s].length>3000)ticks[s].shift();ok=true}}
 catch(e){console.log('gold-api lỗi',s,e.message)}
 if(!ok){try{const d=await yahoo(s,'1m','1d');if(d.last)live[s]={p:d.last,t:Date.now(),src:'Yahoo Finance'}}catch(e){console.log('Yahoo lỗi',s,e.message)}}}}
const COMBOS=[['1m','1d'],['1d','5y'],['60m','1mo'],['1m','5d'],['5m','5d'],['1d','1y'],['1d','10y'],['1mo','10y'],['1mo','max']];
let warming=false;async function warm(){if(warming)return;warming=true;try{await usdvnd();for(const[i,r]of COMBOS)for(const s of Object.keys(SYM)){try{await yahoo(s,i,r)}catch(e){console.log('warm lỗi',s,i,r,e.message)}}}finally{warming=false}}
function pricesNow(){const o={};for(const s in SYM){const c=cache[s+'1m1d'];o[s]={...live[s],prev:c?c.d.prev:null}}const f=cache.fxVND;o.fx=f?f.d:null;return o}
let lastHit=Date.now();const KEEP=(+process.env.KEEP_HOURS||3)*3600e3;
if(process.env.RENDER_EXTERNAL_URL)setInterval(()=>{if(Date.now()-lastHit<KEEP)fetch(process.env.RENDER_EXTERNAL_URL+'/api/health').catch(()=>{})},10*60*1000);
const active=()=>Date.now()-lastHit<15*60e3;
setInterval(()=>{if(active())poll()},3000);poll();warm();setInterval(()=>{if(active())warm()},50000);
const send=(r,o,t='application/json')=>{r.writeHead(200,{'Content-Type':t,'Access-Control-Allow-Origin':'*'});r.end(typeof o==='string'?o:JSON.stringify(o))};
http.createServer(async(q,r)=>{const u=new URL(q.url,'http://x');try{
 if(u.pathname==='/api/health')return send(r,{ok:true,ready:!!(live.XAU&&live.XAU.p),t:Date.now()});
 if(u.pathname==='/'||u.pathname.startsWith('/api/')){if(!active()){poll();warm()}lastHit=Date.now()}
 if(u.pathname==='/api/price')return send(r,pricesNow());
 if(u.pathname==='/api/boot'){const s=u.searchParams.get('s')||'XAU',tf=u.searchParams.get('tf')||'5m',n=Math.min(600,+u.searchParams.get('n')||100);
  const[cs,a,b]=await Promise.all([candles(s,tf,n).catch(()=>[]),summary('XAU').catch(()=>null),summary('XAG').catch(()=>null)]);return send(r,{price:pricesNow(),sum:{XAU:a,XAG:b},candles:cs})}
 if(u.pathname==='/api/candles')return send(r,await candles(u.searchParams.get('s'),u.searchParams.get('tf'),Math.min(600,+u.searchParams.get('n')||120)));
 if(u.pathname==='/api/summary')return send(r,await summary(u.searchParams.get('s')));
 if(u.pathname==='/api/all'){const s=u.searchParams.get('s'),o={};
  await Promise.all(Object.keys(TF).map(async t=>{try{o[t]=(await candles(s,t)).slice(-60).map(c=>c[4])}catch(_){o[t]=[]}}));return send(r,o)}
 const F={'/':['index.html','text/html; charset=utf-8'],'/index.html':['index.html','text/html; charset=utf-8'],'/manifest.webmanifest':['manifest.webmanifest','application/manifest+json'],'/sw.js':['sw.js','application/javascript'],'/icon-192.png':['icon-192.png','image/png'],'/icon-512.png':['icon-512.png','image/png']}[u.pathname];
 if(!F){r.writeHead(404);return r.end('404')}
 r.writeHead(200,{'Content-Type':F[1],'Cache-Control':'no-cache'});r.end(fs.readFileSync(path.join(__dirname,F[0])))
}catch(e){console.log('Lỗi',u.pathname,e.message);r.writeHead(500,{'Access-Control-Allow-Origin':'*'});r.end('{"error":"upstream"}')}}).listen(PORT,'0.0.0.0',()=>{const url='http://localhost:'+PORT;console.log('Đã chạy: '+url+'  (đóng cửa sổ này để tắt)');
 const ips=[].concat(...Object.values(require('os').networkInterfaces())).filter(i=>i.family==='IPv4'&&!i.internal).map(i=>i.address);
 ips.forEach(ip=>console.log('  Điện thoại / TV cùng Wi-Fi mở: http://'+ip+':'+PORT));
 if(!process.env.PORT)try{require('child_process').exec((process.platform==='win32'?'start ""':process.platform==='darwin'?'open':'xdg-open')+' '+url)}catch(e){}});
