import * as T from '../vendor/three.module.min.js'
import {nearFir} from './ambience.js'
import {paint,tau,random} from './stage.js'

function firBrush(c,r,snow){
  c.lineCap='round'
  function stroke(x,y,u,v,w,color){
    c.strokeStyle=color;c.lineWidth=w
    c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()
  }
  return function twig(x,y,angle,len,depth){
    const dx=len*Math.cos(angle),dy=len*Math.sin(angle)
    stroke(x,y,x+dx,y+dy,len*.035,depth?'#433c23':'#426249')
    if(depth){
      for(let i=0;i<14;i++)for(const sign of [-1,1]){
        const t=(i+r())/15
        twig(x+t*dx,y+t*dy,angle+sign*(.35+.72*r()),len*(1-t*.85)*(.22+r()*.21),depth-1)
      }
    }else{
      const frosty=r()<snow
      const palette=frosty?['#ecf6ff','#98b1cc','#c5d3db']:['#174233','#286049','#4b7950','#386443','#63835a']
      for(let i=0;i<52;i++){
        const t=r(), a=angle+(r()-.5)*2.85,l=len*(.16+r()*.34)
        const u=x+t*dx,v=y+t*dy
        stroke(u,v,u+l*Math.cos(a),v+l*Math.sin(a),Math.max(.8,l*.2),palette[Math.floor(r()*palette.length)])
      }
    }
  }
}
function foliage(map){
  const mat=new T.MeshStandardMaterial({map,alphaTest:.36,side:T.DoubleSide,roughness:1})
  mat.shadowSide=T.DoubleSide
  return mat
}
function boughTexture(snow=.045){
  return paint(512,512,c=>{
    const r=random(222),twig=firBrush(c,r,snow)
    for(let i=0;i<3;i++)twig(256,507,-Math.PI/2+(i-1)*.32,i===1?480:382,2)
  })
}
function forestTexture(){
  return paint(512,1024,c=>{
    const r=random(848)
    const bough=paint(512,512,p=>{
      const twig=firBrush(p,r,.47)
      for(const sign of [-1,0,1])twig(256,505,-Math.PI/2+sign*.27,sign?351:470,2)
    })
    c.fillStyle='#382721';c.fillRect(248,55,16,965)
    for(let i=0;i<38;i++){
      const y=867-i*22
      for(let j=0;j<9;j++){
        const len=(.69+r()*.3)*(y*.272+36)
        const dx=(j-4)/4*(.72+r()*.54)
        c.save()
        c.translate(256,y)
        c.scale(dx,1)
        c.rotate(1.78+r()*.22-.41*(1-y/900)**4)
        c.drawImage(bough.image,-len*.27,-len,len*.54,len)
        c.restore()
      }
    }
    c.drawImage(bough.image,212,0,88,105)
  })
}
export function woodland(s){
  const r=random(712),mat=foliage(forestTexture()),plane=new T.PlaneGeometry(1,1)
  const brush={geo:new T.PlaneGeometry(1,1).translate(0,.5,0),mat:foliage(boughTexture(.56))}
  const positions=[]
  for(let i=0;i<440;i++){
    const a=r()*tau,dist=16+r()*40
    const x=Math.cos(a)*dist,z=Math.sin(a)*dist
    if((z>0&&Math.abs(x)<4)||(x<0&&Math.abs(z+5)<2.5)||(x>2&&x<14&&z>-10&&z<2))continue
    if(positions.some(([u,v])=>Math.hypot(x-u,z-v)<2.2))continue
    positions.push([x,z])
    const h=5+r()*10,w=h*(.47+r()*.17)
    for(let j=0;j<(dist<26?3:2);j++)s.put(plane,mat,0xb5cbe5,x,h*.48,z,w,h,1,0,a+j*Math.PI/(dist<26?3:2))
    if(dist<29){
      nearFir(s,x,z,h,brush)
      s.put('post',s.m.wood,0x775442,x,1,z,h*.014,2,h*.014)
      s.block(x,z,.45,.45);s.spot(x,z,w*.65,w*.56)
    }
  }
  // Irregular ridges beyond the playable clearing.
  for(let k=0;k<2;k++){
    const g=new T.PlaneGeometry(1,1,288,18),p=g.attributes.position
    for(let i=0;i<p.count;i++){
      const a=(i%289)*tau/288, f=1-Math.floor(i/289)/18
      const d=41+k*9+f*11+r()*6
      const h=14+k*6+Math.sin(9*a+k)*6+Math.sin(a*21)*3+Math.cos(a*47)*1.4
      p.setXYZ(i,d*Math.cos(a),f*h-3+r()*2,d*Math.sin(a))
    }
    g.computeVertexNormals()
    const ridge=[]
    for(let i=0;i<p.count;i++){
      const a=(i%289)*tau/288
      const light=Math.max(.07,Math.min(1.5,(p.getY(i)-7+Math.sin(a*74)*2)*.14))*(.5+r()*.6)
      ridge.push(light,light,light)
    }
    g.setAttribute('color',new T.Float32BufferAttribute(ridge,3))
    const mountain=new T.Mesh(g,new T.MeshStandardMaterial({color:k?0x8b9fbd:0x385480,side:T.DoubleSide,flatShading:true,vertexColors:true}))
    s.scene.add(mountain)
  }
}
export function christmasTree(s){
  const {m,put,ball,glow,spot,block}=s,r=random(641)
  const branch=foliage(boughTexture()),p=new T.PlaneGeometry(1,1,2,4)
  p.translate(0,.5,0)
  for(let i=0;i<p.attributes.position.count;i++){
    const v=p.attributes.position.getY(i)
    p.attributes.position.setZ(i,Math.sin(v*Math.PI)*.115)
  }
  p.computeVertexNormals()
  for(let i=0;i<24;i++){
    const a=i*2.4
    put(p,branch,0x88ad89,.03,8.05+r()*.16,0,.43,.4+r()*.2,1,r()*1.26,a)
  }
  put('post',m.wood,0x79442b,0,4,0,.32,8,.32)
  block(0,0,4.2,4.2);spot(0,0,3.75,3.75,2.2);spot(0,0,2.6,2.6,-1.1)
  const radius=y=>.16+3.15*Math.pow(Math.max(0,1-y/8.8),1.06)
  for(let layer=0;layer<33;layer++){
    const y=.75+layer*.245,rad=radius(y)
    const n=Math.floor(10+rad*9)
    for(let j=0;j<n;j++){
      const a=(j+r()*.46)*tau/n+layer*2.4
      const l=rad*(.82+r()*.28),base=rad*.11
      const angle=1.57+.16+r()*.24-.77*(y/9)**4
      const h=y+Math.cos(angle)*-l
      const w=Math.min(l,1.25)*(.8+r()*.56)
      put(p,branch,0xb7e6ac,Math.sin(a)*base,h,Math.cos(a)*base,w,l,1,angle,a,(r()-.5)*.48)
      put(p,branch,0xd9ebd2,Math.sin(a)*rad*.45,y+.1,Math.cos(a)*rad*.45,w*.74,l*.58,1,angle-.69,a,(r()-.5)*.68)
    }
  }
  for(let i=0;i<710;i++){
    const t=i/710,a=t*tau*8.6,y=.9+t*7.65+.126*Math.cos(a*5)
    const d=radius(y)*1.07+.045
    const x=Math.sin(a)*d,z=Math.cos(a)*d
    const tint=i%17===0?0x7ecbff:i%13===0?0xff3422:0xffad35
    glow(x,y,z,.39+r()*.08,tint,.63)
    if(i%2===0)ball(m.light,tint===0xffad35?0xffebaf:tint,x,y,z,.033,.033,.033)
  }
  for(let i=0;i<285;i++){
    const y=1+r()*7.3,a=r()*tau,d=radius(y)*(.89+r()*.175)
    const x=Math.sin(a)*d,z=Math.cos(a)*d,b=(.07+.116*r())*(1-y*.048)
    ball(m.metal,[0xd2071d,0xffbd42,0xffe392,0xc40712][i%4],x,y,z,b,b,b)
    put('post',m.metal,0xffd666,x,y+b,z,b*.31,b*.48,b*.31)
    glow(x+.14,y+.12,z,.28,0xff8615,.42)
  }
  const star=new T.Shape()
  for(let i=0;i<10;i++){
    const a=tau*i/10,d=i%2?.27:.63
    star[i?'lineTo':'moveTo'](Math.sin(a)*d,Math.cos(a)*d)
  }
  star.closePath()
  const g=new T.ExtrudeGeometry(star,{depth:.08,bevelThickness:.045,bevelSize:.045,bevelSegments:2})
  put(g,m.light,0xffdf69,0,9.19,0,1,1,1)
  put(g,m.light,0xffefa8,0,9.19,.05,.77,.77,1)
  glow(0,9.2,.22,3.6,0xff9625,.97)
  glow(0,9.2,-.15,3.6,0xff9625,.97)
}
export function ground(s){
  const g=new T.PlaneGeometry(88,88,300,300)
  g.rotateX(-Math.PI/2)
  const p=g.attributes.position,colors=[],r=random(784)
  const surface=s.m.snow.clone()
  for(const name of ['map','normalMap']){
    surface[name]=surface[name].clone()
    surface[name].repeat.set(19,19)
  }
  surface.vertexColors=true
  surface.normalScale.set(1.2,1.2)
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i),d=Math.hypot(x,z)
    const path=Math.min(Math.abs(x-1.4*Math.sin(z*.37)),Math.abs(d-5),Math.abs(z+5))
    const h=Math.min(.17,path*.046)*(.5+.5*Math.sin(x*2.2)*Math.cos(z*1.7))+.028*r()
    const drift=d>12?Math.min(1,(d-12)/8)*Math.min(path*.07,.45)*(.6+.4*Math.sin(z*.81+x)) : 0
    p.setY(i,x>3.75&&x<12.25&&z<.45&&z>-8.25?-.03:h-.032+drift)
    colors.push(.23,.4,.76)
  }
  // Bake soft contact occlusion and reflected light into snow vertices once.
  for(const [x,z,w,d,power] of s.footprints){
    const step=88/300
    for(let j=Math.max(0,Math.floor((z-2*d+44)/step));j<=Math.min(300,(z+2*d+44)/step);j++){
      for(let k=Math.max(0,Math.floor((x-2*w+44)/step));k<=Math.min(300,(x+2*w+44)/step);k++){
        const i=j*301+k
        const f=power*Math.exp(-2.8*(((p.getX(i)-x)/w)**2+((p.getZ(i)-z)/d)**2))
        if(power<0)for(let q=0;q<3;q++)colors[3*i+q]*=Math.max(.08,1+f)
        else{colors[3*i]+=f*1.93;colors[3*i+1]+=f*.72;colors[3*i+2]+=f*.08}
      }
    }
  }
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals()
  const field=new T.Mesh(g,surface)
  field.receiveShadow=true
  s.scene.add(field)
}
