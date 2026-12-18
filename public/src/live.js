import * as T from '../vendor/three.module.min.js'
import {avatar} from './avatar.js'
export const $=id=>document.getElementById(id)
export function node(tag,text,cls){
  const n=document.createElement(tag)
  if(text!=null)n.textContent=text
  if(cls)n.className=cls
  return n
}
export function button(text,fn){
  const b=node('button',text,'choice')
  b.onclick=fn;return b
}
let notice
export function toast(text){
  $('toast').textContent=text
  clearTimeout(notice);notice=setTimeout(()=>$('toast').textContent='',3600)
}
function token(){
  const value=Array.from(crypto.getRandomValues(new Uint8Array(24)),v=>v.toString(16).padStart(2,'0')).join('')
  try{
    const key='village-identity'
    if(!localStorage.getItem(key))localStorage.setItem(key,value)
    return localStorage.getItem(key)
  }catch{return value}
}
function apply(p,a){[p.x,p.y,p.z,p.rot,p.act]=a}
export function online(game){
  let ws,profile,retry,delay=800,me,room,lastSent='',deadline=0,near
  const slots=new Map(),users=new Map(),identity=token(),projected=new T.Vector3()
  const panel=$('sheet'),content=$('content'),chat=$('chat'),input=$('message')
  const api={users,send,show,content,panel,get me(){return me},get near(){return near},get ready(){return !!me}}
  function show(title){
    $('heading').textContent=title
    content.replaceChildren()
    if(!panel.open)panel.showModal()
    panel.scrollTop=0
    game.lock(true)
    return content
  }
  panel.onclose=()=>game.lock(false)
  panel.onclick=e=>{if(e.target===panel)panel.close()}
  function send(data){
    if(ws?.readyState===1&&me){ws.send(JSON.stringify(data));return true}
    toast('正在连接圣诞村，请稍等');return false
  }
  function count(){
    $('online').textContent=me?'雪村 '+room+' · '+users.size+' 人':'连接中…'
    if(panel.open&&$('heading').textContent==='在线玩家')list()
  }
  function list(){
    const body=show('在线玩家')
    for(const u of users.values())body.append(button(u.name+(u.id===me?' · 我':''),()=>profileOf(u)))
  }
  function profileOf(u){
    const body=show(u.name)
    body.append(node('p',u.id===me?'这就是你':'雪村 '+room+' 的旅人'))
    if(u.id!==me){
      body.append(button('挥手问好',()=>{panel.close();game.action('wave')}))
      api.onProfile?.(u,body)
    }
  }
  $('online').onclick=list
  function add(u){
    const self=u.id===me
    const model=self?null:avatar(game.scene,u.look)
    const tag=node('button',null,'nametag')
    const bubble=node('span','','bubble')
    tag.append(bubble,node('b',u.name))
    tag.onclick=()=>profileOf(u)
    $('labels').append(tag)
    const current=self?game.p:{},target={}
    apply(target,u.pose)
    if(!self)apply(current,u.pose)
    Object.assign(u,{model,tag,bubble,current,target})
    users.set(u.id,u);slots.set(u.slot,u)
  }
  function remove(u){
    u.tag.remove();u.model?.dispose();clearTimeout(u.timeout)
    users.delete(u.id);slots.delete(u.slot)
  }
  function clear(){
    for(const u of users.values())remove(u)
    me=null;near=null;lastSent='';count()
  }
  function append(m){
    const u=users.get(m.id)
    if(u){
      u.bubble.textContent=m.text
      clearTimeout(u.timeout);u.timeout=setTimeout(()=>u.bubble.textContent='',5500)
    }
    const line=node('div')
    line.append(node('strong',m.name+'　'),node('span',m.text))
    const log=$('log')
    log.append(line)
    if(log.children.length>60)log.firstChild.remove()
    log.scrollTop=log.scrollHeight
    if(chat.hidden)toast(m.name+'　'+m.text)
  }
  function receive(m){
    if(m.t==='hello'){
      clear();me=m.me;room=m.room
      for(const u of m.users)add(u)
      if(!profile.spawned){
        apply(game.p,users.get(me).pose)
        profile.spawned=true
      }
      delay=800;count()
    }else if(m.t==='join'){add(m.user);count()}
    else if(m.t==='leave'){if(users.has(m.id))remove(users.get(m.id));count()}
    else if(m.t==='moves'){for(const [id,a] of m.updates)if(slots.has(id))apply(slots.get(id).target,a)}
    else if(m.t==='chat')append(m)
    else if(m.t==='notice'){if(api.message)api.message(m);else toast(m.text)}
    else api.message?.(m)
  }
  function connect(){
    if(!profile)return
    const socket=ws=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/live')
    socket.onopen=()=>socket===ws&&socket.send(JSON.stringify({t:'join',token:identity,name:profile.name,look:profile.look}))
    socket.onmessage=e=>{if(socket===ws)receive(JSON.parse(e.data))}
    socket.onclose=e=>{
      if(socket!==ws)return
      clear()
      $('online').textContent=e.code===1013?'已满 · 重试中':'正在重连'
      retry=setTimeout(connect,delay);delay=Math.min(12000,delay*1.65)
    }
  }
  function stop(){
    clearTimeout(retry)
    const old=ws;ws=null;old?.close()
    clear()
  }
  api.join=(name,look)=>{
    profile={name,look};$('log').replaceChildren()
    connect()
  }
  api.leave=()=>{profile=null;stop();chat.hidden=true;api.onLeave?.()}
  window.addEventListener('pagehide',stop)
  window.addEventListener('pageshow',()=>{if(profile&&!ws)connect()})
  function talk(open){
    chat.hidden=!open
    if(open)input.focus()
    else input.blur()
  }
  $('talk').onclick=()=>talk(chat.hidden)
  $('closeChat').onclick=()=>talk(false)
  $('compose').onsubmit=e=>{
    e.preventDefault()
    if(input.value.trim()&&send({t:'chat',text:input.value.trim()})){input.value='';input.focus()}
  }
  window.addEventListener('keydown',e=>{
    if(!profile||document.querySelector('dialog[open]'))return
    if(e.key==='Escape')talk(false)
    if(e.key==='Enter'&&document.activeElement!==input){e.preventDefault();talk(true)}
  })
  const ray=new T.Raycaster(),pointer=new T.Vector2()
  let down
  game.canvas.addEventListener('pointerdown',e=>down=e)
  game.canvas.addEventListener('pointerup',e=>{
    if(!down||Math.hypot(e.clientX-down.clientX,e.clientY-down.clientY)>6)return
    pointer.set(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2)
    ray.setFromCamera(pointer,game.camera)
    if(api.pick?.(ray))return
    for(const u of users.values())if(u.model?.root.visible&&ray.intersectObject(u.model.root,true).length){
      profileOf(u);break
    }
  })
  game.hooks.tick=(p,dt,visible,groupYaw)=>{
    const now=performance.now()
    if(me&&now>=deadline){
      deadline=now+125
      const pose=[p.x,p.y,p.z,p.rot%(Math.PI*2)].map(v=>Math.round(v*100)/100)
      pose.push(p.act)
      const packet=JSON.stringify({t:'move',pose})
      if(packet!==lastSent&&ws.readyState===1&&ws.bufferedAmount<8192){ws.send(packet);lastSent=packet}
    }
    near=null
    let min=3
    for(const u of users.values()){
      const a=u.current,b=u.target,dist=Math.hypot(p.x-a.x,p.z-a.z)
      if(u.model){
        const f=1-Math.exp(-dt*(dist>12?5:13))
        for(const k of ['x','y','z'])a[k]+=(b[k]-a[k])*f
        a.rot+=Math.atan2(Math.sin(b.rot-a.rot),Math.cos(b.rot-a.rot))*f
        a.act=b.act
        u.model.root.visible=dist<32&&Math.hypot(game.camera.position.x-a.x,game.camera.position.z-a.z)>.83
        u.model.update(a,dt,dist<10)
        if(groupYaw!==null)u.model.root.rotation.y=groupYaw
        if(dist<min){near=u;min=dist}
      }
      projected.set(a.x,a.y+(a.act==='sit'?1.57:2.06),a.z).project(game.camera)
      u.tag.hidden=dist>17||Math.abs(projected.z)>1||(!u.model&&!visible)
      if(!u.tag.hidden)u.tag.style.transform='translate(-50%,-100%) translate('+Math.round((projected.x+1)*innerWidth*.5)+'px,'+Math.round((1-projected.y)*innerHeight*.5)+'px)'
    }
    api.tick?.(p,near)
  }
  api.openNear=()=>near&&profileOf(near)
  return api
}
