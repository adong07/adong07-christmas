// 阿东的圣诞世界 Render 后端：静态托管 + SSE 联机（聊天/位置/在线），零依赖
const http=require('http'),fs=require('fs'),path=require('path');
const PORT=process.env.PORT||3000,ROOT=path.join(__dirname,'public');
const MIME={'.html':'text/html;charset=utf-8','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.json':'application/json'};
const clients=new Map(),players=new Map(),chatLog=[];
function send(res,obj){res.write('data: '+JSON.stringify(obj)+'\n\n');}
function broadcast(obj){for(const r of clients.values())try{send(r,obj)}catch{}}
function broadcastPlayers(){broadcast({type:'players',players:[...players.values()]});}
setInterval(()=>{for(const r of clients.values())try{r.write(': ping\n\n')}catch{}},15000);
setInterval(()=>{const now=Date.now();let changed=false;
 for(const [id,p] of players)if(now-p.at>20000&&!clients.has(id)){players.delete(id);changed=true;}
 if(changed)broadcastPlayers();},10000);
function body(req,cb){let d='';req.on('data',c=>{d+=c;if(d.length>8192)req.destroy();});req.on('end',()=>{try{cb(JSON.parse(d||'{}'))}catch{cb({})}});}
const clean=(s,n)=>String(s||'').slice(0,n);
http.createServer((req,res)=>{
 const u=new URL(req.url,'http://x');
 if(u.pathname==='/api/events'){
  const id=clean(u.searchParams.get('id'),64),name=clean(u.searchParams.get('name'),18)||'访客',outfit=clean(u.searchParams.get('outfit'),16);
  if(!id){res.writeHead(400);return res.end();}
  res.writeHead(200,{'content-type':'text/event-stream','cache-control':'no-cache',connection:'keep-alive','x-accel-buffering':'no'});
  const isNew=!players.has(id);
  clients.set(id,res);
  players.set(id,{...(players.get(id)||{house:'town',x:0,z:0,y:0,rot:0}),id,name,outfit,at:Date.now()});
  send(res,{type:'players',players:[...players.values()]});
  for(const m of chatLog.slice(-30))send(res,m);
  if(isNew)broadcast({type:'join',name});
  broadcastPlayers();
  req.on('close',()=>{clients.delete(id);setTimeout(()=>{if(!clients.has(id)&&players.delete(id)){broadcast({type:'leave',name});broadcastPlayers();}},3000);});
  return;
 }
 if(u.pathname==='/api/move'&&req.method==='POST')return body(req,b=>{
  const id=clean(b.id,64);if(!id||!players.has(id)){res.writeHead(200,{'content-type':'application/json'});return res.end('{}');}
  const num=(v,a,z)=>Math.max(a,Math.min(z,Number(v)||0));
  Object.assign(players.get(id),{name:clean(b.name,18)||'访客',outfit:clean(b.outfit,16),house:clean(b.house,16),
   x:num(b.x,-8,8),z:num(b.z,-8,8),y:num(b.y,0,3),rot:num(b.rot,-7,7),wave:!!b.wave,sit:!!b.sit,at:Date.now()});
  broadcastPlayers();
  res.writeHead(200,{'content-type':'application/json'});res.end('{}');});
 if(u.pathname==='/api/chat'&&req.method==='POST')return body(req,b=>{
  const text=clean(b.text,200).trim();if(!text){res.writeHead(400);return res.end();}
  const m={type:'chat',name:clean(b.name,18)||'访客',text,at:Date.now()};
  chatLog.push(m);if(chatLog.length>100)chatLog.shift();
  broadcast(m);
  res.writeHead(200,{'content-type':'application/json'});res.end('{}');});
 if(u.pathname==='/api/state'){res.writeHead(200,{'content-type':'application/json'});
  return res.end(JSON.stringify({online:players.size,players:[...players.values()]}));}
 let file=path.join(ROOT,u.pathname==='/'?'index.html':decodeURIComponent(u.pathname));
 if(!file.startsWith(ROOT)){res.writeHead(403);return res.end();}
 fs.readFile(file,(e,data)=>{if(e){res.writeHead(404);return res.end('not found');}
  res.writeHead(200,{'content-type':MIME[path.extname(file)]||'application/octet-stream',
   'cache-control':file.endsWith('index.html')?'no-cache':'public,max-age=86400'});res.end(data);});
}).listen(PORT,()=>console.log('christmas world on',PORT));
