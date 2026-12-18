import * as T from '../vendor/three.module.min.js'
import {random,tau} from './stage.js'

export function square(s){
  const {m,put,box,ball,glow,spot,block}=s,r=random(839)
  const gold=0xffc351,iron=0x352c31
  // Hanging strings frame the plaza and lead the eye back to the tree.
  for(const sign of [-1,1]){
    const cord=[]
    for(let j=0;j<=44;j++){
      const t=j/44
      const x=sign*(1.04+t*10),y=6.6-2.4*Math.sin(t*Math.PI*.88)+t*.35,z=1+t*9.5
      if(j){
        const [a,b,c]=cord[j-1],dx=x-a,dy=y-b,dz=z-c
        box(m.plain,0x242028,(a+x)/2,(b+y)/2,(c+z)/2,.014,.014,Math.hypot(dx,dy,dz)+.01,-Math.atan2(dy,Math.hypot(dx,dz)),Math.atan2(dx,dz))
      }
      cord.push([x,y,z])
      if(j%2===1){
        put('post',m.metal,iron,x,y-.045,z,.021,.1,.021)
        ball(m.light,0xffdd8b,x,y-.134,z,.05,.066,.05)
        glow(x,y-.14,z+.054,.83,0xff9a22,1.04)
      }
    }
    put('post',m.wood,0xad7954,sign*11.04,3.1,10.5,.105,6.34,.105)
    block(sign*11.04,10.5,.25,.25)
  }
  for(let i=0;i<35;i++){
    const a=i*2.4,d=i<17?2.54:3.19
    const x=d*Math.sin(a),z=d*Math.cos(a),h=.34+r()*.65,w=.38+r()*.43
    const paper=[0xd51929,0xffc865,0x9d0017,0x1b6461,0xf1d4a5][i%5]
    const ribbon=i%3===1?0xd50e21:gold
    box(m.paper,paper,x,h/2,z,w,h,w,0,a)
    box(m.paper,paper,x,h,z,w+.04,.115,w+.04,0,a)
    for(let j=0;j<2;j++){
      box(m.metal,ribbon,x,h/2+.023,z,.104,h+.085,w+.05,0,a+j*1.57)
      put('ring',m.metal,ribbon,x+.085*(j?1:-1),h+.14,z,.121,.062,.085,0,0,j?.6:-.6)
    }
    spot(x,z,w*1.4,w*1.4,-1.08);block(x,z,w,w)
  }
  for(const [x,z] of [[-5.4,5.6],[6.62,6.1],[-6,-4],[3,-6],[-4,12],[5,15],[-3,21],[-12,-2],[-18,-8],[-25,-3],[15,4],[21,0]]){
    const y=3.05
    put('post',m.metal,iron,x,1.52,z,.074,3,.074)
    for(const [h,w,b] of [[.12,.26,.26],[.34,.18,.39],[.67,.108,.3],[2.45,.14,.09],[2.62,.18,.22],[2.79,.245,.1],[3.4,.28,.08]]){
      put('post',m.metal,h===2.45?gold:iron,x,h,z,w,b,w)
    }
    box(m.glass,0xffda77,x,y+.05,z,.36,.53,.36)
    for(let i=0;i<4;i++)box(m.metal,iron,x+(i%2?.2:-.2),3.1,z+(i<2?.2:-.2),.035,.58,.035)
    put('cap',m.metal,iron,x,3.56,z,.43,.27,.43,0,.785)
    put('cap',m.snow,0xffffff,x,3.63,z,.42,.25,.42,0,.785)
    ball(m.metal,gold,x,3.82,z,.074,.12,.074)
    for(let i=0;i<5;i++)glow(x+Math.sin(i*1.57)*.25,3.1,z+Math.cos(i*1.57)*.25,2.8,0xff9829,.55)
    spot(x,z,3.4,3.4,1.49);spot(x,z,.6,.6);block(x,z,.3,.3)
  }
  for(const [x,z] of [[-7.6,3],[-5,-6],[10.45,4.2],[-7,10]]){
    for(let i=0;i<5;i++)box(m.wood,0xea9c5a,x,.53,z+i*.16,2.8,.12,.145)
    for(let i=0;i<3;i++)box(m.wood,0xe99f62,x,.78+i*.18,z,2.8,.14,.11)
    box(m.snow,0xfdfdff,x,1.24,z,2.84,.085,.15)
    for(const sign of [-1,1]){
      box(m.metal,iron,x+sign*1.13,.61,z,.12,1.21,.13)
      box(m.metal,iron,x+sign*1.13,.25,z+.57,.12,.5,.14)
      box(m.metal,iron,x+sign*1.13,.77,z+.31,.12,.12,.79)
    }
    spot(x,z+.3,2,.84);block(x,z+.3,2.8,.73)
  }
  for(const side of [-1,1])for(let i=0;i<8;i++){
    const x=side*(7+i*1.84),z=10+Math.sin(i*.6)
    box(m.wood,0x976440,x,.55,z,.2,1.1,.2)
    ball(m.snow,0xffffff,x,1.12,z,.17,.09,.17)
    for(const y of [.39,.84])box(m.wood,0xaf7952,x+side*.92,y,z,1.95,.17,.12,0,-side*.29*Math.cos(i*.6))
    block(x+side*.86,z,1.86,.18)
  }
}
export function chalet(s){
  const {m,box,put,ball,glow,block,spot}=s,r=random(921)
  const oak=0xf29e63,trim=0x884f31,cream=0xffe29a,gold=0xffbd4f
  function timber(x,y,z,w,h,d,c=oak,angle=0){box(m.wood,c,x,y,z,w,h,d,0,0,angle)}
  function wreath(x,y,z,rad){
    for(let j=0;j<44;j++){
      const a=j/44*tau,u=x+rad*Math.sin(a),v=y+rad*Math.cos(a)
      ball(m.plain,j%2?0x285038:0x1a4725,u,v,z,.155,.143,.136)
      if(j%4===0)ball(m.metal,j%8?gold:0xe2060a,u,v,z+.12,.075,.075,.075)
      if(j%3===0)glow(u,v,z+.17,.38,0xffbf58)
    }
    for(const sign of [-1,1]){
      ball(m.plain,0xc41118,x+sign*.14,y-rad,z+.18,.19,.126,.12,0,0,sign*.32)
      box(m.plain,0xc41118,x+sign*.1,y-rad-.18,z+.14,.14,.42,.05,0,0,sign*.44)
    }
  }
  for(let j=0;j<17;j++){
    const y=.12+j*.226
    for(const sign of [-1,1]){
      timber(8+sign*4,y,-4,.28,.227,8.56)
      timber(8+sign*2.47,y,0,3.06,.227,.28)
    }
    timber(8,y,-8,8.54,.227,.28)
    if(y>2.76)timber(8,y,0,2,.227,.28)
  }
  for(let j=0;j<14;j++)for(const z of [-8,0])timber(8,3.9+j*.2,z,7.99-j*.56,.2,.21)
  for(const sign of [-1,1]){
    const x=8+sign*4,a=-sign*.62
    for(const z of [-8,0])timber(x,1.94,z,.38,3.9,.37,trim)
    for(const z of [-8.56,.65]){
      timber(8+sign*2.18,5.12,z,5.72,.32,.32,trim,a)
      timber(8,3.73,z,9.48,.28,.27,trim)
    }
    timber(8+sign*2.27,5.15,-4,5.78,.32,9.63,trim,a)
    box(m.snow,0xffffff,8+sign*2.32,5.39,-4,5.78,.29,9.73,0,0,a)
    for(let j=0;j<55;j++){
      const u=j*.084,y=6.68-u*.714
      ball(m.snow,0xf8fbff,8+sign*u,y+.39,.84,.16,.116+r()*.09,.12)
      if(j%2===0){
        ball(m.light,0xffdf86,8+sign*u,y-.08,.89,.045,.065,.045)
        glow(8+sign*u,y-.08,.93, .49,0xffad30,.66)
      }
    }
    timber(8+sign*1.02,1.4,.05,.25,2.84,.4,trim)
    timber(8+sign*3.75,1.7,1,.25,3.4,.25,trim)
    block(8+sign*3.75,1,.3,.3)
    const wx=8+sign*2.4
    for(let j=0;j<2;j++){
      const z=j?-.18:.18
      box(m.glass,cream,wx,1.85,z,1.78,1.71,.06)
      for(const delta of [-.94,0,.94]){
        timber(wx+delta,1.85,z*1.6,.092,2,.11,trim)
        timber(wx,1.85+delta,z*1.6,2,.09,.11,trim)
      }
      glow(wx,1.85,z*2,3.58,0xff901d,.72)
    }
    box(m.snow,0xffffff,wx,.92,.35,2.14,.125,.24)
    spot(wx,.65,2,1.85,.95)
    block(x,-4,.33,8.25);block(8+sign*2.49,0,3.18,.32)
  }
  timber(8,4.98,.22,.26,2.65,.32,trim)
  timber(8,2.81,0,2.35,.23,.48,trim)
  timber(8,3.38,.54,8.54,.16,1.54,oak)
  box(m.snow,0xffffff,8,3.54,.59,8.58,.18,1.6)
  for(let j=0;j<118;j++){
    const x=3.8+8.4*j/117,y=3.24+.145*Math.cos((x-3.8)*Math.PI/1.05)
    ball(m.plain,j%2?0x145125:0x254429,x,y,1.36,.114,.15,.14)
    if(j%5===0)ball(m.metal,0xe11911,x,y-.09,1.47,.067,.067,.067)
    if(j%2===0)glow(x,y,1.51,.54)
  }
  wreath(8,4.94,.6,.7)
  block(8,-8,8,.32);spot(8,1,2.35,2.35,1.38)
  for(let j=0;j<22;j++)timber(8,.025,-7.7+j*.41,8,.13,.401)
  box(m.stone,0xbca890,10,5.48,-6,1.26,3.7,1.18)
  box(m.stone,0xc7c3c2,10,7.24,-6,1.52,.36,1.4)
  box(m.snow,0xffffff,10,7.47,-6,1.55,.17,1.4)
  const fire=new T.Mesh(new T.PlaneGeometry(1.98,1.13),new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{time:{value:0}},
    vertexShader:`varying vec2 v; void main(){
      v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
    fragmentShader:`
      uniform float time;
      varying vec2 v;
      void main(){
        float t=time*4.;
        float x=v.x+.035*v.y*sin(t*2.+v.y*9.);
        float f=.5+.18*sin(25.*x+t)+.14*sin(49.*x-t*1.3)+.08*cos(82.*x+t*2.);
        f*=sin(3.14159*v.x);
        float a=smoothstep(-.05,.18,f-v.y);
        vec3 color=mix(vec3(1.,.23,.02),vec3(1.,.88,.33),smoothstep(.0,.35,f-v.y));
        gl_FragColor=vec4(color,a);
      }`
  }))
  fire.position.set(8,1.09,-6.51)
  s.scene.add(fire)
  s.flicker=t=>{fire.material.uniforms.time.value=t}
  // Fireplace, hearth, wool rug and upholstered seating.
  box(m.stone,0xc0a78d,8,2.2,-7.48,3.38,4.4,1)
  box(m.stone,0x9e826e,8,.21,-6.9,3.66,.31,1.15)
  box(m.plain,0x1c0a08,8,1,-6.92,2.14,1.35,.2)
  timber(8,1.91,-6.87,3.72,.26,.75,trim)
  wreath(8,2.98,-6.74,.55)
  block(8,-7.16,3.66,1.72)
  for(let j=0;j<18;j++){
    const x=7.2+r()*1.6
    put('post',m.wood,0x361913,x,.49,-6.52,.074,.63,.074,r(),r(),1.27)
    glow(x,.72,-6.28,1.63,0xff5f0e,.25)
  }
  for(let i=0;i<3;i++)box(m.wool,[0x911d14,gold,0x841a19][i],8,.1+i*.01,-4,5-i*.45,.025,4.2-i*.44)
  for(const sign of [-1,1]){
    const x=8+sign*2.66
    put('cushion',m.wool,0x741323,x,.34,-4,1.33,.44,3.67)
    for(let j=-1;j<=1;j++)put('cushion',m.wool,0xb13236,x,.665,-4+j*.98,1.32,.29,.976)
    put('cushion',m.wool,0x921e27,x+sign*.54,.94,-4,.37,1.23,3.7)
    for(const d of [-1,1]){
      put('cushion',m.wool,0xa12026,x,1,-4+d*1.65,1.36,.47,.38)
      put('cushion',m.wool,cream,x+sign*.12,1.1,-4+d*1.06,.33,.66,.68,.17*d,0,-.32*sign)
    }
    block(x,-4,1.39,3.7)
    for(const d of [-1,1])timber(8+sign*.56,.41,-4+d*.62,.12,.67,.12,trim)
  }
  timber(8,.79,-4,1.48,.18,1.63);block(8,-4,1.48,1.64)
  for(let i=0;i<3;i++){
    put('post',m.plain,cream,7.78+i*.23,1,-4,.08,.25,.08)
    ball(m.light,0xffd67e,7.78+i*.23,1.17,-4,.023,.052,.023)
    glow(7.78+i*.23,1.19,-3.95,.57)
  }
}
