// Props are staged in the rig's metre coordinates. Only the signed animation
// supplies the landmarks. Seeking a frame never depends on the previous frame.
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
const V=T.Vector3, tau=2*Math.PI
const ease=(a,b,x)=>T.MathUtils.smoothstep(x,a,b)
const rounded=(r=1)=>new T.IcosahedronGeometry(1,r)
const at=(x,y,z)=>new V(x,y,z)

// Batch small twigs, fruit, bark and scales in a single draw per moving part.
function sculpt(parent,build){
 const bits=[],up=at(0,1,0)
 function piece(g,color,p,rot){
  if(rot)g.rotateX(rot[0]).rotateY(rot[1]).rotateZ(rot[2])
  g.translate(p.x,p.y,p.z)
  const b=g.index?g.toNonIndexed():g
  if(b!==g)g.dispose()
  b.deleteAttribute('uv')
  const c=new T.Color(color),rgb=new Float32Array(b.attributes.position.count*3)
  for(let i=0;i<rgb.length;i+=3)c.toArray(rgb,i)
  b.setAttribute('color',new T.BufferAttribute(rgb,3));bits.push(b)
 }
 function oval(c,p,w,h,d,angle=0,detail=1){
  piece(rounded(detail).scale(w,h,d),c,p,[0,0,angle])
 }
 function stem(c,a,b,base,tip){
  const delta=b.clone().sub(a),axis=new T.Quaternion().setFromUnitVectors(up,delta.clone().normalize())
  piece(new T.CylinderGeometry(tip,base,delta.length(),8).applyQuaternion(axis),c,a.clone().lerp(b,.5))
 }
 build(oval,stem,piece)
 const mesh=new T.Mesh(mergeGeometries(bits),new T.MeshStandardMaterial({vertexColors:true,roughness:.78}))
 bits.forEach(g=>g.dispose())
 mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh)
 return mesh
}
function mysids(group,point){
 const shoal=[0,1,2].map(()=>sculpt(group,(oval,stem)=>{
  oval(0xffbe80,at(0,0,0),.004,.00155,.0014,.13)
  for(const side of [-1,1]){
   oval(0x201818,at(.0028,.0008,.00125*side),.0007,.00064,.00061)
   stem(0xffe2be,at(.003,0,0),at(.008,.0028*side,.003*side),.00024,.00006)
   oval(0xf59154,at(-.0054,-.0002,.0003*side),.0018,.00048,.0005,.5*side)
  }
 }))
 return (t,live)=>{
  shoal.forEach((o,i)=>{
   const bite=.49+(i-1)*.034,f=ease(bite-.14,bite,t)
   const a=t*tau*2+i*2.4
   o.position.copy(point)
   o.position.x-=.025-.01*t+.007*Math.sin(a)
   o.position.y+=.009*Math.cos(a)+.011*(i-1)
   o.position.z+=.012*(1-i)
   o.position.lerp(live,f);o.rotation.z=.41*Math.sin(a)
   o.visible=t<bite+.032
   o.scale.setScalar(Math.max(.001,1-ease(bite-.018,bite+.032,t)))
  })
 }
}
function seaweed(group,point){
 const rock=sculpt(group,oval=>{
  oval(0x53746d,at(-.026,-.095,0),.067,.064,.074,.26)
  oval(0x789889,at(.018,-.103,.028),.041,.052,.056,-.6)
  oval(0x657164,at(-.006,-.171,0),.102,.102,.107,.4)
  for(let i=0;i<46;i++){
   const a=i*2.4,r=Math.sqrt(i/46)*.057
   oval(i%3?0x6b8966:0x849760,at(-.025+r*Math.sin(a),-.044-r*.29,r*Math.cos(a)),.013,.010,.009,a,0)
  }
 })
 rock.position.copy(point)
 rock.position.y+=.011
 const tuft=sculpt(group,oval=>{
  for(let i=0;i<29;i++){
   const a=i*2.4,r=Math.sqrt(i/29),h=.022-.009*r
   const p=at((.019*Math.cos(a)-.021)*r,h*.86,.037*r*Math.sin(a))
   oval([0x6cab4a,0xbcce59,0x479969][i%3],p,.004,h,.0035,.62*r*Math.sin(a)+.18)
  }
 })
 tuft.position.copy(point);tuft.position.y-=.025
 return (t,live)=>{
  const nip=1-ease(.003,.023,live.distanceTo(point))
  tuft.rotation.z=.069*Math.cos(tau*2*t)+.12*nip
  tuft.scale.y=1-.24*nip
 }
}
function blueberries(group,point,floor){
 const h=Math.max(.08,point.y-floor)
 const bush=sculpt(group,(oval,stem,piece)=>{
  for(let i=0;i<9;i++){
   const a=i*2.4
   const end=i===0?new V():at(-.13+.102*Math.cos(a),-h*(.08+.14*(1+Math.sin(i*4))),.126*Math.sin(a))
   const base=at(-.107,-h,.006),fork=base.clone().lerp(end,.61);fork.x+=.028*Math.sin(a)
   stem(0x654725,base,fork,.009,.005)
   stem(0x82602a,fork,end,.005,.0023)
   for(let j=0;j<7;j++){
    const p=fork.clone().lerp(end,j/7),b=a+j*2.4
    p.x+=.031*Math.cos(b);p.z+=.031*Math.sin(b);p.y+=.012
    piece(rounded(0).scale(.038,.004,.016),[0x79a22f,0x52842a,0x87ac42,0x598f3c][(i+j)%4],p,[b*.36,-b,.34*Math.cos(b)])
   }
   if(i!==0)for(let j=0;j<6;j++){
    const q=end.clone().add(at(.014*Math.cos(j*2.36),.006*j-.015,.019*Math.sin(j*2.36)))
    oval([0x474487,0x344078,0x6670aa][j%3],q,.012,.011,.012,0,1)
   }
  }
 })
 bush.position.copy(point)
 const fruit=sculpt(group,oval=>{
  for(let j=0;j<5;j++)oval(j%2?0x434779:0x5862a5,at(.014*Math.sin(j*2.4),.011*Math.cos(j*2.4),.01*j-.02),.012,.011,.012)
 })
 return (t,live)=>{
  const pluck=ease(.337,.419,t)
  fruit.position.copy(point).lerp(live,pluck)
  fruit.visible=t<.478
  fruit.scale.setScalar(Math.max(.001,1-ease(.401,.478,t)))
  // Rock the tips around the planted base, leaving the bush in place.
  const angle=.049*Math.sin(21*(t-.32))*ease(.28,.37,t)*(1-ease(.47,.69,t))
  bush.rotation.z=angle
  bush.position.x=point.x-h*Math.sin(angle)+.107*(Math.cos(angle)-1)
  bush.position.y=point.y+h*(Math.cos(angle)-1)+.107*Math.sin(angle)
 }
}
function mango(group,point,floor){
 const fruit=sculpt(group,oval=>{
  oval(0xdd8424,new V(),.028,.016,.020,.14,2)
  oval(0xffca45,at(-.002,.007,0),.026,.013,.019,.15,2)
  for(let i=-1;i<=1;i++)oval(0xffda58,at(.013*i,.015+.002*i,0),.006,.006,.014,.14,1)
 })
 const rest=point.clone()
 rest.x-=.021;rest.y-=.021
 const height=Math.max(.018,rest.y-floor-.022)
 const stump=timber(group,height,.082,false)
 stump.position.set(point.x-.095,floor,point.z)
 return (t,live)=>{
  fruit.position.copy(rest).lerp(live,ease(.312,.398,t))
  fruit.rotation.z=.43*ease(.31,.425,t)
  fruit.visible=t<.485
  fruit.scale.setScalar(Math.max(.001,1-ease(.399,.485,t)))
 }
}

