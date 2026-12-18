import {RoundedBoxGeometry} from '../vendor/RoundedBoxGeometry.js'
import * as T from '../vendor/three.module.min.js'
export const tau=Math.PI*2
export function random(seed){
  return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
}
export function paint(width,height,fn){
  const c=document.createElement('canvas')
  c.width=width;c.height=height
  fn(c.getContext('2d'))
  const t=new T.CanvasTexture(c)
  t.colorSpace=T.SRGBColorSpace
  return t
}
export async function materials(){
  const loader=new T.TextureLoader()
  const [snow,wood,stone]=await Promise.all(['snow_02','wood_table_001','stone_wall_02'].map(async id=>{
    const [map,normalMap]=await Promise.all(['diff','nor_gl'].map(key=>loader.loadAsync('assets/'+id+'_'+key+'.webp')))
    for(const t of [map,normalMap]){
      t.wrapS=t.wrapT=T.RepeatWrapping
      t.anisotropy=8
    }
    map.colorSpace=T.SRGBColorSpace
    return new T.MeshStandardMaterial({map,normalMap,roughness:.8,envMapIntensity:.55})
  }))
  const plain=new T.MeshStandardMaterial({roughness:.72,envMapIntensity:.5})
  const metal=new T.MeshStandardMaterial({metalness:.72,roughness:.2,envMapIntensity:1.1})
  const light=new T.MeshBasicMaterial({toneMapped:false})
  const glass=new T.MeshStandardMaterial({emissive:0xff8a24,emissiveIntensity:1.9,roughness:.1,metalness:.18,envMapIntensity:.9})
  const wool=new T.MeshStandardMaterial({roughness:1,map:paint(512,512,c=>{
    c.fillStyle='#d2c8be';c.fillRect(0,0,512,512)
    for(let i=0;i<512;i+=4){
      c.fillStyle='#594e4355';c.fillRect(i,0,2,512);c.fillRect(0,i,512,2)
    }
    for(let i=0;i<512;i+=128){
      c.fillStyle='#34212035';c.fillRect(i,0,32,512);c.fillRect(0,i,512,32)
      c.fillStyle='#ffffff53';c.fillRect(i+13,0,6,512);c.fillRect(0,i+13,512,6)
    }
  })})
  const paper=new T.MeshStandardMaterial({roughness:.5,map:paint(256,256,c=>{
    c.fillStyle='#fffcf3';c.fillRect(0,0,256,256)
    for(let i=0;i<8;i++)for(let j=0;j<8;j++){
      c.save();c.translate(i*32+16,j*32+16)
      c.rotate(Math.PI/4)
      c.fillStyle='#45221554'
      if((i+j)%2)c.fillRect(-3,-3,6,6)
      else for(let k=0;k<3;k++){c.rotate(tau/6);c.fillRect(-9,-1,18,2)}
      c.restore()
    }
  })})
  return {snow,stone,wood,plain,metal,light,glass,wool,paper}
}
export function stage(scene,m){
  const groups=new Map(), shapes={cushion:new RoundedBoxGeometry(1,1,1,2,.17),box:new T.BoxGeometry(),ball:new T.SphereGeometry(1,12,8),post:new T.CylinderGeometry(1,1,1,10),ring:new T.TorusGeometry(1,.14,6,20),cap:new T.CylinderGeometry(.25,1,1,4)}
  const obj=new T.Object3D(),lights=[],footprints=[],barriers=[]
  // Group static objects by shared geometry and material. All transforms are local to the browser.
  function put(shape,mat,color,x,y,z,w,h,d,rx=0,ry=0,rz=0){
    const geo=shapes[shape]||shape
    const key=geo.id+'-'+mat.id
    if(!groups.has(key))groups.set(key,{geo,mat,items:[]})
    obj.position.set(x,y,z);obj.scale.set(w,h,d)
    obj.rotation.set(rx,ry,rz,'YXZ');obj.updateMatrix()
    groups.get(key).items.push([obj.matrix.clone(),new T.Color(color)])
  }
  const box=(...args)=>put('box',...args)
  const ball=(...args)=>put('ball',...args)
  function finish(){
    for(const {geo,mat,items} of groups.values()){
      const mesh=new T.InstancedMesh(geo,mat,items.length)
      items.forEach(([matrix,color],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color)})
      mesh.castShadow=mat!==m.light&&mat!==m.glass&&!(geo.type==='PlaneGeometry'&&geo.attributes.position.count===4)
      mesh.receiveShadow=mesh.castShadow&&!mat.alphaTest
      mesh.computeBoundingSphere()
      scene.add(mesh)
    }
    groups.clear()
    return sparks(scene,lights)
  }
  function glow(x,y,z,size,color=0xffb342,intensity=1){
    lights.push([x,y,z,size,color,intensity])
  }
  function spot(x,z,w,d,strength=-.75){footprints.push([x,z,w,d,strength])}
  function block(x,z,w,d){barriers.push([x-w/2-.21,x+w/2+.21,z-d/2-.21,z+d/2+.21])}
  return {scene,m,put,box,ball,finish,glow,spot,footprints,block,barriers}
}
function sparks(scene,arr){
  const g=new T.BufferGeometry(),p=[],c=[],s=[]
  for(const [x,y,z,size,hex,intensity] of arr){
    p.push(x,y,z);s.push(size,intensity)
    c.push(...new T.Color(hex).convertLinearToSRGB().toArray())
  }
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('tint',new T.Float32BufferAttribute(c,3))
  g.setAttribute('strength',new T.Float32BufferAttribute(s,2))
  const mat=new T.ShaderMaterial({
    uniforms:{height:{value:600},time:{value:0}},
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    vertexShader:`
    attribute vec2 strength;
    attribute vec3 tint;
    uniform float height,time;
    varying vec3 v;
    void main(){
      vec4 p=modelViewMatrix*vec4(position,1.);
      float tw=.9+.22*sin(time*2.4+position.x*7.3+position.y*13.1)+.08*sin(time*7.7+position.z*21.);
      v=tint*strength.y*tw;
      gl_Position=projectionMatrix*p;
      gl_PointSize=clamp(height*strength.x*1.18/max(.1,-p.z),2.,420.);
    }`,
    fragmentShader:`
    varying vec3 v;
    void main(){
      vec2 q=gl_PointCoord-.5;
      float d=length(q)*2.;
      float cross=max(0.,1.-abs(q.x)*14.)*max(0.,1.-abs(q.y)*3.2)
                 +max(0.,1.-abs(q.y)*14.)*max(0.,1.-abs(q.x)*3.2);
      float a=max(0.,1.-d)*(.11+exp(-4.2*d)+1.9*exp(-90.*d*d))+.16*cross*exp(-3.4*d);
      gl_FragColor=vec4(v*(1.+.55*exp(-60.*d*d)), a);
    }`
  })
  const mesh=new T.Points(g,mat)
  mesh.renderOrder=2;scene.add(mesh)
  return (t,h)=>{mat.uniforms.height.value=h;mat.uniforms.time.value=t}
}
export function sky(scene){
  const rand=random(888)
  scene.fog=new T.FogExp2(0x2a4472,.0175)
  const dome=paint(2048,1024,c=>{
    const grad=c.createLinearGradient(0,200,0,530)
    grad.addColorStop(0,'#02091c');grad.addColorStop(.5,'#0a214c');grad.addColorStop(.8,'#204378');grad.addColorStop(1,'#7194be')
    c.fillStyle=grad;c.fillRect(0,0,2048,1024)
    for(let i=0;i<4600;i++){
      c.fillStyle='rgba(220,236,255,'+rand()+')'
      c.beginPath();c.arc(rand()*2048,rand()*460,rand()**5*.85+.4,0,tau);c.fill()
    }
  })
  dome.mapping=T.EquirectangularReflectionMapping
  scene.background=dome
  const env=paint(256,128,c=>{
    c.fillStyle='#263b59';c.fillRect(0,0,256,128)
    c.fillStyle='#ccddfe';c.fillRect(0,66,256,62)
    for(let i=0;i<22;i++){
      c.fillStyle=i%3?'#fff4bf':'#ff9425'
      c.fillRect(rand()*256,rand()*45+18,rand()*14+1,rand()*26)
    }
  })
  env.mapping=T.EquirectangularReflectionMapping;scene.environment=env
  scene.environmentIntensity=.38
  scene.add(new T.HemisphereLight(0xbdd8ff,0xa87f96,1.08))
  // 月亮本体 + 光晕（加色精灵，零后处理成本）
  const moonTex=paint(256,256,c=>{
    const g=c.createRadialGradient(128,128,10,128,128,128)
    g.addColorStop(0,'rgba(255,252,238,1)');g.addColorStop(.16,'rgba(240,246,255,.98)')
    g.addColorStop(.2,'rgba(190,214,255,.55)');g.addColorStop(.55,'rgba(140,175,240,.14)')
    g.addColorStop(1,'rgba(120,160,235,0)')
    c.fillStyle=g;c.fillRect(0,0,256,256)
    c.fillStyle='rgba(200,212,232,.5)'
    for(const [x,y,r] of [[112,112,9],[142,132,6],[124,148,5],[148,104,4]]){
      c.beginPath();c.arc(x,y,r,0,tau);c.fill()
    }
  })
  const moonSprite=new T.Sprite(new T.SpriteMaterial({map:moonTex,transparent:true,depthWrite:false,fog:false}))
  moonSprite.position.set(-34,38,-72);moonSprite.scale.setScalar(26)
  scene.add(moonSprite)
  // 极光缎带：两层加色 shader 平面，高画质开启（world.configure 按档位显隐）
  const aurora=new T.Group()
  for(let i=0;i<2;i++){
    const mat=new T.ShaderMaterial({
      transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,fog:false,
      uniforms:{time:{value:0},seed:{value:i*7.3}},
      vertexShader:`uniform float time,seed;varying vec2 v;
        void main(){v=uv;vec3 p=position;
        p.y+=sin(uv.x*9.+time*.35+seed)*2.2+sin(uv.x*23.-time*.22)*.8;
        p.z+=cos(uv.x*7.+time*.27+seed)*3.;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
      fragmentShader:`uniform float time,seed;varying vec2 v;
        void main(){
          float band=sin(v.x*14.+seed+sin(v.x*5.+time*.3)*1.6)*.5+.5;
          float a=pow(sin(v.y*3.14159),1.6)*(.25+.75*band)*.16;
          vec3 col=mix(vec3(.1,.95,.55),vec3(.35,.45,1.),v.y+.25*sin(v.x*8.+time*.2));
          gl_FragColor=vec4(col,a);
        }`
    })
    const ribbon=new T.Mesh(new T.PlaneGeometry(150,17,64,1),mat)
    ribbon.position.set(0,34+i*7,-78-i*10);ribbon.rotation.x=.22
    aurora.add(ribbon)
  }
  scene.add(aurora)
  scene.userData.aurora=aurora
  scene.userData.tickSky=t=>{for(const r of aurora.children)r.material.uniforms.time.value=t}
  const moon=new T.DirectionalLight(0xa9c6ff,1.55)
  moon.position.set(-12,20,11)
  moon.castShadow=true
  moon.shadow.mapSize.set(2048,2048)
  Object.assign(moon.shadow.camera,{left:-18,right:18,bottom:-18,top:18,near:1,far:54})
  moon.shadow.normalBias=.029
  moon.shadow.bias=-.00016
  scene.add(moon)
  const warm=[]
  for(const [x,y,z,p,r] of [[0,2.4,3.9,11,9],[0,5,-2.5,11,8],[8,1.68,-5.7,44,9],[8,2.6,3,40,8]]){
    const light=new T.PointLight(0xff9d42,p,r,1.6)
    light.position.set(x,y,z);light.userData.base=p;scene.add(light);warm.push(light)
  }
  // 壁炉/灯火呼吸感：暖光强度轻微起伏（与极光共用 tickSky）
  const tickAurora=scene.userData.tickSky
  scene.userData.tickSky=t=>{
    tickAurora(t)
    warm.forEach((l,i)=>{l.intensity=l.userData.base*(1+.07*Math.sin(t*7.3+i*2.1)+.045*Math.sin(t*17.7+i))})
  }
}
export function snowfall(scene){
  const rand=random(40),pos=[]
  for(let i=0;i<3600;i++)pos.push(rand()*36-18,rand()*18,rand()*36-18)
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  const mat=new T.ShaderMaterial({
    uniforms:{time:{value:0},size:{value:1}},
    transparent:true,depthWrite:false,
    vertexShader:`
    uniform float time,size;
    varying float a;
    void main(){
      vec3 p=position;
      float gust=.5+.5*sin(time*.23)+.3*sin(time*.071+2.);
      p.y-=time*(.48+.3*sin(p.x*11.));
      p.x+=.45*sin(time*.67+p.z*10.)+time*(.1+.16*gust);
      p.z+=.3*cos(time*.53+p.x*8.);
      p=mod(p-cameraPosition+vec3(18.,4.,18.),vec3(36.,18.,36.))-vec3(18.,4.,18.)+cameraPosition;
      vec4 mv=modelViewMatrix*vec4(p,1.);
      a=smoothstep(.25,2.,-mv.z)*(1.-smoothstep(12.,18.,-mv.z));
      if(p.x>3.9&&p.x<12.1&&p.z<.2&&p.z>-8.2&&p.y<6.6)a=0.;
      gl_Position=projectionMatrix*mv;
      float flake=.8+.55*fract(sin(dot(position.xz,vec2(12.9898,78.233)))*43758.5453);
      gl_PointSize=clamp(size*flake*(.024+.013*cos(position.x*12.))/max(.1,-mv.z),1.,10.);
    }`,
    fragmentShader:`varying float a;
    void main(){gl_FragColor=vec4(.93,.96,1.,a*.82*(1.-smoothstep(.15,.5,length(gl_PointCoord-.5))));}`
  })
  const points=new T.Points(g,mat);points.frustumCulled=false;scene.add(points)
  return (time,h,count)=>{g.setDrawRange(0,count);mat.uniforms.time.value=time;mat.uniforms.size.value=h}
}
