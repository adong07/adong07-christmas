import * as T from '../vendor/three.module.min.js'
import {random,tau} from './stage.js'

// Additional snow-dusted branch layers appear only when approaching a forest tree.
export function nearFir(s,x,z,h,brush){
  const r=random(Math.floor(x*3700+z*157)),lod=new T.LOD()
  const mesh=new T.InstancedMesh(brush.geo,brush.mat,80)
  const t=new T.Object3D()
  for(let j=0;j<80;j++){
    const u=j/80,a=j*2.4
    const len=h*(.21-.16*u)*(.83+.27*r())
    t.position.set(0,h*(.17+.77*u),0)
    t.scale.set(len*.92,len,1)
    t.rotation.set(1.97-.6*u+r()*.24,a,0,'YXZ')
    t.updateMatrix()
    mesh.setMatrixAt(j,t.matrix)
    mesh.setColorAt(j,new T.Color(j%4?0xb2ceeb:0x73969d))
  }
  lod.position.set(x,0,z)
  lod.addLevel(mesh,0);lod.addLevel(new T.Group(),11,.12)
  s.scene.add(lod)
}

export function stardust(scene){
  const r=random(998),p=[]
  for(let i=0;i<108;i++)p.push(tau*r(),r()*8,r())
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  const mat=new T.ShaderMaterial({
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    uniforms:{time:{value:0},height:{value:1}},
    vertexShader:`uniform float time,height;varying float brightness;
    void main(){
      float angle=position.x+time*.067;
      float h=mod(position.y+time*.22,8.);
      float d=3.4-h*.32+position.z;
      vec4 mv=modelViewMatrix*vec4(d*sin(angle),h+.55,d*cos(angle),1.);
      brightness=pow(.5+.5*sin(time*1.7+position.z*98.),2.)*sin(h*.39);
      gl_PointSize=clamp(.13*height/max(.01,-mv.z),2.,22.);
      gl_Position=projectionMatrix*mv;
    }`,
    fragmentShader:`varying float brightness;
    void main(){float d=length(gl_PointCoord-.5);
    gl_FragColor=vec4(1.,.73,.28,brightness*(exp(-10.*d)+.6*exp(-100.*d*d)));}`
  })
  const stars=new T.Points(g,mat)
  stars.frustumCulled=false;scene.add(stars)
  return (time,height,q)=>{
    g.setDrawRange(0,[32,64,108][q])
    mat.uniforms.time.value=time;mat.uniforms.height.value=height
  }
}