// A separate spray for each claw stroke keeps the earth still between strokes.
function roots(group,point,floor,landmark){
 const strikes=[[.23,'foreclaw_L'],[.44,'foreclaw_R'],[.65,'foreclaw_L']]
 const patches=strikes.map(([start,node],idx)=>{
  const p=landmark(node,start+.028);p.y=floor
  if(idx<2){
   const soil=sculpt(group,(oval,stem)=>{
    for(let j=0;j<19;j++){
     const a=j*2.4
     oval([0x63422e,0x784c32,0x8b6543,0x563c2d][j%4],at(.19*Math.cos(a),-.01,.113*Math.sin(a)),.094,.043,.069,.095*Math.sin(j),0)
    }
    oval(0x4c3427,at(0,.007,0),.20,.009,.107)
    for(let k=0;k<3;k++){
     const q=at(-.14+.041*k,.028,.047*k)
     stem(0xbc8d54,q,at(.12,.009,.03*k),.018,.01)
     stem(0xc8a26a,q,at(-.17,.016,-.054),.006,.016)
    }
   })
   soil.position.copy(p)
  }
  const chips=Array.from({length:9},(_,j)=>sculpt(group,oval=>{
   oval([0x825239,0x603d2b,0x9d7652][j%3],new V(),.013+.007*(j%4),.021,.018,0,0)
  }))
  return t=>chips.forEach((chip,j)=>{
   const f=T.MathUtils.clamp((t-start-.029-.006*j)/.117,0,1)
   chip.visible=f>0&&f<1
   if(!chip.visible)return
   chip.position.copy(p)
   chip.position.x+=.04+f*(.25+.043*(j%5))
   chip.position.y+=.02+4*f*(1-f)*(.068+.039*(j%4))
   chip.position.z+=Math.cos(2.4*j)*(.05+.13*f)
   chip.scale.setScalar(1-ease(.8,1,f));chip.rotation.z=f*6
  })
 })
 return t=>patches.forEach(run=>run(t))
}

