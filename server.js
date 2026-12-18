// 阿东的圣诞世界 v3 Render 后端：静态托管 + SSE 联机中继，零依赖
// 二进制资源（webp/glb）以 .b64 文本存放，请求时解码，方便纯文本推送 GitHub
const http=require('http'),fs=require('fs'),path=require('path');
const PORT=process.env.PORT||3000,ROOT=path.join(__dirname,'public');
const MIME={'.html':'text/html;charset=utf-8','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.json':'application/json','.webp':'image/webp','.glb':'model/gltf-binary','.hdr':'application/octet-stream','.mp3':'audio/mpeg'};
const clients=new Map(),players=new Map();
function send(res,obj){res.write('data: '+JSON.stringify(obj)+'\n\n');}
function broadcast(obj,except){for(const [id,r] of clients)if(id!==except)try{send(r,obj)}catch{}}
function roster(){const list=[...players.values()];for(const r of clients.values())try{send(r,{type:'roster',players:list})}catch{}}
setInterval(()=>{for(const r of clients.values())try{r.write(': ping\n\n')}catch{}},15000);
function body(req,cb){let d='';req.on('data',c=>{d+=c;if(d.length>16384)req.destroy();});req.on('end',()=>{try{cb(JSON.parse(d||'{}'))}catch{cb({})}});}
const clean=(s,n)=>String(s||'').slice(0,n);
http.createServer((req,res)=>{
 const u=new URL(req.url,'http://x');
 if(u.pathname==='/api/events'){
  const id=clean(u.searchParams.get('id'),64);
  let profile={};try{profile=JSON.parse(u.searchParams.get('profile')||'{}')}catch{}
  if(!/^[\w-]{8,64}$/.test(id)){res.writeHead(400);return res.end();}
  res.writeHead(200,{'content-type':'text/event-stream','cache-control':'no-cache',connection:'keep-alive','x-accel-buffering':'no'});
  clients.set(id,res);players.set(id,{id,profile});
  roster();
  req.on('close',()=>{clients.delete(id);setTimeout(()=>{if(!clients.has(id)&&players.delete(id))roster();},3000);});
  return;
 }
 if(u.pathname==='/api/send'&&req.method==='POST')return body(req,b=>{
  const type=clean(b.event,16),payload=b.payload||{};
  if(!['pose','chat','effect','profile'].includes(type)||!clients.has(payload.id)){res.writeHead(400);return res.end();}
  if(type==='profile'&&players.has(payload.id))players.get(payload.id).profile=payload.profile||{};
  broadcast({type,payload},payload.id);
  res.writeHead(200,{'content-type':'application/json'});res.end('{}');});
 if(u.pathname==='/api/state'){res.writeHead(200,{'content-type':'application/json'});
  return res.end(JSON.stringify({online:players.size,players:[...players.values()]}));}
 let file=path.join(ROOT,u.pathname==='/'?'index.html':decodeURIComponent(u.pathname));
 if(!file.startsWith(ROOT)){res.writeHead(403);return res.end();}
 const head={'content-type':MIME[path.extname(file)]||'application/octet-stream',
  'cache-control':file.endsWith('index.html')?'no-cache':'public,max-age=86400'};
 fs.readFile(file,(e,data)=>{
  if(!e){res.writeHead(200,head);return res.end(data);}
  fs.readFile(file+'.b64','utf8',(e2,b64)=>{
   if(e2){res.writeHead(404);return res.end('not found');}
   res.writeHead(200,head);res.end(Buffer.from(b64,'base64'));});});
}).listen(PORT,()=>console.log('listening',PORT));
