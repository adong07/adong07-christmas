import * as T from '../vendor/three.module.min.js'
const sphere=new T.SphereGeometry(1,14,10)
const capsule=new T.CapsuleGeometry(.5,1,4,10)
const materials=new Map()
export const outfits=[0xce1931,0x137261,0x4351aa,0xd58931]
function piece(parent,color,x,y,z,w,h,d,geo=sphere){
  if(!materials.has(color))materials.set(color,new T.MeshStandardMaterial({color,roughness:.78}))
  const mesh=new T.Mesh(geo,materials.get(color))
  mesh.position.set(x,y,z);mesh.scale.set(w,h,d);parent.add(mesh)
  return mesh
}
function joint(parent,x,y,z){
  const a=new T.Group();parent.add(a);a.position.set(x,y,z);return a
}
const shadowMat=new T.MeshBasicMaterial({color:0x061423,transparent:true,opacity:.36,depthWrite:false})
const shadowGeo=new T.CircleGeometry(.33,24).rotateX(-Math.PI/2)
export function avatar(scene,look){
  const root=joint(scene,0,0,0),body=joint(root,0,0,0),detail=joint(body,0,0,0)
  const shadow=new T.Mesh(shadowGeo,shadowMat)
  scene.add(shadow)
  const coat=outfits[look],fur=0xffedcb,hair=[0x49231c,0x341d18,0xae5a29,0x22171b][look]
  const skin=[0xffc293,0xca835a,0xffd7ae,0x9e6044][look]
  const scarf=[0x117360,0xde2f2f,0xfbc257,0x264479][look]
  const head=joint(body,0,1.34,0)
  piece(body,coat,0,.855,0,.295,.409,.234)
  piece(body,fur,0,.587,0,.29,.079,.232)
  piece(head,hair,0,.02,-.045,.329,.338,.322)
  piece(head,skin,0,-.02,.047,.308,.305,.307)
  piece(head,coat,0,.238,0,.33,.244,.327)
  piece(head,fur,0,.405,-.155,.124,.115,.122)
  piece(head,fur,0,.155,0,.356,.102,.353)
  piece(body,scarf,0,1.11,0,.329,.115,.286)
  piece(detail,scarf,.147,.95,.219,.124,.199,.075,capsule).rotation.z=.19
  for(let i=0;i<3;i++)piece(detail,0xffc350,0,.69+i*.137,.23,.027,.027,.019)
  const legs=[],arms=[]
  for(const sign of [-1,1]){
    piece(head,hair,sign*.244,.067,.16,.068,.104,.072)
    piece(head,0x291a22,sign*.116,-.026,.335,.032,.049,.024)
    piece(head,0xffffff,sign*.11,-.008,.356,.011,.012,.008)
    piece(head,0xf18677,sign*.179,-.094,.294,.046,.022,.015)
    const leg=joint(body,sign*.123,.606,0)
    piece(leg,0x23334b,0,-.245,0,.21,.267,.212,capsule)
    piece(leg,0x492828,0,-.482,.031,.124,.113,.168)
    piece(leg,fur,0,-.4,0,.122,.05,.124)
    const arm=joint(body,sign*.26,1.021,0)
    piece(arm,coat,0,-.19,0,.207,.24,.204,capsule)
    piece(arm,fur,0,-.367,0,.111,.062,.11)
    piece(arm,scarf,0,-.444,0,.101,.113,.1)
    arms.push(arm);legs.push(leg)
  }
  const mouth=piece(head,0x862d29,0,-.119,.331,.042,.015,.012)
  let clock=0
  const weights={walk:0,run:0,jump:0,wave:0,dance:0,sit:0,celebrate:0}
  function update(p,dt,near=true){
    root.position.set(p.x,p.y,p.z)
    root.rotation.y=p.rot
    shadow.position.set(p.x,p.x>4&&p.x<12&&p.z<0&&p.z>-8?.15:.097,p.z)
    detail.visible=near
    clock+=dt
    const blend=1-Math.exp(-dt*11)
    for(const k of Object.keys(weights))weights[k]+=((p.act===k?1:0)-weights[k])*blend
    const {walk,run,jump,wave,dance,sit,celebrate}=weights
    const stride=Math.sin(clock*9)*walk*.56+Math.sin(clock*14)*run*.97
    const beat=Math.sin(clock*8)
    body.position.y=.038+Math.sin(clock*2.6)*.012+Math.abs(stride)*.09+Math.abs(beat)*(.12*dance+.23*celebrate)-sit*.45
    body.rotation.set(.14*run,dance*.47*beat,dance*.17*Math.cos(clock*8))
    head.rotation.y=.12*Math.sin(clock*2)+wave*.28
    mouth.scale.y=.015+.026*(wave+celebrate)
    for(let i=0;i<2;i++){
      const sign=i?1:-1
      legs[i].rotation.x=sign*stride-1.48*sit-.32*jump+sign*.5*dance*beat
      arms[i].rotation.x=-sign*stride-.7*sit-.5*jump
      arms[i].rotation.z=sign*(.17+1.36*jump+(i?wave*(2.1+.42*Math.sin(clock*13)):0)+dance*(1.24+sign*.83*beat)+celebrate*(2.3+.3*beat))
    }
  }
  return {root,update,dispose(){root.removeFromParent();shadow.removeFromParent()}}
}
