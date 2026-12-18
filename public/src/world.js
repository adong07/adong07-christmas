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
  renderer.toneMappingExposure=1.14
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
  // 视角过渡：相机距离与 FOV 平滑插值，第一/第三人称切换不跳变
  let camDist=4.78,fovNow=52,bobPhase=0,landDip=0,wasAir=false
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
    if(renderer.shadowMap.enabled!==(q>=1)){
      renderer.shadowMap.enabled=q>=1
      renderer.shadowMap.needsUpdate=true
    }
    // 中档 1024 阴影、高档 2048，低档关阴影
    const moonLight=scene.children.find(o=>o.isDirectionalLight)
    if(moonLight){
      const size=q===2?2048:1024
      if(moonLight.shadow.mapSize.x!==size){
        moonLight.shadow.mapSize.set(size,size)
        moonLight.shadow.map?.dispose();moonLight.shadow.map=null
        renderer.shadowMap.needsUpdate=true
      }
    }
    camera.aspect=innerWidth/innerHeight
    // FOV 目标值在 move() 里平滑逼近（第一人称更宽、更有沉浸感）
    camera.fov=fovNow
    camera.updateProjectionMatrix()
    // 画质分档：低=关极光/弱环境光省电，中=极光开，高=阴影+全开
    if(scene.userData.aurora)scene.userData.aurora.visible=q>=1
    scene.environmentIntensity=[.26,.38,.46][q]
    if(scene.fog)scene.fog.density=[.021,.0175,.0155][q]
    renderer.toneMappingExposure=[1.08,1.14,1.18][q]
    const vig=document.getElementById('vignette')
    if(vig)vig.style.opacity=[.55,.85,1][q]
    const cap=Math.sqrt([520000,1100000,2400000][q]/(innerWidth*innerHeight))
    renderer.setPixelRatio(Math.min(devicePixelRatio,cap,(touch?[.85,1.15,1.6]:[.85,1.25,2])[q]))
    renderer.setSize(innerWidth,innerHeight,false)
  }
  window.addEventListener('resize',()=>configure(settings))
  function reset(){
    yaw=0;pitch=.161
    Object.assign(p,{x:0,y:0,z:14.5,rot:Math.PI,act:'idle'})
    gesture='';altitude=rise=0;camDist=third?4.78:0;landDip=0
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
    let targetDist=0
    if(third||group){
      // Walk the camera arm backwards and stop at the first occupied cell.
      for(let d=.16;d<=(group?6.8:4.78);d+=.12){
        if(!open(p.x+Math.sin(yaw)*d,p.z+Math.cos(yaw)*d))break
        targetDist=d
      }
    }
    // 距离平滑：切第一人称时相机缓缓推近，撞墙时快速收回不穿墙
    const rate=targetDist<camDist?16:5.5
    camDist+=(targetDist-camDist)*(1-Math.exp(-dt*rate))
    if(Math.abs(targetDist-camDist)<.01)camDist=targetDist
    const distance=camDist
    local.root.visible=distance>.55
    const first=distance<.55
    // FOV 平滑：第一人称更宽（横屏 66 / 竖屏 78），第三人称 52/72
    const portrait=camera.aspect<.9
    const fovTarget=(first?(portrait?78:66):(portrait?72:52))+(group?15:0)
    fovNow+=(fovTarget-fovNow)*(1-Math.exp(-dt*6))
    if(Math.abs(camera.fov-fovNow)>.05){camera.fov=fovNow;camera.updateProjectionMatrix()}
    const up=first?pitch:Math.min(.43,Math.max(-.44,pitch))
    // 第一人称走路浮动 + 落地缓冲，幅度克制防晕
    const speedNow=velocity.length()
    if(first&&speedNow>.3&&!altitude)bobPhase+=dt*(4.2+speedNow*1.1)
    const bob=first&&!altitude?Math.sin(bobPhase)*Math.min(1,speedNow/3.6)*.028:0
    if(wasAir&&!altitude)landDip=.09
    wasAir=!!altitude
    landDip*=Math.exp(-dt*7)
    const eye=first?1.62+p.y+bob-landDip:1.27+p.y
    const height=Math.max(.45,eye+distance*(.22-Math.sin(up)))
    c.set(p.x+Math.sin(yaw)*distance,height,p.z+Math.cos(yaw)*distance)
    // 第一人称加极轻微的移动倾斜（strafe roll），增强身体感
    const roll=first?T.MathUtils.clamp(-axis.x*.012-(key('KeyD','ArrowRight')-key('KeyA','ArrowLeft'))*.012,-.02,.02):0
    camera.rotation.set(up-(first?0:.12),yaw,roll)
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
    scene.userData.tickSky?.(elapsed)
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