function shake(group,point,floor,landmark){
 const pulses=[.26,.38,.50,.62].map(t=>landmark('hump',t))
 const drops=new T.InstancedMesh(rounded(0),new T.MeshStandardMaterial({
  color:0xc0e9f3,roughness:.23,opacity:.84,transparent:true,depthWrite:false
 }),76)
 drops.frustumCulled=false
 const transform=new T.Matrix4()
 group.add(drops)
 return t=>{
  let count=0
  for(let i=0;i<76;i++){
   const pulse=i%4,age=t-(.26+.12*pulse+.002*Math.floor(i/4))
   if(age<0||age>.235)continue
   const a=i*2.4,origin=pulses[pulse],f=age/.235
   const x=origin.x+.45*Math.sin(a)+.49*f*Math.cos(a*7)
   const y=origin.y-.13+.68*f*(1.4+.61*Math.sin(a*3))-1.88*f*f
   const z=origin.z+(pulse%2?1:-1)*(.17+f*(.53+.34*Math.sin(a)))
   if(y<floor)continue
   const size=(.007+.005*Math.cos(a)**2)*(1-ease(.68,1,f))
   transform.makeScale(size,size*1.45,size).setPosition(x,y,z)
   drops.setMatrixAt(count++,transform)
  }
  drops.count=count;drops.instanceMatrix.needsUpdate=true
 }
}

// Bark is faceted, with a torn top and an inset ring of exposed sapwood.
// The local origin of the timber is the centre of its lower cut.
function timber(group,height,radius,rotten){
 return sculpt(group,(oval,stem,piece)=>{
  const bark=new T.CylinderGeometry(radius*.94,radius, height,23,11)
  const pos=bark.attributes.position
  for(let j=0;j<pos.count;j++){
   const x=pos.getX(j),y=pos.getY(j),z=pos.getZ(j)
   const angle=Math.atan2(x,z),f=y/height+.5
   const scale=1+.036*Math.sin(7*angle+3*f)+.027*Math.cos(5*angle-4*f)+.14*Math.pow(1-f,5)
   pos.setXYZ(j,x*scale,y,z*scale)
  }
  bark.computeVertexNormals()
  piece(bark,0x70503a,at(0,height*.5,0))
  for(let j=0;j<91;j++){
   const a=j*2.4,f=(.5+j%13)/14,r=radius*(1-.06*f+.03*Math.sin(7*a+3*f))
   const x=Math.sin(a)*r,z=Math.cos(a)*r
   const u=at(x,height*f,z),v=at(x+.05*z,height*(f+.035+.063*Math.sin(2*a)**2),z-.05*x)
   stem([0x543827,0x805a42,0x604537,0x483121][j%4],u,v,radius*.044,radius*.016)
   if(f<.31)oval(j%2?0x65743d:0x485733,u,.016,.012,.017,.3,0)
  }
  for(let i=0;i<5;i++){
   const p=at(0,height+.001+i*.001,0),r=radius*(.87-i*.166)
   stem([0xc99c60,0x97633d,0xb58652,0x91623c,0xb37d48][i],p,p.clone().add(at(0,.002,0)),r,r)
  }
  if(!rotten)for(let j=0;j<6;j++){
   const a=j*2.4
   stem(0x604535,at(0,height*.20,0),at(Math.cos(a)*radius*1.65,0,Math.sin(a)*radius*1.65),radius*.66,radius*.19)
  }
 })
}
function honey(group,point,floor){
 const radius=.106,h=point.y-floor
 const stump=timber(group,h+.172,radius,false)
 const hole=sculpt(group,(oval,stem,piece)=>{
  oval(0x352117,at(-.01,.012,0),.033,.096,.068,.08)
  for(let row=-2;row<=2;row++)for(let col=-1;col<=1;col++){
   if(Math.abs(row)===2&&col!==0)continue
   const p=at(.019,row*.02,col*.025+Math.abs(row%2)*.012)
   piece(new T.CylinderGeometry(.014,.014,.013,6),0xd4842b,p,[0,0,Math.PI/2])
   piece(new T.CylinderGeometry(.010,.010,.015,6),col&&row?0x994819:0xffbd38,p,[0,0,Math.PI/2])
  }
  oval(0xeaa228,at(.013,-.057,.009),.008,.029,.009,.06)
 })
 const angle=-1.09
 const normal=at(Math.cos(angle),0,-Math.sin(angle))
 hole.rotation.y=angle
 hole.position.copy(point).addScaledVector(normal,-.025)
 stump.position.copy(hole.position).addScaledVector(normal,-radius).setY(floor)
 const drop=sculpt(group,oval=>oval(0xffbe38,new V(),.008,.012,.009))
 return (t,live)=>{
  drop.position.copy(point)
  const touch=1-ease(.004,.042,point.distanceTo(live))
  drop.position.lerp(live,touch*.9)
  drop.visible=t<.65
  drop.scale.setScalar(Math.max(.001,1-ease(.47,.65,t)))
 }
}

