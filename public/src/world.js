import * as T from '../vendor/three.module.min.js'
import {materials,stage,sky,snowfall} from './stage.js'
import {christmasTree,woodland,ground} from './winter.js'
import {wall} from './display.js'
import {avatar} from './avatar.js'
import {stardust} from './ambience.js'
import {square,chalet} from './village.js'

export async function createWorld(canvas,pad,settings,place){
  const gl=canvas.getContext('webgl2',{antialias:true,alpha:false,powerPreference:'high-performance'})
  if(!gl)throw new Error('WebGL2')
  const textures=await materials()
  const renderer=new T.WebGLRenderer({canvas,context:gl,antialias:true})
  renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.toneMappingExposure=1.05
  renderer.shadowMap.type=T.PCFSoftShadowMap
  renderer.shadowMap.autoUpdate=false
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(52,1,.045,145)
  camera.rotation.order='YXZ'
  const s=stage(scene,textures)
  sky(scene)
  woodland(s);christmasTree(s);square(s);chalet(s);wall(s);ground(s)
  const dust=stardust(scene),lights=s.finish(),snow=snowfall(scene)
  let yaw=0,pitch=0,frame=0,prev=0,elapsed=0,drag,stick,zone
  const p={x:0,y:0,z:14.5,rot:Math.PI,act:'idle'}
  let local,third=true,altitude=0,rise=0,gesture='',until=0
  const hooks={}
  let locked=false,group=false
  function groupPhoto(on){group=on;configure(settings)}
  function lock(v){locked=v;clear()}
  function jump(){
    if(altitude<=0){rise=5.4;gesture=''}
  }
  function action(name){
    gesture=name;until=name==='sit'?Infinity:elapsed+({dance:7,wave:3,celebrate:4}[name]||0)
  }
  function dress(look){
    local?.dispose()
    local=avatar(scene,look)
  }
  function view(){third=!third;return third}
  const keys=new Set(),velocity=new T.Vector2(),axis=new T.Vector2()
  const touch=matchMedia('(pointer:coarse)').matches
  function configure(options){
    settings=options
    const q=options.quality
    if(renderer.shadowMap.enabled!==(q===2)){
      renderer.shadowMap.enabled=q===2
      renderer.shadowMap.needsUpdate=true
    }
    camera.aspect=innerWidth/innerHeight
    camera.fov=(camera.aspect<.9?72:52)+(group?15:0)
    camera.updateProjectionMatrix()
    const cap=Math.sqrt([520000,1100000,2400000][q]/(innerWidth*innerHeight))
    renderer.setPixelRatio(Math.min(devicePixelRatio,cap,(touch?[.85,1.15,1.6]:[.85,1.25,2])[q]))
    renderer.setSize(innerWidth,innerHeight,false)
  }
  window.addEventListener('resize',()=>configure(settings))
  function reset(){
    yaw=0;pitch=.161
    Object.assign(p,{x:0,y:0,z:14.5,rot:Math.PI,act:'idle'})
    gesture='';altitude=rise=0
    camera.position.set(0,1.72,14.5)
    velocity.set(0,0)
  }
  function clear(){
    keys.clear();drag=null;stick=null;axis.set(0,0)
    pad.firstElementChild.style.transform=''
    velocity.set(0,0)
  }
  window.addEventListener('blur',clear)
  document.addEventListener('focusin',e=>{if(e.target.matches('input,textarea,select'))clear()})
  window.addEventListener('keydown',e=>{if(locked||!frame||e.target.matches('input,textarea,select'))return
    keys.add(e.code)
    if(e.code==='Space'){e.preventDefault();if(!e.repeat)jump()}
    if(e.code==='KeyV'&&!e.repeat)hooks.view?.()
    if(e.code==='KeyE'&&!e.repeat)hooks.interact?.()})
  window.addEventListener('keyup',e=>keys.delete(e.code))
  canvas.onpointerdown=e=>{
    if(drag)return
    canvas.setPointerCapture(e.pointerId);drag=e
  }
  canvas.onpointermove=e=>{
    if(e.pointerId!==drag?.pointerId)return
    const k=settings.speed*.24/innerHeight
    yaw+=(e.clientX-drag.clientX)*k
    pitch=T.MathUtils.clamp(pitch+(e.clientY-drag.clientY)*k,-1.33,1.39)
    drag=e
  }
  canvas.onlostpointercapture=e=>{if(drag?.pointerId===e.pointerId)drag=null}
  function moveStick(e){
    if(e.pointerId!==stick)return
    const b=pad.getBoundingClientRect()
    axis.set((e.clientX-b.left-b.width/2)/36,(e.clientY-b.top-b.height/2)/36).clampLength(0,1)
    pad.firstElementChild.style.transform='translate('+axis.x*35+'px,'+axis.y*35+'px)'
  }
  pad.onpointerdown=e=>{
    if(stick!=null)return
    pad.setPointerCapture(e.pointerId);stick=e.pointerId;moveStick(e)
  }
  pad.onpointermove=moveStick
  pad.onlostpointercapture=e=>{
    if(e.pointerId===stick){stick=null;axis.set(0,0);pad.firstElementChild.style.transform=''}
  }
  const key=(a,b)=>Number(keys.has(a)||keys.has(b))
  const target=new T.Vector2()
  function move(dt){
    const dx=axis.x+key('KeyD','ArrowRight')-key('KeyA','ArrowLeft')
    const dz=axis.y+key('KeyS','ArrowDown')-key('KeyW','ArrowUp')
    const speed=key('ShiftLeft','ShiftRight')||axis.length()>.94?6:3.6
    target.set(dx*Math.cos(yaw)+dz*Math.sin(yaw),dz*Math.cos(yaw)-dx*Math.sin(yaw)).clampLength(0,1).multiplyScalar(speed)
    velocity.lerp(target,1-Math.exp(-dt*14))
    const open=(x,z)=>Math.hypot(x,z)<27&&!s.barriers.some(([l,r,b,t])=>x>l&&x<r&&z>b&&z<t)
    if(open(p.x+velocity.x*dt,p.z))p.x+=velocity.x*dt
    if(open(p.x,p.z+velocity.y*dt))p.z+=velocity.y*dt
    const inside=p.x>4&&p.x<12&&p.z<0&&p.z>-8
    const now=inside?'圣诞小屋':Math.hypot(p.x,p.z)>15?'雪夜森林':'圣诞广场'
    if(now!==zone){place(now);zone=now}
    rise-=dt*13
    altitude=Math.max(0,altitude+rise*dt)
    if(!altitude)rise=0
    p.y=altitude+(inside?.1:0)
    const moving=velocity.length()>.28
    if(moving||elapsed>until)gesture=''
    p.act=altitude?'jump':moving?(speed>4?'run':'walk'):gesture||'idle'
    const face=moving?Math.atan2(velocity.x,velocity.y):gesture?yaw:yaw+Math.PI
    p.rot+=Math.atan2(Math.sin(face-p.rot),Math.cos(face-p.rot))*Math.min(1,dt*10)
    local.update(p,dt)
    const c=camera.position
    let distance=0
    if(third||group){
      // Walk the camera arm backwards and stop at the first occupied cell.
      for(let d=.16;d<=(group?6.8:4.78);d+=.12){
        if(!open(p.x+Math.sin(yaw)*d,p.z+Math.cos(yaw)*d))break
        distance=d
      }
    }
    local.root.visible=distance>.7
    const up=distance?Math.min(.43,Math.max(-.44,pitch)) : pitch
    const eye=distance?1.27+p.y:1.61+p.y+Math.sin(elapsed*8)*velocity.length()*.004
    const height=Math.max(.45,eye+distance*(.22-Math.sin(up)))
    c.set(p.x+Math.sin(yaw)*distance,height,p.z+Math.cos(yaw)*distance)
    camera.rotation.set(up-(distance?.12:0),yaw,0)
    camera.updateMatrixWorld()
    hooks.tick?.(p,dt,(third||group)&&local.root.visible,group?yaw:null)
  }
  function update(ms){
    const targetMs=touch?[32,24,15][settings.quality]:[32,15,0][settings.quality]
    if(frame&&ms-prev<targetMs){frame=requestAnimationFrame(update);return}
    const dt=Math.max(0,Math.min(.066,(ms-prev)/1000))
    prev=ms;elapsed+=dt
    move(dt)
    s.flicker(elapsed)
    dust(elapsed,canvas.height,settings.quality)
    lights(elapsed,canvas.height)
    snow(elapsed,canvas.height,settings.snow?[620,1700,3600][settings.quality]:0)
    renderer.render(scene,camera)
    frame=requestAnimationFrame(update)
  }
  function start(){
    if(frame)return
    prev=performance.now();update(prev)
  }
  function pause(){cancelAnimationFrame(frame);frame=0;clear()}
  function capture(){
    renderer.render(scene,camera)
    canvas.toBlob(blob=>{
      if(!blob)return
      const a=document.createElement('a')
      a.href=URL.createObjectURL(blob);a.download='圣诞屋-'+Date.now()+'.jpg'
      a.click()
      setTimeout(()=>URL.revokeObjectURL(a.href),10000)
    },'image/jpeg',.95)
  }
  return {configure,reset,start,pause,capture,scene,camera,hooks,p,dress,jump,view,action,lock,groupPhoto,canvas,barriers:s.barriers}
}
