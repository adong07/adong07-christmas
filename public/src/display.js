import * as T from '../vendor/three.module.min.js'
import {paint,tau} from './stage.js'

export function wall(s){
  const {box,m,block,spot,glow}=s
  for(let i=0;i<12;i++)box(m.wood,0xd09b65,-8,.19+i*.24,-.5,6.8,.238,.21)
  box(m.snow,0xffffff,-8,3.08,-.5,7.2,.23,.62)
  for(const x of [-11.25,-4.75])box(m.wood,0x9c6037,x,1.51,-.32,.22,3.02,.38)
  for(let i=0;i<26;i++)glow(-11.25+i*.26,2.89,-.14,.47)
  for(let i=0;i<8;i++){
    const x=-10.25+1.5*(i%4),y=.89+Math.floor(i/4)*1.26
    box(m.wood,0xfabb74,x,y,-.291,1.35,1.12,.16)
    box(m.plain,0xf3deb8,x,y,-.195,1.19,.97,.047)
    box(m.plain,0x24364c,x,y,-.16,1.08,.84,.034)
  }
  spot(-8,0,4,2,1.17);block(-8,-.5,6.98,.68)
}

export function resolveURL(url){
  return url.startsWith(':')?location.protocol+'//'+location.hostname+url:url
}
export function displays(game,open){
  const group=new T.Group()
  game.scene.add(group)
  const loader=new T.TextureLoader()
  const colors=[0xc92932,0x24966d,0xfaba55,0x7288ef]
  const cube=new T.BoxGeometry(),ball=new T.SphereGeometry(.15,14,9),plane=new T.PlaneGeometry()
  const shape=new T.Shape()
  for(let i=0;i<10;i++){
    const d=i%2?.115:.224,a=i*tau/10
    shape[i?'lineTo':'moveTo'](Math.sin(a)*d,Math.cos(a)*d)
  }
  const star=new T.ExtrudeGeometry(shape,{depth:.055,bevelEnabled:false})
  const materials=new Map(),rendered=new Map()
  function solid(tint,lit=false){
    const key=tint+'-'+lit
    if(!materials.has(key))materials.set(key,lit?new T.MeshBasicMaterial({color:tint,toneMapped:false}):new T.MeshStandardMaterial({color:tint,metalness:.29,roughness:.37}))
    return materials.get(key)
  }
  function make(item,i){
    const g=new T.Group()
    group.add(g)
    g.userData.id=item.id
    function part(geo,mat,x,y,z,w=1,h=1,d=1){
      const piece=new T.Mesh(geo,mat)
      piece.position.set(x,y,z);piece.scale.set(w,h,d);g.add(piece)
    }
    function image(tex,w,h){
      const mat=new T.MeshBasicMaterial({map:tex,side:T.DoubleSide,toneMapped:false})
      part(plane,mat,0,0,0,w,h,1)
      g.userData.cleanup=()=>{tex.dispose();mat.dispose()}
    }
    if(item.kind==='photo'){
      g.position.set(-10.25+1.5*(i%4),.89+Math.floor(i/4)*1.26,-.129)
      const tex=loader.load(resolveURL(item.url),t=>{
        const ratio=t.image.width/t.image.height
        g.children[0].scale.set(Math.min(1.08,.84*ratio),Math.min(.84,1.08/ratio),1)
      })
      tex.colorSpace=T.SRGBColorSpace
      image(tex,1.08,.84)
    }else if(item.kind==='gift'){
      const a=i*tau/18
      g.position.set(Math.sin(a)*3.75,.34,Math.cos(a)*3.75);g.rotation.y=a
      part(cube,solid(colors[item.style]),0,0,0,.6,.58,.6)
      for(let j=0;j<2;j++)part(cube,solid(0xffdc83),0,.012,0,j?.61:.09,.6,j?.09:.61)
      part(ball,solid(0xffd075),0,.34,0,1.1,.53,.62)
    }else{
      const card=item.kind==='wish'||item.style===2
      const a=i*2.4+(item.kind==='wish'?.6:0)
      const h=item.kind==='wish'?1.4+(i%5)*.39:2.5+(i%12)*.4
      const d=3.9-h*.39
      g.position.set(Math.sin(a)*d,h,Math.cos(a)*d);g.rotation.y=a
      part(cube,solid(0xf3bc63),0,.27,0,.012,.25,.012)
      if(card){
        image(paint(256,144,c=>{
          c.fillStyle=item.kind==='wish'?'#ffefc4':'#b51d32';c.fillRect(0,0,256,144)
          c.strokeStyle='#da982b';c.lineWidth=5;c.strokeRect(5,5,246,134)
          c.fillStyle=item.kind==='wish'?'#792519':'#fff0cf';c.font='bold 24px sans-serif';c.textAlign='center'
          c.fillText('✦ '+item.name+' ✦',128,54,231);c.font='22px sans-serif'
          c.fillText([...item.text].slice(0,10).join(''),128,103,230)
        }),.61,.35)
      }else if(item.style===1)part(star,solid(0xffde5a,true),0,0,0)
      else if(item.style===3)part(ball,solid(0x89f6ff,true),0,0,0,.74,.87,.74)
      else part(ball,solid(0xf32235),0,0,0,1.31,1.31,1.31)
    }
    return g
  }
  function refresh(items){
    const keep=new Set()
    for(const [kind,max] of [['gift',18],['photo',8],['decor',28],['wish',14]]){
      const list=items.filter(i=>i.kind===kind).slice(-max)
      list.forEach((item,i)=>{
        const key=item.id+'-'+i;keep.add(key)
        if(!rendered.has(key))rendered.set(key,make(item,i))
      })
    }
    for(const [key,g] of rendered)if(!keep.has(key)){
      g.userData.cleanup?.();g.removeFromParent();rendered.delete(key)
    }
  }
  function pick(ray){
    const hit=ray.intersectObject(group,true)[0]
    if(!hit)return false
    open(hit.object.parent.userData.id)
    return true
  }
  return {refresh,pick}
}