function rake(group,point,floor){
 const log=timber(group,.175,.052,true)
 log.rotation.z=-Math.PI/2
 log.position.set(-.499,floor+.053,.170)
 log.scale.x=1.12;log.scale.z=1.26
 const layers=Array.from({length:6},(_,j)=>{
  const chip=sculpt(group,oval=>oval(j%2?0xb68448:0xe1b66c,new V(),.016,.004,.007,.4*j,0))
  return chip
 })
 return t=>{
  const start=t<.53?.30:t<.76?.53:.76
  layers.forEach((o,j)=>{
   const a=T.MathUtils.clamp((t-start-j*.006)/.128,0,1)
   o.visible=a>0&&a<1
   o.position.set(-.443+.16*a,floor+.12*(1-a)+.22*a*(1-a),.17+.048*Math.sin(j*2.4)+.07*a)
   o.rotation.y=t*31+j
  })
 }
}
function rubbingPost(group,point,floor){
 const tree=timber(group,1,.12,false)
 tree.position.set(-.14,floor,.405)
 return ()=>{}
}

// Each point is sampled once in rig space, before the viewport's animated
// recentering. No specimen file or motion track is changed by this pass.
const interactions={
 Batfish_Longfin:{
  plankton_snap:['muzzle',.49,mysids],
  algal_nip:['muzzle',.49,seaweed]
 },
 Bear_Grizzly:{
  berry_pick:['muzzle',.34,blueberries],
  root_dig:['foreclaw_L',.26,roots],
  coat_shake:['hump',.26,shake]
 },
 Bear_Sun:{
  bite_fruit:['muzzle',.35,mango],
  lick_honey:['tongue_tip',.52,honey],
  rake_bark:['claw_frontL',.33,rake],
  scent_rub:['neck',.51,rubbingPost]
 }
}
export function prepareForaging(id,name,root,pose,level){
 const binding=interactions[id]?.[name]
 if(!Array.isArray(binding))return null
 const [node,phase,build]=binding,joint=root.getObjectByName(node)
 if(!joint)return null
 function sample(key,t){
  pose(t)
  return root.getObjectByName(key).getWorldPosition(new V()).sub(root.position)
 }
 const group=new T.Group(),live=new V()
 try{
  const animate=build(group,sample(node,phase),level,sample)
  group.userData.follow=(t,width)=>{
   group.scale.setScalar(1/width)
   group.position.copy(root.position).multiplyScalar(1/width)
   animate(t,joint.getWorldPosition(live).sub(root.position))
  }
 }finally{pose(null)}
 return group
}
