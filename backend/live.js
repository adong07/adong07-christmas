import {WebSocketServer} from './ws/wrapper.mjs'
import {randomUUID,createHash} from 'node:crypto'

export const clean=(s,n)=>typeof s==='string'?[...s.replace(/[<>\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/gu,'').trim()].slice(0,n).join(''):''
const limit=(key,def,max)=>Math.max(1,Math.min(max,parseInt(process.env[key])||def))
const roomSize=limit('ROOM_SIZE',12,24),capacity=limit('MAX_PLAYERS',36,120)
const actions=['idle','walk','run','jump','wave','sit','dance','celebrate']
function send(c,m){
  if(c.ws.readyState!==1)return
  if(c.ws.bufferedAmount>131072)return c.ws.terminate()
  c.ws.send(typeof m==='string'?m:JSON.stringify(m))
}
function broadcast(room,m,skip){
  const packet=JSON.stringify(m)
  for(const c of room)if(c!==skip)send(c,packet)
}
export function live(server,store,onJoin){
  const rooms=new Map(),clients=new Set()
  const wss=new WebSocketServer({server,path:'/live',maxPayload:2048,perMessageDeflate:false,
    verifyClient:({origin,req})=>{
      try{return !origin||new URL(origin).host===req.headers.host}catch{return false}
    }})
  function join(c,m){
    const name=clean(m.name,12)
    if(!name||typeof m.token!=='string'||!/^\w{48}$/.test(m.token))return c.ws.close(1008,'Invalid profile')
    let n=1
    while(rooms.get(n)?.size>=roomSize)n++
    if(!rooms.has(n))rooms.set(n,new Set())
    const room=rooms.get(n)
    c.room=room;c.number=n
    c.owner=createHash('sha256').update(m.token).digest('hex')
    const occupied=new Set(Array.from(room,x=>x.slot))
    let slot=0
    while(occupied.has(slot))slot++
    c.slot=slot
    c.user={slot,id:randomUUID(),name,look:[0,1,2,3].includes(m.look)?m.look:0,
      pose:[slot%4*1.15-(slot%4>1?4.6:0),0,14.5-Math.floor(slot/4)*1.15,3.14,'idle']}
    room.add(c)
    try{onJoin?.({name,room:n,ip:c.ip,ua:c.ua})}catch{}
    send(c,{t:'hello',me:c.user.id,room:n,users:Array.from(room,x=>x.user)})
    broadcast(room,{t:'join',user:c.user},c)
    store?.sync(c,send)
  }
  wss.on('connection',(ws,req)=>{
    ws.on('error',()=>ws.terminate())
    if(clients.size>=capacity)return ws.close(1013,'Full')
    const fwd=req?.headers?.['x-forwarded-for']
    const ip=((typeof fwd==='string'&&fwd.split(',')[0].trim())||req?.socket?.remoteAddress||'').replace(/^::ffff:/,'').slice(0,64)
    const c={ws,alive:true,created:Date.now(),lastChat:0,lastMove:0,queue:0,budget:32,seen:new Map(),version:0,ip,ua:req?.headers?.['user-agent']||''}
    clients.add(c)
    ws.on('pong',()=>c.alive=true)
    ws.on('close',()=>{
      clients.delete(c)
      if(!c.room)return
      c.room.delete(c)
      broadcast(c.room,{t:'leave',id:c.user.id})
      for(const other of c.room)other.seen.delete(c.user.id)
      if(!c.room.size)rooms.delete(c.number)
    })
    ws.on('message',(raw,binary)=>{
      if(binary||--c.budget<0)return ws.close(1008,'Limit')
      let m
      try{m=JSON.parse(raw)}catch{return}
      if(!m||typeof m.t!=='string')return
      if(!c.room)return m.t==='join'?join(c,m):ws.close(1008)
      const now=Date.now()
      if(m.t==='move'){
        const a=m.pose
        if(now-c.lastMove<75||!Array.isArray(a)||a.length!==5||!a.slice(0,4).every(Number.isFinite)||
          Math.hypot(a[0],a[2])>27.1||a[1]<0||a[1]>2||Math.abs(a[3])>7||!actions.includes(a[4]))return
        c.user.pose=a;c.lastMove=now;c.version++;return
      }
      if(m.t==='chat'){
        const text=clean(m.text,100)
        if(!text)return
        if(now-c.lastChat<900)return send(c,{t:'notice',text:'发送太快了，请稍等'})
        c.lastChat=now
        return broadcast(c.room,{t:'chat',id:c.user.id,name:c.user.name,text})
      }
      if(store)store.handle(c,m,clients,send)
    })
  })
  let tick=0
  setInterval(()=>{
    tick++
    for(const c of clients){
      c.budget=Math.min(32,c.budget+2)
      if(!c.room){if(Date.now()-c.created>10000)c.ws.terminate();continue}
      if(tick%160===0){
        if(c.ws.readyState!==1)continue
        if(!c.alive){c.ws.terminate();continue}
        c.alive=false;c.ws.ping()
      }
      const updates=[]
      for(const peer of c.room){
        if(peer===c||!peer.version||c.seen.get(peer.user.id)===peer.version)continue
        const a=c.user.pose,b=peer.user.pose
        if(tick%4&&((a[0]-b[0])**2+(a[2]-b[2])**2>144))continue
        updates.push([peer.slot,b]);c.seen.set(peer.user.id,peer.version)
      }
      if(updates.length)send(c,{t:'moves',updates})
    }
  },125).unref()
}
