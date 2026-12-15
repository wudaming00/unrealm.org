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
  const c=new T.Color(color??0xffffff),rgb=new Float32Array(b.attributes.position.count*3)
  for(let i=0;i<rgb.length;i+=3)c.toArray(rgb,i)
  if(!b.hasAttribute('color'))b.setAttribute('color',new T.BufferAttribute(rgb,3))
  bits.push(b)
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
// Leave the food at its contact size until the animal closes its jaws.
// Reconstruct from time on every call so a paused seek is reversible.
function mouthful(item,jaw,t,start,end,depth=.7){
 const chew=ease(start,end,t)
 const draw=.52*ease(0,.48,chew)+.48*ease(.52,1,chew)
 item.position.lerp(jaw,depth*draw)
 item.scale.set(1-.18*chew,1-.39*chew-.09*Math.sin(chew*Math.PI*3),1-.1*chew)
 item.visible=t<end
}

function mysids(group,point,floor,sample,name,node,landmark){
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
   mouthful(o,landmark('jaw',new V()),t,bite,bite+.093,.91)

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
function blueberries(group,point,floor,sample,name,node,landmark){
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
  mouthful(fruit,landmark('jaw',new V()),t,.419,.568)

  // Rock the tips around the planted base, leaving the bush in place.
  const angle=.049*Math.sin(21*(t-.32))*ease(.28,.37,t)*(1-ease(.47,.69,t))
  bush.rotation.z=angle
  bush.position.x=point.x-h*Math.sin(angle)+.107*(Math.cos(angle)-1)
  bush.position.y=point.y+h*(Math.cos(angle)-1)+.107*Math.sin(angle)
 }
}
function mango(group,point,floor,sample,name,node,landmark){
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
  mouthful(fruit,landmark('mandible',new V()),t,.398,.595)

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
function honey(group,point,floor,sample,name,node,landmark){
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
  drop.position.lerp(live,ease(.46,.52,t))
  mouthful(drop,landmark('mandible',new V()),t,.52,.74,.78)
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

// The mouth marker is evaluated in the same metre space as the skeleton.
// On a seek, compute the entire pose from clip time, including the pickup.
function willow(group,point,floor){
 const twig=sculpt(group,(oval,stem,piece)=>{
  const cut=at(-.007,0,0),left=at(0,0,-.178),right=at(-.017,.009,.15)
  stem(0x705032,left,cut,.015,.012)
  stem(0x986638,cut,right,.012,.009)
  stem(0xf3ce89,left,at(0,0,-.18),.012,.0115)
  stem(0xefd093,cut,at(-.011,.002,.045),.0123,.0116)
  for(const side of [-1,1]){
   const fork=at(-.01,.004,.102*side)
   const end=at(-.063,.042,.223*side)
   stem(0x827637,fork,end,.0042,.0016)
   for(let i=0;i<10;i++){
    const p=fork.clone().lerp(end,i*.105)
    const a=(i%2?1:-1)*(.48+.042*i)
    p.x-=.034*Math.cos(a);p.y+=.008*Math.cos(i);p.z+=.034*Math.sin(a)
    piece(rounded(1).scale(.041,.0021,.008),[0x94ae49,0x658338,0x799d48][i%3],p,[.44*i,a,.14*Math.sin(i)])
   }
  }
 })
 const resting=point.clone().setY(floor+.018)
 return (t,live)=>{
  const hold=ease(.025,.26,t)*(1-ease(.79,.988,t))
  twig.position.copy(resting).lerp(live,hold)
  twig.position.y-=.010*hold
  twig.rotation.x=hold*.065*Math.sin(6*tau*t)
  twig.rotation.z=hold*.11
 }
}

function figs(group,point,floor,sample,name,node,landmark){
 const h=Math.max(.024,point.y-floor)
 // A fruiting fig twig arches out of the undergrowth towards the muzzle.
 const tip=at(-.036,-.008,0),fork=at(-.127,-.42*h,-.04)
 const bough=sculpt(group,(oval,stem,piece)=>{
  stem(0x5d432e,at(-.235,-h,-.075),fork,.029,.016)
  stem(0x866442,fork,tip,.017,.005)
  for(const s of [-1,1]){
   const end=at(-.18,.025,s*.115)
   stem(0x957547,fork,end,.009,.003)
   for(let j=0;j<5;j++){
    const leaf=fork.clone().lerp(end,.51+j*.12)
    const a=(j%2?1:-1)*.94*s
    leaf.x-=.043*Math.cos(a);leaf.z+=.043*Math.sin(a);leaf.y+=.016
    piece(rounded(1).scale(.056,.005,.027),[0x538336,0x79a241,0x386735][j%3],leaf,[.6*j,a,-.32])
   }
   for(let j=0;j<3;j++){
    const u=fork.clone().lerp(end,.38+j*.21)
    u.x+=.016;u.y-=.015
    oval([0xda692f,0x87382d,0xc84736][j],u,.017,.019,.017)
    oval(0x613225,u.clone().add(at(.006,-.017,0)),.003,.002,.004)
   }
  }
 })
 bough.position.copy(point)
 const fig=sculpt(group,(oval,stem)=>{
  oval(0xc34730,new V(),.021,.019,.019,0,2)
  oval(0xed823f,at(-.009,.001,.001),.015,.015,.015,.13,1)
  stem(0x92a14d,at(-.015,0,0),tip,.0035,.0023)
  oval(0x58251c,at(.020,0,0),.002,.004,.004)
 })
 return (t,live)=>{
  const bite=ease(.31,.39,t)
  fig.position.copy(point).add(at(-.014,0,0)).lerp(live,bite)
  mouthful(fig,landmark('Jaw',new V()),t,.406,.593)

  const angle=.042*Math.sin((t-.36)*37)*ease(.27,.36,t)*(1-ease(.36,.68,t))
  bough.rotation.z=angle
  bough.position.x=point.x-h*Math.sin(angle)+.235*(Math.cos(angle)-1)
  bough.position.y=point.y+h*(Math.cos(angle)-1)+.235*Math.sin(angle)
 }
}

function meadow(group,point,floor,sample,name,node){
 const savanna=node==='lip_contact'
 const second=sample(node,savanna ? .574 : 67/108)
 const h=savanna ? .12 : .15
 // Each bite shortens one swath. The surrounding stems remain rooted.
 const palette=savanna?[0xa29237,0x72762a,0xd3b45a,0xc2aa3d,0x688136]:[0x7d9f37,0x617d2c,0xb3c85c,0x9fba4a,0x506524]
 function tuft(centre,anchor){
  const mesh=sculpt(group,(oval,stem,piece)=>{
   for(let i=0;i<(centre?105:152);i++){
    const a=i*2.39996,r=Math.sqrt((i*.618034)%1)
    const x=(centre?.13*r:.18+.17*r)*Math.cos(a)
    const z=(centre?.11*r:.269+.081*r)*Math.sin(a)
    const b=i*7.41,k=h*(.46+.55*Math.sin(i*16)**2)*(centre?1:.89)
    const base=at(x,0,z),mid=at(x+.022*Math.cos(b),k*.63,z+.024*Math.sin(b))
    const end=at(x+.057*Math.cos(b),k,z+.07*Math.sin(b))
    const u=.009*Math.sin(b),v=.009*Math.cos(b)
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute([
     x-u,0,z+v,x+u,0,z-v,mid.x-u,mid.y,mid.z+v,mid.x+u,mid.y,mid.z-v,...end.toArray()
    ],3))
    g.setIndex([0,1,2,2,1,3,2,3,4])
    g.computeVertexNormals()
    piece(g,palette[i%5],new V())
    if(!centre&&i%13===0){
     stem(0x829b44,base,end,.003,.001)
     oval(i%2?0xffdb6b:0xf6ecc9,end,.016,.01,.013,0,0)
    }
   }
  })
  mesh.material.side=T.DoubleSide
  mesh.position.set(anchor.x,floor,anchor.z)
  return mesh
 }
 tuft(false,point.clone().lerp(second,.5))
 const bites=[point,second].map(p=>({p,crop:tuft(true,p)}))
 return (t,live)=>{
  bites.forEach(({p,crop},i)=>{
   const pinch=1-ease(.06,.18,live.distanceTo(p))
   const pull=i===0?.37:(savanna?.59:.64)
   crop.rotation.z=-.17*pinch
   crop.scale.y=1-.19*pinch-.44*ease(pull,pull+.1,t)
  })
 }
}

function grip(group,point,floor){
 // Suspend the fork above the relaxed tail, clear of its resting curve.
 const h=point.y-floor+.22
 const trunk=timber(group,h,.047,false)
 trunk.position.set(point.x+.11,floor,point.z-.218)
 const branch=timber(group,.239,.024,true)
 branch.rotation.x=Math.PI
 branch.position.set(point.x,point.y+.195,point.z)
 const twigs=sculpt(group,(oval,stem,piece)=>{
  stem(0x684c34,at(.11,.044,-.218),at(0,.026,0),.037,.025)
  for(const side of [-1,1]){
   const end=at(.089,.12,side*.081)
   stem(0x725438,at(0,0,0),end,.015,.005)
   for(let i=0;i<6;i++){
    const a=(i%2?1:-1)*.83
    const p=end.clone().multiplyScalar(.48+.123*i)
    p.x+=.026;p.z-=.035*Math.sin(a);p.y+=.015
    piece(rounded(1).scale(.051,.005,.022),[0x80a538,0x547c35,0x90b54a][i%3],p,[i*.31,a,.34])
   }
  }
 })
 twigs.position.set(point.x,point.y+.157,point.z)
 return ()=>{}
}

function pawLog(group,point,floor){
 const r=.019
 const limb=timber(group,.52,r,true)
 limb.rotation.x=Math.PI*.5
 limb.position.set(point.x-.047,floor+r,point.z-.26)
 return ()=>{}
}

function bankMud(group,point,floor){
 const mud=sculpt(group,(oval,stem)=>{
  for(let i=0;i<28;i++){
   const a=i*2.4,r=Math.sqrt(i/28)
   oval([0x61513e,0x63462c,0x755232][i%3],at(.094*r*Math.cos(a),.001,.108*r*Math.sin(a)),.028,.009,.016,.12,0)
  }
  for(let j=0;j<5;j++)stem(0xa48959,at(-.059,.009,.024*j-.072),at(.039,.012,.009*j),.003,.002)
 })
 mud.position.set(point.x,floor,0)
 const clumps=Array.from({length:6},(_,i)=>sculpt(group,oval=>{
  for(let j=0;j<4;j++)oval(j%2?0x533e2f:0x835837,at(.012*Math.cos(j*2.4),0,.012*Math.sin(j*2.4)),.019,.013,.012,0,0)
 }))
 return (t,live)=>{
  const pull=ease(.3,.56,t)
  clumps.forEach((m,i)=>{
   const s=i%2?1:-1
   const lift=ease(.35,.47,t)*(1-ease(.75,.90,t))
   m.position.set(point.x-.064+.031*(i%3)+.127*pull,
    floor+.017+lift*Math.max(0,live.y-floor-.046),s*(.037+.021*(i%3))*(1-.60*pull))
   m.rotation.z=-pull*2.1
  })
 }
}

function earth(group,point,floor){
 const patch=sculpt(group,oval=>{
  for(let i=0;i<38;i++){
   const a=i*2.4,r=Math.sqrt(i/38)
   oval(i%2?0x604529:0x795336,at(.229*r*Math.cos(a),-.006,.12*r*Math.sin(a)),.074,.016,.045,0,0)
  }
 })
 patch.position.set(point.x+.07,floor,point.z)
 const gravel=new T.InstancedMesh(rounded(0),new T.MeshStandardMaterial({color:0x89603d}),40)
 group.add(gravel);gravel.frustumCulled=false
 const mat=new T.Matrix4()
 return t=>{
  const hit=t<.59?.345:.665
  for(let j=0;j<40;j++){
   const a=j*2.4
   const f=T.MathUtils.clamp((t-hit-.0006*j)/(.08+.07*Math.abs(Math.cos(a))),0,1)
   const w=(.006+.015*Math.cos(3*a)**2)*(1-ease(.78,1,f))
   mat.makeScale(w*1.7,w,w*1.25).setPosition(
    point.x+.035*Math.sin(a)+f*(.21+.29*Math.sin(3*a)**2),
    floor+.007+4*f*(1-f)*(.058+.18*Math.sin(2*a)**2),
    point.z+.079*Math.cos(a)+.099*f*Math.sin(a))
   gravel.setMatrixAt(j,mat)
  }
  gravel.instanceMatrix.needsUpdate=true
 }
}

// The surface follows the viewer horizontally, but its height and every
// ripple source stay in the rig's world. Immersed limbs remain visible.
function backwater(group,point,floor,sample,action){
 return shallowWater(group,point,floor,sample,action,.300)
}
function shallowWater(group,point,floor,sample,action,y){
 const slap=action==='alarm_slap'
 const impact=.39
 const centre=slap?sample('tail_end',impact):point
 const ripple=new T.Vector2()
 const water=new T.Mesh(new T.PlaneGeometry(3.4,2.8),new T.ShaderMaterial({
  uniforms:{time:{value:0},origin:{value:ripple},age:{value:-1}},
  vertexShader:`varying vec2 p;
    void main(){p=vec2(position.x,-position.y);
     gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
  fragmentShader:`varying vec2 p;uniform float time;uniform vec2 origin;uniform float age;
    void main(){
     float glint=sin(p.x*26.0+time*9.0+2.0*sin(p.y*14.0))*sin(p.y*140.0+4.0*sin(p.x*12.0+time*6.28));
     vec3 colour=mix(vec3(.071,.235,.222),vec3(.32,.53,.41),.52+.31*sin(p.y*19.0+.3*sin(p.x*38.0)));
     colour+=vec3(.17,.18,.13)*smoothstep(.69,.96,glint);
     vec2 d=p-origin;
     float wake=abs(d.y)-.125-.28*d.x;
     float front=1.0-smoothstep(.005,.045,abs(wake+.009*sin(21.0*d.x+time*19.0)));
     colour+=vec3(.35,.36,.29)*front*smoothstep(-.04,.16,d.x)*(1.0-smoothstep(.20,.87,d.x));
     float rings=length(d)-age*1.43;
     float pulse=(1.0-smoothstep(.003,.017,min(abs(rings),abs(rings+.061))))*smoothstep(0.,.04,age)*(1.0-smoothstep(.19,.45,age));
     colour+=vec3(.59,.64,.53)*pulse;
     float alpha=(1.0-smoothstep(.42,1.0,length(p*vec2(.62,.84))))*(.46+.22*pulse);
     gl_FragColor=vec4(colour,gl_FrontFacing?alpha:alpha*.13);
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
    }`,
  side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true
 }))
 water.rotation.x=-Math.PI/2
 water.raycast=()=>{}
 group.add(water)
 const drops=slap&&new T.InstancedMesh(rounded(0),new T.MeshStandardMaterial({
  color:0xcbeddf,roughness:.27,opacity:.87,transparent:true,depthWrite:false
 }),60)
 if(drops){group.add(drops);drops.frustumCulled=false}
 const matrix=new T.Matrix4()
 return (t,live)=>{
  const u=water.material.uniforms
  const source=slap?centre:live
  water.position.set(live.x+.49,y,live.z)
  ripple.set(source.x-water.position.x,source.z-live.z)
  u.time.value=t;u.age.value=slap?t-impact:-1
  if(!drops)return
  let n=0
  for(let i=0;i<60;i++){
   const a=i*2.4,f=(t-impact-.001*(i%21))/(.107+.18*Math.sin(3*a)**2)
   if(f<0||f>1)continue
   const r=.049+(.11+.23*Math.cos(a*4)**2)*f
   const size=.003+.006*Math.sin(a*7)**2
   matrix.makeScale(size,size*1.6,size).setPosition(
    source.x+r*Math.sin(a),y+4*f*(1-f)*(.05+.21*Math.sin(3*a)**2),source.z+r*Math.cos(a))
   drops.setMatrixAt(n++,matrix)
  }
  drops.count=n;drops.instanceMatrix.needsUpdate=true
 }
}

// Fusiform baitfish. The shared geometry is drawn with a forked tail, a
// dark back, a silver lateral band, translucent-looking fin rays and gills.
// Local -X is the nose. One independently deformed draw per animal.
export function baitfish(parent){
 const o=sculpt(parent,(oval,stem,piece)=>{
  const skin=new T.BufferGeometry(),xyz=[],faces=[]
  const bands=20
  const stations=[
   [-.080,.001,.001,-.002],[-.074,.008,.006,0],[-.059,.015,.011,.001],
   [-.039,.019,.013,.001],[-.016,.020,.014,.002],[.013,.016,.011,.002],
   [.035,.011,.007,0],[.053,.005,.004,0],[.064,.004,.003,.001]
  ]
  for(let i=0;i<stations.length;i++){
   const [x,h,w,y]=stations[i]
   for(let j=0;j<bands;j++){
    const a=j*tau/bands
    xyz.push(x,y+h*Math.cos(a),w*Math.sin(a))
    if(i){
     const n=i*bands+j,b=i*bands+(j+1)%bands
     faces.push(n-bands,b-bands,n,b-bands,b,n)
    }
   }
  }
  skin.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  skin.setIndex(faces);skin.computeVertexNormals()
  const pts=skin.attributes.position
  // Colour the cross sections before batching the gill cover and fins.
  const tint=[]
  for(let i=0;i<pts.count;i++){
   const j=i%bands,v=Math.cos(j*tau/bands)
   const c=new T.Color(v>.65?0x204454:v>.31?0x427e88:v>.1?0x92bfc2:v>-.12?0xf6fff5:v>-.5?0xaac6ca:0xe1dfc4)
   tint.push(c.r,c.g,c.b)
  }
  skin.setAttribute('color',new T.Float32BufferAttribute(tint,3))
  piece(skin,null,new V())
  function fin(origin,edge,side=0){
   const pos=[],indices=[]
   for(let i=0;i<edge.length;i++){
    const [x,y]=edge[i]
    pos.push(x,y,side)
    if(i)indices.push(edge.length,i-1,i)
   }
   pos.push(...origin)
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(indices)
   g.computeVertexNormals()
   piece(g,0x839473,new V())
  }
  for(const s of [-1,1]){
   fin([.054,.001,0],[[.061,.004*s],[.09,.026*s],[.085,.012*s],[.072,0],[.059,0]])
   for(let j=1;j<=4;j++)stem(0xb2ac72,at(.058,.001*s,0),at(.075+j*.003,.005*s*j,0),.00058,.00017)
   const z=s*.0102
   oval(0x263c42,at(-.061,.003,z),.0057,.0058,.002)
   oval(0xefcd70,at(-.061,.003,z*1.12),.0047,.0047,.0016)
   oval(0x0f1821,at(-.062,.003,z*1.24),.0032,.0032,.001)
   oval(0xffffff,at(-.063,.004,z*1.32),.00085,.0009,.0007)
   stem(0x405255,at(-.08,-.002,0),at(-.066,-.003,.009*s),.00065,.00035)
   for(let j=0;j<8;j++){
    const g=k=>at(-.041+.004*Math.sin(k*Math.PI/8),-.011+.003*k,s*(.0104+.003*Math.sin(k*Math.PI/8)))
    stem(0x607d76,g(j),g(j+1),.00057,.00057)
   }
   fin([-.042,.001,.013*s],[[-.032,.001],[-.009,-.006],[-.032,-.006]],.019*s)
  }
  fin([-.019,.011,0],[[-.018,.021],[-.008,.035],[.003,.024],[.017,.015],[.018,.01]])
  fin([.015,-.01,0],[[.017,-.012],[.027,-.021],[.045,-.006]])
 })
 o.material.side=T.DoubleSide
 o.material.roughness=.32;o.material.metalness=.23
 const p=o.geometry.attributes.position,rest=p.array.slice()
 p.setUsage(T.DynamicDrawUsage);o.frustumCulled=false
 o.userData.swim=(phase,strength=1)=>{
  for(let i=0;i<p.count;i++){
   const x=rest[3*i],z=rest[3*i+2],u=(x+.08)/.17
   const bend=.022*strength*u*u*Math.sin(phase-u*4.4)
   p.setXYZ(i,x-bend*bend*10,rest[3*i+1],z+bend)
  }
  p.needsUpdate=true
 }
 return o
}

// Snout and jaw measurements in bone-local metres on the published GLB.
// Advance the whole prey across the lip plane. The mouth occludes its head
// first and its tail last. The prey stays full size throughout the catch.
function bluefinShoal(group,point,floor,sample,name,node,landmark){
 const prey=baitfish(group)
 const school=[baitfish(group),baitfish(group)]
 const axis=at(1,0,0),path=new V(),target=new V(),jaw=new V(),up=new V()
 const upper=at(-.652,0,.006),lower=at(-.170,0,.016)
 function mouth(){
  const a=landmark('Thorax',upper),b=landmark('Mandible',lower)
  jaw.lerpVectors(a,b,.5)
  target.copy(landmark('Thorax',at(-.415,0,-.043)))
  path.subVectors(target,jaw).normalize()
  return jaw
 }
 sample('Thorax',.332)
 const strike=mouth().clone()
 const initial=path.clone()
 prey.name='silver-bait'
 return t=>{
  mouth()
  const capture=ease(.17,.305,t)
  const d=T.MathUtils.clamp((t-.332)*2.22,-.75,.192)
  const dir=up.lerpVectors(initial,path,capture).normalize()
  prey.position.copy(strike).lerp(jaw,capture).addScaledVector(dir,d)
  prey.position.y+=.026*Math.sin(28*t)*(1-capture)
  prey.position.z+=.034*Math.sin(24*t)*(1-capture)
  prey.quaternion.setFromUnitVectors(axis,dir)
  prey.rotateY(.21*Math.sin(48*t)*(1-capture))
  prey.userData.swim(t*tau*11,1-.95*ease(.283,.39,t))
  prey.visible=d<.192
  // A pair break out of the strike corridor in opposite directions.
  school.forEach((o,i)=>{
   const s=i?1:-1,f=ease(.125,.69,t)
   o.position.copy(strike).addScaledVector(initial,.04-.67*t-1.8*f)
   o.position.y+=s*(.076+.488*f)+.015*Math.sin(t*40+i)
   o.position.z+=s*(.083+.39*f)
   o.rotation.set(.08*s,.4*s,-s*(.05+.52*Math.sin(Math.PI*f)))
   o.scale.setScalar(i?.73:.87)
   o.userData.swim(t*tau*(10+i)+i*4)
  })
 }
}

// A hammerhead's mouth opens below and behind the leading edge of the
// cephalofoil. Approach from below, between the tooth rows, away from eyes.
function ventralCatch(group,point,floor,sample,name,node,landmark){
 const prey=baitfish(group),axis=at(-1,0,0)
 prey.name='silver-bait';prey.scale.setScalar(1.33)
 return t=>{
  const top=landmark('skull',at(0,.44,-.093))
  const lower=landmark('mandible',at(.001,.253,-.005))
  const lips=top.lerp(lower,.5)
  const axisIn=landmark('skull',at(0,.036,-.125)).sub(lips).normalize()
  const angle=ease(.115,.238,t)
  const dir=at(.74,.67,0).normalize().lerp(axisIn,angle).normalize()
  const distance=T.MathUtils.clamp((t-.22)*3.14,-.725,.30)
  prey.position.copy(lips).addScaledVector(dir,distance)
  prey.position.y-=.085*(1-angle)
  prey.position.z+=.048*Math.sin(39*t)*(1-angle)
  prey.quaternion.setFromUnitVectors(axis,dir)
  prey.userData.swim(t*tau*15,1-.9*ease(.18,.28,t))
  prey.visible=distance<.30
 }
}

// On the penguin the beak points along the local Y axes of the skull
// and lower jaw. The toss and two gulps are distinct phases in the clip.
function billCatch(group,point,floor,sample,name,node,landmark){
 const fish=baitfish(group),axis=at(-1,0,0)
 fish.name='silver-bait'
 fish.scale.setScalar(.5)
 const lips=()=>landmark('skull',at(0,.17209,.03254)).lerp(landmark('mandible',at(0,.10916,.00156)),.5)
 const initial=lips()
 return t=>{
  const p=lips(),hinge=landmark('mandible',new V())
  const forward=hinge.sub(p).normalize()
  const grip=ease(.09,.219,t)
  const throwBack=ease(.28,.494,t)
  const swallow=.069*ease(.409,.532,t)+.078*ease(.57,.686,t)
  fish.position.copy(initial)
  fish.position.z+=.128*(1-grip)
  fish.position.y-=.108*(1-grip)
  fish.position.x+=.047*(1-grip)*Math.sin(17*t)
  fish.position.lerp(p,grip).addScaledVector(forward,swallow)
  fish.rotation.set(0,.53+.17*Math.sin(t*26),.12*Math.sin(t*43))
  fish.quaternion.slerp(new T.Quaternion().setFromUnitVectors(axis,forward),throwBack)
  fish.userData.swim(t*tau*15,1-.94*throwBack)
  fish.visible=swallow<.146
 }
}

// A small open channel between two clumps of reeds. Keep the stems behind
// the bill and leave the toes visible when the bird assumes its reed pose.
function reedBed(group,point,floor,sample,name,node,landmark){
 const high=name==='reed_freeze'
 const waterY=.03
 const plants=sculpt(group,(oval,stem,piece)=>{
  for(let i=0;i<18;i++){
   const a=2.4*i,r=.043+.073*Math.abs(Math.sin(5*a))
   const side=i<11?1:-1
   const base=at((side===1?.226:-.32)+r*Math.cos(a),0,-.13+.067*Math.sin(a))
   const h=(side===1?.35:.23)*(.55+.85*Math.cos(a*3)**2)*(high?1.46:1)
   const tip=base.clone().add(at(.055*Math.sin(a*4),h,.041*Math.cos(a)))
   stem(i%3?0x858243:0x807339,base,tip,.0034,.0016)
   for(let j=0;j<3;j++){
    const leaf=base.clone().lerp(tip,.17+.203*j)
    const angle=(i%2?1:-1)*(.18+.27*j)
    leaf.y+=.039;leaf.x-=.043*Math.sin(angle)
    piece(rounded(0).scale(.008,.062,.002),[0x9da04a,0x899742,0x657b3f][(j+i)%3],leaf,[.09*j,a*.13,angle])
   }
   if(i%3===0){
    for(let k=0;k<11;k++){
     const p=tip.clone().add(at(-.024*Math.sin(k*.13),.006*k,0))
     oval(k%2?0xc79453:0xb48853,p,.011-.0008*k,.022,.006,.5*Math.sin(k),0)
    }
   }
  }
 })
 plants.position.y=floor
 const stalks=t=>{plants.rotation.z=.016*Math.sin(t*tau)}
 if(name!=='fish_strike'&&name!=='sip_lift')return stalks
 // The planted water surface is independent of the camera centre. The bill
 // crosses this plane on the catch frame and again during drinking.
 const pool=new T.Mesh(new T.CircleGeometry(1,48),new T.MeshBasicMaterial({
  color:0x5d9b9b,side:T.DoubleSide,transparent:true,opacity:.47,depthWrite:false
 }))
 pool.rotation.x=-Math.PI/2
 pool.position.set(point.x*.68,waterY,point.z)
 pool.scale.set(.32,.188,1)
 group.add(pool)
 const rings=Array.from({length:3},()=>{
  const o=new T.Mesh(new T.RingGeometry(.954,1,48),new T.MeshBasicMaterial({
   color:0xe3fbdd,side:T.DoubleSide,transparent:true,depthWrite:false
  }))
  o.position.copy(point).setY(waterY+.001)
  o.rotation.x=-Math.PI/2
  o.renderOrder=2;group.add(o);return o
 })
 const catchFish=name==='fish_strike'
 const fish=catchFish&&baitfish(group)
 if(fish){fish.name='silver-bait';fish.scale.setScalar(.43)}
 const hit=catchFish?45/117:45/112
 return (t,live)=>{
  stalks(t)
  rings.forEach((ring,i)=>{
   const f=(t-hit+.036-.04*i)/.32
   ring.scale.setScalar(.013+.121*T.MathUtils.clamp(f,0,1))
   ring.visible=f>0&&f<1
   if(!ring.visible)return
   ring.material.opacity=.76*Math.sin(Math.PI*f)

  })
  if(!fish)return
  const hold=ease(hit-.009,hit+.008,t),swallow=ease(64/117,78/117,t)
  const hinge=landmark('mandible',new V()),beak=landmark('lower_tip',new V()).lerp(live,.5)
  const inward=hinge.clone().sub(beak).normalize()
  fish.position.copy(point).setY(waterY-.005)
  fish.position.x-=.29*(t-hit)
  fish.position.z+=.014*Math.sin(21*(t-hit))
  fish.position.lerp(beak,hold).addScaledVector(inward,.172*swallow)
  fish.rotation.set(0,.31*(1-hold)*Math.sin(50*t),.32*hold*Math.sin(66*t)*(1-swallow))
  fish.quaternion.slerp(new T.Quaternion().setFromUnitVectors(at(-1,0,0),inward),ease(.48,.57,t))
  fish.userData.swim(t*tau*17,1-.95*swallow)
  fish.visible=swallow<1
 }
}

// A fallen oak branch leaves dry foliage, nuts and bare soil on the ground.
// Each clump stays in world space until the snout reaches its position.
function oakLitter(group,point,floor,sample,name){
 const forage=name==='take_acorn'
 const litter=sculpt(group,(oval,stem,piece)=>{
  for(let i=0;i<22;i++){
   const a=i*2.4
   const q=at(Math.cos(a)*(.141+.068*Math.sin(a*5)),.006,.182*Math.sin(a))
   const c=[0xac5b24,0x966039,0x80532a,0x967838,0xbb8f40][i%5]
   for(let j=-2;j<=2;j++){
    const pos=q.clone().add(at(Math.cos(a)*.015*j,.001*j,Math.sin(a)*.015*j))
    piece(rounded(0).scale(.012,.002,.024-.004*Math.abs(j)),c,pos,[.16,-a,.08])
   }
   stem(0x72512e,q.clone().add(at(-.064*Math.cos(a),-.002,-.064*Math.sin(a))),q,.002,.001)
  }
  for(let i=0;i<11;i++){
   const a=i*2.4
   oval([0x57392a,0x62422a,0x714d2e][i%3],at(.117*Math.cos(a),-.007,.088*Math.sin(a)),.072,.022,.051,.09*Math.sin(a),0)
  }
  oval(0x543522,new V(),.17,.009,.115)
 })
 litter.position.set(point.x,floor,point.z)
 if(forage){
  function nut(){
   return sculpt(group,(oval,stem)=>{
    oval(0xbe6c2f,at(.005,0,0),.017,.0105,.0105,0,2)
    oval(0x8c4e24,at(-.008,0,0),.009,.012,.012)
    for(let j=0;j<18;j++){
     const a=j*2.4
     oval(j%2?0x7b502a:0x996633,at(-.006-(j%3)*.003,.0107*Math.cos(a),.0107*Math.sin(a)),.0025,.0023,.0021,0,0)
    }
    stem(0x65371c,at(-.014,0,0),at(-.021,.005,0),.002,.001)
   })
  }
  for(let j=1;j<7;j++){
   const n=nut(),a=j*2.4
   n.position.set(point.x-.068+.061*Math.cos(a),floor+.024,point.z+.091*Math.sin(a))
   n.rotation.y=a
  }
  const food=nut()
  const seed=point.clone().setY(floor+.017)
  return (t,live)=>{
   const take=ease(.245,.31,t)
   food.visible=t<.51
   food.position.copy(seed).lerp(live,take)
   food.rotation.z=.64*take
   const chew=ease(.32,.48,t)
   food.position.x+=.028*chew
   food.position.y+=.033*chew
   food.scale.set(1-.36*chew,1-.52*chew,1-.15*chew)
  }
 }
 // Disturbed earth moves away from the nose in short successive bursts.
 const clods=new T.InstancedMesh(rounded(0),new T.MeshStandardMaterial({color:0x755037,roughness:1}),66)
 clods.frustumCulled=false
 clods.castShadow=true;clods.receiveShadow=true;group.add(clods)
 const transform=new T.Matrix4()
 const strokes=[.25,.45,.65].map(t=>({t,p:sample('snout_contact',t)}))
 return t=>{
  for(let i=0;i<66;i++){
   const stroke=strokes[i%3],a=i*2.4
   const f=ease(0,.146,t-stroke.t-.00044*i)
   const size=.012+.018*Math.sin(a*4)**2
   const scatter=.055+.11*Math.sin(a)**2
   const y=floor+.37*size+4*f*(1-f)*(.055+.075*Math.sin(3*a)**2)
   transform.makeScale(size,size*.81,size*.97).setPosition(
    stroke.p.x-.071*Math.cos(a)-scatter*f,y,stroke.p.z+.061*Math.sin(a)+f*.087*Math.sin(a*6))
   clods.setMatrixAt(i,transform)
  }
  clods.instanceMatrix.needsUpdate=true
 }
}

// Tear off one portion while the heavier piece remains planted. The bite
// follows the measured gap between lip and tongue, then recedes into the jaw.
function tearMeal(group,point,floor,sample,name,node,landmark){
 const lip=sample('lip',.291),hinge=sample('jaw',.291)
 const site=lip.clone().lerp(point,.5).addScaledVector(lip.clone().sub(hinge),.42)
 const top=T.MathUtils.clamp(site.y-floor-.025,.07,.22)
 const base=sculpt(group,(oval,stem,piece)=>{
  const colors=[0x90372b,0x793226,0xae5841,0xb8674a,0x723427]
  for(let i=0;i<26;i++){
   const a=i*2.4,h=(i+.5)/26,r=.11*(1-.54*h)
   const p=at(r*Math.cos(a),.026+h*top*.73,.65*r*Math.sin(a))
   oval(colors[i%5],p,.094-.025*h,.042,.063,.42*Math.sin(3*a))
   if(i%4===1)oval(0xd99d76,p.clone().add(at(-.014,.012,.034)),.073,.009,.021,-.24)
  }
  oval(0x773528,at(0,top*.57,0),.117,top*.49,.077,-.08)
  stem(0xb8855a,at(-.195,.028,-.018),at(-.107,.061,-.015),.02,.024)
  for(const s of [-1,1])oval(0xd1ac7c,at(-.199,.029,-.015+.019*s),.033,.024,.022)
 })
 base.position.set(site.x,floor,site.z)
 const strip=sculpt(group,(oval,stem)=>{
  for(let i=0;i<11;i++){
   const a=2.4*i
   stem(i%4===0?0xd3926a:i%2?0xa54430:0x722819,
    at(.018*Math.cos(a),0,.022*Math.sin(a)),at(-.028+.014*Math.cos(a),-.11,.015*Math.sin(a)),.012,.006)
  }
 })
 const held=new V(),rear=new V(),front=new V()
 return t=>{
  const close=ease(.235,.302,t),pull=ease(.38,.46,t)
  const chew=.48*ease(.51,.61,t)+.32*ease(.66,.74,t)+.20*ease(.79,.86,t)
  const jaw=landmark('jaw',new V()),upper=landmark('lip',new V()),lower=landmark('tongue',new V())
  front.copy(upper).sub(jaw).multiplyScalar(.42)
  held.lerpVectors(upper,lower,.5).add(front)
  held.lerp(jaw,chew)
  strip.position.copy(site).lerp(held,close)
  rear.copy(site).setY(floor+top*.67).sub(strip.position)
  rear.lerp(at(-.021,-.091,.006),pull).lerp(front.multiplyScalar(1.04),chew)
  const stretch=T.MathUtils.clamp(rear.length()/.11,.18,1.84)
  strip.quaternion.setFromUnitVectors(at(0,-1,0),rear.normalize())
  strip.scale.set(1/Math.sqrt(stretch+.3),stretch,1-.19*chew)
  strip.visible=chew<1
  base.scale.y=1-.13*ease(.29,.47,t)
 }
}

// Flies circle the hindquarters and scatter just as the tail passes.
// Sample the sweep first so a scrub lands on the same frame as playback.
function flies(group,point,floor,sample){
 const flies=[]
 for(let i=0;i<6;i++){
  const bug=sculpt(group,oval=>{
   oval(0x2d2724,new V(),.013,.009,.008,.12)
   for(const side of [-1,1])oval(0xd3d9c7,at(.006,.007,.009*side),.011,.003,.006,.45)
  })
  const phase=[.26,.49,.71][i%3]+.024*Math.sin(i)
  const perch=sample('tail_tip',phase)
  const side=Math.sign(perch.z)||1
  perch.x+=.044
  perch.z+=.083*side
  flies.push({bug,phase,perch,side})
 }
 return t=>flies.forEach(({bug,phase,perch,side},i)=>{
  const a=t*tau*4+2.4*i,dt=(t-phase+1.025)%1
  const scatter=ease(0,.095,dt)*(1-ease(.24,.75,dt))
  bug.position.copy(perch)
  bug.position.x+=.056*Math.sin(a)+(.215+.1*Math.cos(i))*scatter
  bug.position.y+=.061*Math.cos(a*2)+(.20+.13*Math.sin(i))*scatter
  bug.position.z+=.055*Math.sin(a*3)+side*.234*scatter
  bug.rotation.set(.5*Math.sin(5*a),a,.31*Math.sin(a))
 })
}

// Each point is sampled once in rig space, before the viewport's animated
// recentering. No specimen file or motion track is changed by this pass.
// The two butterfly rigs use different units. Build the corolla or wet
// ground once around the measured tip, with the stamens clear of its path.
function butterflyGarden(span,peacock){
 return function(group,p,floor,sample,action){
  const bed=new T.Group()
  bed.name='nectary'
  bed.position.copy(p)
  bed.scale.setScalar(span)
  group.add(bed)
  const ground=(floor-p.y)/span
  const wet=action==='drink'||action==='puddle'||action==='sip'
  const gold=peacock?0xfbbb53:0xffca57
  if(!wet){
   const palette=peacock?[0xbc4f88,0xe780ae,0xf2a9c7]:[0xe05d3d,0xf78358,0xffb475]
   sculpt(bed,(oval,stem,piece)=>{
    const foot=at(peacock?.049:-.069,ground,-.033)
    const knee=at(peacock?.018:-.018,ground*.6,-.016)
    stem(0x526b31,foot,knee,.0058,.005)
    stem(0x769041,knee,at(0,-.015,0),.005,.007)
    for(let j=0;j<3;j++){
     const a=j*2.15+.37,dir=at(Math.cos(a),0,Math.sin(a))
     const start=foot.clone().lerp(knee,.19+j*.23)
     const tip=start.clone().addScaledVector(dir,.073).setY(start.y+.017)
     const center=start.clone().lerp(tip,.5)
     piece(rounded(2).scale(.038,.0025,.013),[0x658039,0x7a9649,0x809e46][j],center,[0,-a,.18*Math.cos(a)])
     stem(0xa7b770,start,tip,.0013,.0004)
    }
    oval(0x8c963f,at(0,-.015,0),.031,.011,.031,0,2)
    for(let j=0;j<10;j++){
     const a=j*tau/10,r=.025+.002*Math.sin(8*j)
     const petal=rounded(2).scale(j%2?.027:.022,.004,.011).rotateZ(j%2?.16:.08).rotateY(-a)
     piece(petal,palette[j%3],at(r*Math.cos(a),-.008,r*Math.sin(a)))
    }
    for(let j=0;j<21;j++){
     const a=j*2.4,r=.007+.013*Math.sqrt(j/21),height=.001+.003*Math.cos(7*j)
     const pad=at(Math.cos(a)*r,height,Math.sin(a)*r)
     stem(0xd77a30,pad.clone().setY(-.012),pad,.0028,.0017)
     oval(j%2?gold:0xffe099,pad,.0023,.002,.0023)
    }
    oval(0xbc6433,at(0,-.005,0),.01,.004,.01)
   })
   const drop=sculpt(bed,oval=>oval(0xffde7e,at(0,-.0026,0),.004,.0026,.004,0,2))
   drop.name='nectar-drop'
   drop.material.roughness=.18
   return (t,live)=>{
    const reach=1-ease(.002,.018,p.distanceTo(live)/span)
    drop.scale.setScalar(1-.24*reach)
   }
  }
  const rim=a=>1+.11*Math.sin(3*a)+.09*Math.cos(5*a+.6)+.04*Math.sin(8*a)
  function basin(x,y,z){
   const geo=rounded(5),v=geo.attributes.position
   for(let i=0;i<v.count;i++){
    const r=rim(Math.atan2(v.getZ(i),v.getX(i)))
    v.setXYZ(i,x*r*v.getX(i),y*v.getY(i),z*r*v.getZ(i))
   }
   geo.computeVertexNormals()
   return geo
  }
  const mud=sculpt(bed,(oval,stem,piece)=>{
   piece(basin(.113,.005,.075),0x75604b,at(0,ground-.004,0))
   for(let j=0;j<32;j++){
    const a=j*2.4,r=1+.09*Math.cos(19*j),s=.003+.005*Math.pow(Math.sin(j*17),2)
    const q=at(.089*r*rim(a)*Math.cos(a),ground,.057*r*rim(a)*Math.sin(a))
    oval([0x877360,0xaa916f,0x635449,0x9f805d][j%4],q,s*1.33,s*.64,s,.22*Math.sin(a))
    if(j%8===1){
     for(let k=-1;k<=1;k++)stem(k?0x859049:0xa5ac63,q,q.clone().add(at(.014*k,.021-.004*k,-.009)),.0018,.00025)
    }
   }
  })
  mud.material.roughness=.47
  const water=sculpt(bed,(oval,stem,piece)=>piece(basin(.087,.003,.055),0x648e86,at(0,-.003,0)))
  water.name='wet-surface'
  water.material.roughness=.15
  const ring=new T.Mesh(new T.RingGeometry(.92,1,42),new T.MeshBasicMaterial({
   color:0xddf4da,transparent:true,depthWrite:false,side:T.DoubleSide
  }))
  ring.rotation.x=-Math.PI/2
  ring.position.y=.00042
  bed.add(ring)
  return (t,live)=>{
   const radius=Math.hypot((live.x-p.x)/(.087*span),(live.z-p.z)/(.055*span))
   const reach=(1-ease(.002,.009,Math.abs(p.y-live.y)/span))*(1-ease(.55,1,radius))
   const f=(t*5)%1
   ring.position.x=(live.x-p.x)/span
   ring.position.z=(live.z-p.z)/span
   ring.scale.setScalar(.003+.023*f)
   ring.material.opacity=.65*Math.sin(Math.PI*f)*reach
  }
 }
}
const sulphurGarden=butterflyGarden(1.94,false)
const peacockGarden=butterflyGarden(.065402,true)
// A section of overripe fruit lies on its cut face. The butterfly sweeps
// the exposed pulp with its proboscis. Only the juice meniscus recedes.
function fallenFruit(group,p,floor){
 const bed=new T.Group()
 bed.position.copy(p)
 bed.name='nectary'
 group.add(bed)
 const r=.0108,h=p.y-floor
 bed.position.z+=.0045
 const edge=a=>1+.044*Math.cos(5*a+.45)+.054*Math.sin(3*a+.73)
 const xy=(a,m,y)=>at(Math.cos(a)*m*r*edge(a),y,Math.sin(a)*m*r*edge(a)*.79)
 function disk(radius,height,color,top){
  return sculpt(bed,(oval,stem,piece)=>{
   const geo=new T.CylinderGeometry(1,.96,height,45,1)
   const v=geo.attributes.position
   for(let j=0;j<v.count;j++){
    const angle=Math.atan2(v.getZ(j),v.getX(j))
    v.setXYZ(j,v.getX(j)*r*radius*edge(angle),v.getY(j),v.getZ(j)*.79*r*radius*edge(angle))
   }
   geo.computeVertexNormals()
   piece(geo,color,at(0,top-height/2,0))
  })
 }
 disk(1,h-.00023,0xb98436,-.00023)
 disk(.9,.0004,0xd59e4f,-.00009)
 const pulp=disk(.82,.0004,0xf4ce83,0)
 pulp.name='fruit-pulp'
 pulp.material.roughness=.3
 sculpt(bed,(oval,stem,piece)=>{
  for(let i=0;i<31;i++){
   const a=i*2.4
   const tip=xy(a,.56+.2*Math.sin(i*11)**2,.000021)
   stem(i%3?0xedbe75:0xf9dba3,xy(a,.16,.000013),tip,.000066,.000024)
   const spot=xy(a,1,-.00045-(h-.00065)*(.5+.48*Math.cos(i*7)))
   oval(i%3?0x946430:0x593f25,spot,.00032,.00025+.00035*Math.sin(i*4)**2,.00028)
  }
  for(let i=0;i<9;i++){
   const a=Math.floor(i/3)*tau/3+.2*(i%3)
   oval(i%3?0xbf8b4a:0x976336,xy(a,.16+.066*(i%3),.00002),.00025,.000063,.00018)
  }
  for(let j=0;j<4;j++){
   const pt=xy(1.3+.09*j,1.4,-h)
   oval(j%2?0x78532a:0x93723c,pt,.00057,.00034,.00058)
  }
 })
 const bead=sculpt(bed,oval=>oval(0xffe4ab,at(0,.00003,-.0045),.0015,.00016,.0011,0,2))
 bead.material.roughness=.08
 return (t,live)=>{
  const level=1-.4*(1-ease(.0004,.0024,p.distanceTo(live)))
  bead.scale.set(1,level,1)
 }
}
// Bactrian camel. The shrub remains rooted. The upper shoot bends with
// the lips, parts at the bite, then feeds lengthwise between them.
function camelBrowse(group,point,floor,sample,action,node){
 const soil=at(point.x-.47,floor,point.z+.09)
 const hinge=point.clone().add(at(-.38,-.165,.021))
 const twig=point.clone().lerp(hinge,.31)
 const upper=twig.clone().sub(hinge)
 const forward=upper.clone().normalize()
 function spray(g,a,b,amount,phase){
  const x=at(0,0,1)
  const along=b.clone().sub(a).normalize()
  const y=new V().crossVectors(along,x).normalize()
  x.crossVectors(y,along).normalize()
  for(let k=0;k<amount;k++){
   const fa=(k+.4)/amount,u=a.clone().lerp(b,fa)
   const angle=k*2.4+phase
   const out=x.clone().multiplyScalar(Math.sin(angle)).addScaledVector(y,Math.cos(angle))
   const length=.053+.024*Math.cos(8*angle)**2
   const leafTip=u.clone().addScaledVector(out,length*.69).addScaledVector(along,length*.6)
   const mid=u.clone().lerp(leafTip,.44).add(at(0,.008,0))
   const green=[0x718043,0x97a556,0x869546,0xb1ad62][(k+phase)%4]
   g(green,u,mid,.0019,.009)
   g(green,mid,leafTip,.009,.0007)
  }
 }
 sculpt(group,(oval,stem)=>{
  const base=soil.clone().lerp(hinge,.43).add(at(-.04,0,-.08))
  stem(0x624a31,soil,base,.052,.028)
  stem(0x766041,base,hinge,.03,.012)
  for(let i=0;i<11;i++){
   const a=i*2.4
   const from=i<3?soil.clone().lerp(base,.44):base.clone().lerp(hinge,(i-3)*.114)
   const branch=from.clone().add(at(.215*Math.cos(a)-.065,.17+.09*Math.sin(i*17)**2,.29*Math.sin(a)))
   stem(0x755739,from,branch,.013,.005)
   for(let j=0;j<3;j++){
    const end=branch.clone().add(at(.125*Math.cos(a+j),.11+.045*Math.sin(i+9*j),.095*Math.sin(a-j)))
    const start=from.clone().lerp(branch,.54+.215*j)
    stem(0x8e7649,start,end,.005,.0015)
    spray(stem,start,end,7,2*i+j)
   }
  }
  for(let i=0;i<20;i++){
   const s=.018+.021*Math.sin(i*3.6)**2
   oval(i%2?0xa99060:0x92724b,soil.clone().add(at(.36*Math.sin(i*7),.001,.275*Math.cos(i*17))),s*1.2,s*.39,s)
  }
 })
 const shoot=sculpt(group,(oval,stem)=>{
  const end=twig.clone().sub(hinge)
  stem(0x977749,at(0,0,0),end,.012,.004)
  spray(stem,at(0,0,0),end,10,3)
 })
 shoot.position.copy(hinge)
 const leaves=sculpt(group,(oval,stem)=>{
  const start=twig.clone().sub(point)
  stem(0x99a151,start,at(0,0,0),.004,.002)
  spray(stem,start,at(0,0,0),8,1)
 })
 leaves.name='camel-browse-tip'
 shoot.name='browsed-sprig'
 const release=.450
 const breakPoint=sample(node,release)
 const tip=twig.clone().sub(point)
 const guide=new T.Quaternion()
 const z=at(0,0,1)
 function pull(t,q){
  const offset=q.clone().sub(point)
  guide.setFromAxisAngle(z,-.08*ease(.408,.45,t))
  return tip.clone().applyQuaternion(guide).add(point).addScaledVector(offset,ease(.345,.408,t))
 }
 const breakTip=pull(release,breakPoint)
 return (t,live)=>{
  const end=t<=release?pull(t,live):breakTip.clone().lerp(twig,ease(release,.56,t))
  const length=end.sub(hinge).length()
  shoot.scale.setScalar(length/upper.length())
  shoot.quaternion.setFromUnitVectors(forward,end.normalize())
  const grip=ease(.345,.408,t)
  // Ingest in three pulls, then tuck the last leaflet under the upper lip.
  const feed=.35*ease(.487,.55,t)+.38*ease(.58,.654,t)+.27*ease(.687,.794,t)
  const rot=-.08*ease(.408,.45,t)-.25*ease(.45,.59,t)+.045*Math.sin(t*87)*ease(.45,.56,t)
  leaves.position.copy(point).lerp(live,grip).addScaledVector(at(1,.13,0),.192*feed)
  leaves.rotation.z=rot
  leaves.scale.set(1,1-.52*feed,1-.51*feed)
  leaves.visible=t<.824
 }
}
// A loose raft of floating feed. Three grains enter the open lips at
// different instants. The rest stay on the surface after the fish dips.
function floatingGrains(group,p,floor,sample,name,node,landmark){
 const grains=[],inside=new V(),v=new V()
 const grainColors=[0xcf7934,0xe4a456,0xbe5b23,0xcf943f,0xa5532b]
 for(let j=0;j<9;j++){
  const radius=.0128+.0016*Math.sin(j*51)
  const obj=sculpt(group,(oval,stem)=>{
   oval(grainColors[j%5],new V(),radius,.85*radius,1.2*radius,.2*j,2)
   for(let i=0;i<9;i++){
    const a=tau*i/9
    oval(i%3?0xa35f2e:0xf5c277,at(Math.cos(a)*radius*.91,radius*.3*Math.sin(a*5),Math.sin(a)*radius*1.07),.0011,.0019,.0011,a)
   }
  })
  const a=j*2.4,r=j<3?.025+.021*j:.067+.013*j
  const origin=p.clone().add(at(-r*(.65+.35*Math.cos(a)),.022,r*Math.sin(a)))
  obj.name='koi-grain-'+j
  grains.push({obj,origin})
 }
 const waves=Array.from({length:3},()=>{
  const g=new T.RingGeometry(.975,1,64)
  const ring=new T.Mesh(g,new T.MeshBasicMaterial({color:0xe3f7d1,transparent:true,opacity:0,side:T.DoubleSide,depthWrite:false}))
  ring.rotation.x=-Math.PI/2
  ring.position.copy(p).y+=.026
  group.add(ring)
  return ring
 })
 return (t,mouth)=>{
  inside.copy(landmark('mouth_inner',new V()))
  for(let j=0;j<grains.length;j++){
   const {obj,origin}=grains[j],phase=t*tau+j*1.391
   const contact=.634+(j-1)*.025
   const slip=j<3?ease(contact-.091,contact,t):0
   const down=j<3?ease(contact+.006,contact+.096,t):0
   v.set(.012*Math.sin(phase),.003*Math.sin(2*phase),.008*Math.cos(phase))
   if(j>=3)v.x-=.048*ease(.60,.79,t)
   obj.position.copy(origin).add(v).lerp(mouth,slip).lerp(inside,down)
   obj.rotation.set(phase*.5,phase,.15+slip)
   obj.visible=down<1
  }
  waves.forEach((o,j)=>{
   const u=T.MathUtils.clamp((t-.487-j*.063)*3.1,0,1)
   o.scale.setScalar(.026+.176*u)
   o.material.opacity=.54*Math.sin(Math.PI*u)
  })
 }
}
// Suspended particles indicate the intake and two outflows without
// suggesting that the gills emit continuous jets of air.
// Prey is skinned into the signed model. Follow the jaw and both gill rims
// with suspended particles without introducing a second food object.
function fusilierCurrent(group,p,floor,sample,name,node,landmark){
 const pump=name==='gill_pump',lunge=name==='prey_intercept'
 const intake=pump?[.09,.39]:lunge?[.49,.615]:[.22,.411]
 const outflow=lunge?[.71,.932]:pump?[.625,.966]:[.615,.949]
 const dust=new T.InstancedMesh(rounded(0),new T.MeshBasicMaterial({color:0xdbf4d6,transparent:true,opacity:.57,depthWrite:false}),42)
 dust.name='fusilier-current'
 dust.frustumCulled=false
 group.add(dust)
 const m=new T.Matrix4()
 return t=>{
  for(let strand=0;strand<3;strand++){
   const s=strand===1?1:-1
   const [start,end]=strand?outflow:intake
   const key=strand?(strand===1?'LeftGill':'RightGill'):'Maxilla'
   for(let i=0;i<14;i++){
    const phase=(t-start)/(end-start)
    const f=T.MathUtils.clamp((phase-.22*i/14)/.78,0,1)
    const d=strand?f:1-f,a=i*2.4+.5*f
    const r=.0038*(1+.36*Math.sin(i*4))*Math.sin(f*Math.PI)**1.4
    const point=strand
     ?new V(.367+.32*d,-s*(.064+.133*d),-.139+.101*Math.sin(a)+.081*d*d)
     :new V(-.245-.32*d,Math.cos(a)*(.021+.11*d),-.042+Math.sin(a)*(.018+.091*d))
    m.makeScale(1.55*r,r,r).setPosition(landmark(key,point))
    dust.setMatrixAt(14*strand+i,m)
   }
  }
  dust.instanceMatrix.needsUpdate=true
 }
}
function opercularFlow(group,p,floor,sample,name,node,landmark,unit=1){
 const grains=new T.InstancedMesh(rounded(0),new T.MeshBasicMaterial({color:0xeaffd5,transparent:true,opacity:.67,depthWrite:false}),54)
 grains.name='water-tracers';grains.frustumCulled=false;group.add(grains)
 const m=new T.Matrix4(),v=new V()
 return (t,lip)=>{
  for(let j=0;j<3;j++){
   const side=j===1?1:-1
   const origin=j===0?lip:landmark(j===1?'outlet_L':'outlet_R',new V())
   const start=j?.538:.129
   for(let i=0;i<18;i++){
    const a=i*2.4,f=T.MathUtils.clamp((t-start-.14*i/18)*4.18,0,1)
    const h=Math.sin(f*Math.PI),r=(.002+.0016*Math.sin(a)**2)*h*unit
    const d=(j?f:1-f),spread=(.006+.047*d)*(.5+.5*Math.cos(a*4)**2)
    v.set((j?.139:-.124)*d,Math.sin(a)*spread+.027*d*d,Math.cos(a)*spread+(j?side*.071*d:0)).multiplyScalar(unit).add(origin)
    m.makeScale(r*1.74,r,r);m.setPosition(v);grains.setMatrixAt(j*18+i,m)
   }
  }
  grains.instanceMatrix.needsUpdate=true
 }
}
function gravelBed(group,p,floor,sample,name,node,landmark){
 const sifting=name==='sift_spit'
 p=p.clone().setY(-.3413)
 const sand=sculpt(group,(oval,stem)=>{
  oval(0x80684b,at(0,-.028,0),.22,.025,.126,0,3)
  for(let j=0;j<165;j++){
   const a=j*2.4,r=Math.sqrt(j/165),s=.005+.011*Math.sin(j*3.791)**2
   const pt=at(.221*r*Math.cos(a),-.006-.021*r*r,.127*r*Math.sin(a))
   oval([0xa59572,0xc09c6b,0x6e6957,0xcbb68a,0x796a49][j%5],pt,1.48*s,s*.52,s,.16*Math.sin(a))
  }
 })
 sand.position.copy(p);sand.name='stream-gravel'
 const grit=new T.InstancedMesh(rounded(0),new T.MeshStandardMaterial({color:0xe0c394}),36)
 grit.frustumCulled=false
 group.add(grit)
 const m=new T.Matrix4(),pt=new V()
 const sources=Array.from({length:9},(_,i)=>sifting?sample(node,.519+i*.009):p)
 const dest=new V()
 return(t,mouth)=>{
  for(let j=0;j<36;j++){
   const a=j*2.4,k=j/36
   const emit=sifting?.519+(j%9)*.009:.415+.116*k
   const f=T.MathUtils.clamp((t-emit)/(sifting?.346:.29),0,1)
   const r=(.0014+.0015*k)*Math.sin(f*Math.PI)**.48
   dest.set((sifting?-.14:-.043)+Math.sin(a)*.061,-.007,.086*Math.cos(a)).add(p)
   pt.copy(sources[j%9]).lerp(dest,sifting?f*f:f)
   pt.y+=Math.sin(Math.PI*f)*(sifting?.018:.046)*(.4+k)
   pt.x-=(sifting?.061:.023)*Math.sin(Math.PI*f)
   m.makeScale(r,r*.81,r);m.setPosition(pt);grit.setMatrixAt(j,m)
  }
  grit.instanceMatrix.needsUpdate=true
 }
}

// One thin host leaf for contact tasting and the abdomen-curl pose.
// Keep the standing zone flat and roll only the outside of the lamina.
function hostLeaf(group,p,floor,sample,action,node,landmark){
 const lay=action==='oviposit'
 const mid=sample('mid_claw_L',.5).lerp(sample('mid_claw_R',.5),.5)
 const center=at(mid.x,0,mid.z),rear=lay?p.x+.045:1.08
 const extent=Math.max(.76,rear-mid.x),length=extent+1.85
 const low=lay?-.001:0
 const atLeaf=(u,v)=>{
  const edge=Math.sin(Math.PI*u)**.38
  const w=edge*(1.21+.24*u)
  const crease=.01*v*v*edge+(.026+.009*Math.sin(11*u+v))*v**8*edge
  return at(mid.x-1.85+u*length+.63*v*v*edge*u,low*ease(.84,1,u)-.014+crease+.094*(1-ease(.01,.26,u)),center.z+v*w)
 }
 const rows=46,cross=20,vertices=[],indices=[],tints=[],tint=new T.Color()
 for(let i=0;i<=rows;i++){
  const u=i/rows
  for(let j=0;j<=cross;j++){
   const v=2*j/cross-1
   vertices.push(...atLeaf(u,v).toArray())
   tint.set(v>0?0x648245:0x587b3e).multiplyScalar(.92+.083*Math.cos(43*u-6*Math.abs(v))+.21*v*v)
   tints.push(tint.r,tint.g,tint.b)
   if(i&&j){
    const k=i*(cross+1)+j
    indices.push(k-cross-2,k-cross-1,k,k-cross-2,k,k-1)
   }
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
 g.setAttribute('color',new T.Float32BufferAttribute(tints,3))
 g.setIndex(indices);g.computeVertexNormals()
 const blade=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,roughness:.55,side:T.DoubleSide}))
 blade.name='host-lamina';blade.receiveShadow=true;group.add(blade)
 sculpt(group,(oval,stem)=>{
  for(let j=0;j<24;j++)stem(0x9bb660,atLeaf(j/24,0),atLeaf((j+1)/24,0),.004+j*.0006,.0046+j*.0006)
  for(const sign of [-1,1])for(let i=0;i<7;i++){
   const u=.18+i*.124
   let last=atLeaf(u,0)
   for(let j=1;j<=8;j++){
    const f=j/8,next=atLeaf(u-.153*f**1.5,sign*.93*f)
    stem(0x97ac61,last,next,.008-.005*f,.007-.005*f);last=next
   }
  }
  const a=atLeaf(1,0),b=a.clone().add(at(.38,-.064,.296))
  stem(0x728d45,a,b,.023,.029)
 })
 // Single attachment under the host leaf, scaled from https://scialert.net/fulltext/?doi=ijzr.2015.177.187.
 const egg=lay?sculpt(group,oval=>oval(0xbe4a33,new V(),.032,.023,.032,0,3)):null
 if(egg)egg.name='under-leaf-egg'
 return (t,live)=>{
  if(egg){
   const deposit=ease(.528,.61,t)
   egg.position.copy(p).setY(-.015-.022*deposit)
   egg.scale.setScalar(deposit)
   egg.visible=deposit>0
  }
  const load=1-ease(.018,.13,Math.abs(live.y))
  group.rotation.x=.0025*load*Math.sin(t*tau*3)
 }
}
// Anchor a tear-off piece on a larger meal. The strip stretches between
// the teeth and the anchored end, releases and feeds into the mouth.
function pullStrip(group,p,floor,sample,action,node,landmark){
 const height=Math.max(.026,p.y-floor)
 const base=sculpt(group,(oval,stem,piece)=>{
  const tones=[0x873327,0x713129,0xb65a48,0xa84632,0x984536]
  oval(0x843127,at(.04,.26*height,0),.122,.3*height,.078,.04,3)
  for(let i=0;i<17;i++){
   const a=i*2.4,r=.061*(1-.015*i)
   const pos=at(.037+r*Math.cos(a),height*(.19+.012*i),.044*Math.sin(a))
   const h=.21*height
   oval(tones[i%5],pos,.063,h,.034,.135*Math.sin(3*a))
   if(i%3===0)oval(0xd99c74,pos.clone().add(at(.005,.83*h,0)),.047,h*.17,.027,.147*Math.sin(3*a))
  }
  stem(0xdec09e,at(.068,.018,-.011),at(.194,.026,.014),.017,.015)
  for(const s of [-1,1])oval(0xf2cab1,at(.188,.024,.012+s*.012),.02,.018,.014,.13)
 })
 base.name='meal-remnant'
 base.position.set(p.x,floor,p.z)
 const release=at(p.x+.027,floor+.38*height,p.z)
 const strip=sculpt(group,(oval,stem)=>{
  for(let j=0;j<16;j++){
   const a=j*2.4,col=j%7===0?0xe5af87:j%2?0x9e4336:0xb5543d
   const x=.011*Math.sin(a),z=.013*Math.cos(a)
   const joint=at(x*1.4,.036,z*1.28)
   stem(col,at(x,0,z),joint,.0052,.0057)
   stem(col,joint,at(x*.77,.075,z*.81),.0057,.0036)
  }
 })
 strip.name='gripped-strip';strip.userData.pin=.38*height
 const rear=new V(),axis=new V()
 return(t,mouth)=>{
  const hold=ease(.418,.442,t),free=ease(.475,.556,t)
  const swallow=.23*ease(.744,.778,t)+.42*ease(.791,.836,t)+.35*ease(.857,.916,t)
  const throat=landmark('Throat',new V())
  const lead=strip.position.copy(p).lerp(mouth,hold)
  lead.x+=.007*hold
  lead.lerp(throat,swallow)
  rear.copy(release)
  rear.lerp(axis.copy(mouth).add(at(.019*Math.cos(t*31),-.067,.011*Math.sin(t*32))),free)
  rear.lerp(mouth,ease(0,.67,swallow)).lerp(throat,ease(.45,1,swallow))
  axis.copy(rear).sub(lead)
  const length=axis.length()
  if(length>.00001)strip.quaternion.setFromUnitVectors(at(0,1,0),axis.normalize())
  const stretch=Math.max(.12,length/.075)
  const thickness=T.MathUtils.clamp(1/Math.sqrt(stretch),.5,1.16)
  strip.scale.set(thickness,stretch,thickness)
  strip.visible=swallow<1
  base.scale.y=1-.103*ease(.42,.565,t)
 }
}

// A ripe fruit is cupped in the fingertips and passed into the lip opening.
// The solid skin stays full size until it is behind the lips.
function gatherFruit(group,p,floor,sample,name,node,landmark){
 const radius=0.03625
 const fruit=sculpt(group,(oval,stem)=>{
  oval(0xc76223,at(0,0,0),.98,1,.97,.12,3)
  for(let i=0;i<9;i++){
   const a=tau*i/9
   oval([0xe47729,0xd2771c,0xd88823][i%3],at(.335*Math.cos(a),.03,.335*Math.sin(a)),.66,.94,.66,-.04*Math.cos(a),2)
  }
  for(let i=0;i<38;i++){
   const a=i*2.4,h=Math.sin(i*3.827)*.81,d=Math.sqrt(1-h*h)
   oval(i%2?0xe9a943:0xad4c22,at(.971*d*Math.cos(a),h,.971*d*Math.sin(a)),.034,.043,.036)
  }
  oval(0x743c1e,at(0,.968,0),.18,.055,.18)
  stem(0x5f4824,at(0,.92,0),at(-.07,1.122,0),.079,.05)
  for(let i=0;i<5;i++){
   const a=tau*i/5
   oval(0x7a7323,at(.139*Math.cos(a),.937,.139*Math.sin(a)),.125,.048,.138,.04)
  }
 })
 fruit.name='cupped-fruit'
 const base=p.clone().setY(floor+radius)
 return(t,hand)=>{
  const grip=ease(0.244,0.265,t),transfer=ease(0.575,0.6,t)
  const seal=ease(0.61,0.642,t),swallow=ease(0.689,0.774,t)
  const lip=landmark('mouth_contact',new V())
  const cavity=landmark('mouth_inner',new V())
  const throat=landmark('throat',new V())
  fruit.position.copy(base).lerp(hand,grip).lerp(lip,transfer).lerp(cavity,seal).lerp(throat,swallow)
  fruit.rotation.z=.22+.87*ease(0.265,0.575,t)-.35*seal
  fruit.scale.set(radius,radius*(1-.31*seal),radius*(1-.1*seal))
  fruit.visible=swallow<1
 }
}

// A nip bends the filament tips while their holdfasts stay on the rock.
function cropAlgae(group,p,floor,sample,name,node,landmark){
 const s=1
 const rock=sculpt(group,(oval,stem)=>{
  oval(0x554e3f,at(-.013,-.026,0),.056,.019,.033,-.2,3)
  oval(0x777453,at(-.014,-.022,0),.047,.015,.035,-.19,2)
  for(let i=0;i<151;i++){
   const a=i*2.4,x=.042*Math.cos(a)*Math.sqrt(i/153),z=.028*Math.sin(a)*Math.sqrt(i/153)
   const h=.0038*Math.sin(a*17)**2,y=-.007-.195*x-.009*i/153
   const b=at(x-.014,y,z)
   const col=[0x627331,0x526426,0x6f812e,0x96a445,0x829341][i%5]
   oval(col,b,.004,.0024,.004,.05)
   stem(col,b,at(b.x-.001,b.y+.0025+h,b.z+.0012*Math.sin(a)),.00048,.00019)
  }
 })
 rock.name='algae-outcrop';rock.position.copy(p);rock.scale.setScalar(s)
 const nip=sculpt(group,(oval,stem)=>{
  for(let i=0;i<16;i++){
   const a=i*2.4,x=.0022*Math.sin(a),z=.0023*Math.cos(a)
   const col=[0x929833,0x99ab52,0x768d2e][i%3]
   stem(col,at(x,0,z),at(1.3*x,-.0032,1.2*z),.00018,.00031)
   stem(col,at(1.3*x,-.0032,1.2*z),at(x,-.006,z),.00031,.00025)
  }
 })
 nip.name='grazed-filaments'
 const attach=p.clone().add(at(0,-.006*s,0)),axis=new V()
 return (t,rim)=>{
  const caught=ease(0.433,0.46,t),torn=ease(0.54,0.609,t)
  const draw=ease(0.68,0.81,t)
  const inner=landmark('mouth_inner',new V())
  nip.position.copy(p).lerp(rim,caught).lerp(inner,draw)
  axis.copy(attach).sub(nip.position).lerp(at(-.003*s,-.004*s,0),torn)
  if(axis.lengthSq()>1e-12)nip.quaternion.setFromUnitVectors(at(0,-1,0),axis.clone().normalize())
  nip.scale.set(s,axis.length()/.006,s)
  nip.visible=draw<1
 }
}
function lakeFlow(...args){
 return opercularFlow(...args,.245)
}

// One longitudinal coordinate per vertex, from nose to tail. Advance the
// mesh between the jaws in alternating increments. The exterior keeps its
// natural length while the swallowed portion bends toward the throat.
function jawTransfer(group,p,floor,sample,name,node,landmark){
 const factor=1
 const rest=at(-.279,floor+.014,.0018)
 const meal=sculpt(group,(oval,stem)=>{
  oval(0x8a7763,at(-.04,.001,0),.026,.0134,.013,.02,2)
  oval(0xbaa895,at(-.035,-.004,0),.021,.009,.011,.07,2)
  oval(0x776859,at(-.025,.004,0),.012,.011,.0115,-.14,2)
  oval(0x93826e,at(-.014,.001,0),.014,.0105,.009,.12,2)
  oval(0xb1a18d,at(-.006,-.001,0),.006,.005,.005,0,2)
  oval(0x925d52,at(0,-.001,0),.0015,.0012,.0015)
  for(const s of [-1,1]){
   oval(0x605149,at(-.0105,.0035,.0073*s),.0022,.00055,.001,-.09)
   oval(0x9c7566,at(-.019,.009,.007*s),.005,.006,.002,-.31)
   oval(0xbf9780,at(-.019,.009,.0082*s),.0036,.0044,.0012,-.31)
   oval(0x80705e,at(-.053,-.002,.008*s),.009,.009,.0052)
   stem(0xb38471,at(-.053,-.006,.009*s),at(-.066,-.009,.007*s),.0024,.0019)
   stem(0xa4836c,at(-.024,-.003,.009*s),at(-.034,-.01,.007*s),.002,.0012)
  }
  let last=at(-.06,-.002,0)
  for(let i=1;i<=12;i++){
   const v=i/12,next=at(-.06-.035*v,-.002-.008*Math.sin(v*1.65),-.006*Math.sin(4*v))
   stem(0xb08977,last,next,.00157-.00084*v,.0015-.00084*v)
   last=next
  }
 })
 meal.name='tracked-meal';meal.frustumCulled=false
 const positions=meal.geometry.attributes.position
 const ref=positions.array.slice()
 const center=new V(),direction=new V(),zero=at(-1,0,0)
 const q=new T.Quaternion(),offset=new V()
 return(t,chin)=>{
  const transfer=ease(0.167,0.226,t)
  center.copy(chin).lerp(landmark('upper_lip',new V()),.5)
  const throat=landmark('throat',new V())
  direction.copy(center).sub(throat)
  const reach=direction.length()
  direction.normalize()
  direction.lerp(zero,1-transfer).normalize()
  q.setFromUnitVectors(zero,direction)
  const pull=.089*(ease(0.226,.268,t)+ease(.268,.33,t)+ease(.33,0.393,t)+ease(0.393,0.456,t)+ease(0.456,.519,t)+ease(.519,.582,t)+ease(.582,0.645,t))+.377*ease(0.645,0.781,t)
  const advance=.11*pull*factor
  meal.position.copy(rest).lerp(center,transfer)
  for(let i=0;i<positions.count;i++){
   const x=-(ref[3*i]*factor+advance)
   const d=x>=0?x:-reach*.89*Math.tanh(-x/(reach*.89))
   const w=1-.77*ease(0,.029*factor,-x)
   offset.set(-d,ref[3*i+1]*w*factor,ref[3*i+2]*w*factor).applyQuaternion(q)
   positions.setXYZ(i,offset.x,offset.y,offset.z)
  }
  positions.needsUpdate=true
  meal.geometry.computeVertexNormals()
  meal.visible=pull<1
 }
}

// Juvenile at a host anemone. Only the leading copepod is swept into the mouth.
// Body and forked tail travel past the lips without a size or opacity change.
function planktonDrift(group,p,floor,sample,name,node,landmark){
 const pod=sculpt(group,(oval,stem)=>{
  oval(0xffb565,at(-.00005,0,0),.00058,.000286,.000228,-.24,2)
  oval(0xffdda5,at(.00019,.00003,0),.00034,.000255,.000209,.04)
  oval(0x332130,at(.000426,.000075,0),.000085,.000085,.00014)
  for(let j=0;j<5;j++)oval(0xf49e55,at(-.00034-j*.000115,.00006+.00005*j,0),.00016,.0002-j*.00002,.00017-j*.000018,-.34)
  for(const sign of [-1,1]){
   const a=at(.00029,.00006,sign*.00014),b=at(.00028,.00043,sign*.0004)
   stem(0xfde9b6,a,b,.000038,.000029)
   stem(0xffe7ac,b,at(-.00058,.00061,sign*.00062),.000029,.00001)
   stem(0xe6a261,at(-.00086,.00029,0),at(-.00112,.00031,sign*.00018),.000069,.00002)
   for(let i=0;i<5;i++)stem(0xffd398,at(.00015-.00012*i,-.00016,sign*.0001),at(-.00006-.00013*i,-.00038+.00004*i,sign*.0002),.000044,.000021)
  }
 })
 pod.name='drifting-copepod'
 const others=[pod.clone(),pod.clone()]
 others.forEach((other,i)=>{other.name='free-swimmer-'+i;other.scale.setScalar(.74+i*.12);group.add(other)})
 return(t,lip)=>{
  const inner=landmark('mouth_inner',new V())
  const grab=ease(0.416,0.483,t),gulp=ease(0.49,0.6,t)
  const a=Math.sin(t*tau*3.8)
  pod.position.copy(p).add(at(-.004+.002*t,.00036*a,.00023*Math.cos(t*tau*2)))
    .lerp(lip,grab).lerp(inner,gulp)
  pod.rotation.z=.26*a*(1-grab)
  pod.visible=t<0.6
  others.forEach((o,i)=>{
   const s=i===0?-1:1,w=t*tau*3.2+i*3,scatter=ease(0.416,0.6,t)
   o.position.copy(p).add(at(-.0047+.0016*Math.sin(w)-.005*scatter,s*(.0033+.0008*Math.cos(w)+.003*scatter),s*.002))
   o.rotation.z=w*.32+s*scatter
  })
 }
}
function reefVentilation(...args){
 return opercularFlow(...args,.058)
}
// A ring of narrow flexible tentacles surrounds a channel wider than the juvenile.
// The bases are stationary. The flexible portions bend outwards during entry.
function hostAnemone(group,p,floor,sample,name,node,landmark){
 const diving=name==='anemone_dive'
 const foot=at(-0.0207,0.007,0.0004)
 const plate=sculpt(group,(oval)=>{
  oval(0x835c4c,at(0,-.004,0),.035,.006,.022,0,2)
  oval(0xb8855f,at(0,-.001,0),.032,.004,.021,0,2)
  oval(0xad7655,at(0,.0003,0),.029,.0034,.018,0,2)
 })
 plate.name='host-disc';plate.position.copy(foot)
 const clusters=[]
 for(let j=0;j<6;j++){
 const crown=sculpt(group,(oval,stem)=>{
  for(let i=j;i<76;i+=6){
   const a=i*2.39996,r=.61+.38*((i*37)%73)/72,z=Math.sin(a)
   const x=.032*r*Math.cos(a),w=(j%2===0?1:-1)*(.009+.013*Math.abs(z)*r)
   const h=(.009+.011*Math.sin(i*2.92)**2)*(.87+.13*z*z)
   let q=at(x,0,w)
   for(let j=1;j<=6;j++){
    const f=j/6,v=at(x+.0016*Math.sin(4*f+a)*f,h*f,w+.0029*f*f*Math.sin(2*a))
    stem([0x99794a,0xb49554,0xb6b465,0xbcc77c,0xcddc9e,0xe4e1b6][j-1],q,v,.00118-.00009*j,.00109-.00009*j)
    q=v
   }
   oval(i%3===0?0xffd8b5:0xf1e7b5,q,.00074,.0009,.00074)
  }
 })
 crown.name='host-tentacles';crown.position.copy(foot);crown.frustumCulled=false
 const axis=new T.Matrix4()
 const side=j%2===0?1:-1
 clusters.push({crown,axis,side})
 crown.matrixAutoUpdate=false
 }
 return t=>{
  const near=diving?ease(.2,.64,t):1-ease(.12,.65,t)
  clusters.forEach(({crown,axis,side},i)=>{
   const wave=tau*t+i
   axis.makeShear(0,0,.14*Math.sin(wave),side*.14*near+.06*Math.sin(wave*2),0,0)
   crown.matrix.copy(axis).setPosition(foot)
   crown.matrixWorldNeedsUpdate=true
  })
 }
}

// For this wetland snake the water level changes with the selected behaviour.
// Use a lip landmark for the wake so it moves with the head in the swimming clip.
function floodplain(group,p,floor,sample,name,node,landmark){
 const level=name==='surface_ambush'?.170:name==='burst_swim'?.178:.121
 const drive=shallowWater(group,p,floor,sample,name,level)
 const sheet=group.children[0]
 sheet.name='wetland-surface'
 sheet.scale.set(1.57,1.22,1)
 return (t,mouth)=>{
  drive(t,mouth)
  const u=sheet.material.uniforms
  u.origin.value.x/=sheet.scale.x
  if(name==='surface_ambush')u.age.value=t-.299
  if(name==='swallow_fish')u.age.value=t-.295
 }
}

function fishTransfer(group,p,floor,sample,name,node,landmark){
 const ripple=floodplain(group,p,floor,sample,name,node,landmark)
 const fish=baitfish(group)
 fish.name='wetland-minnow'
 const pos=fish.geometry.attributes.position,raw=pos.array.slice()
 // Longitudinal coordinate in metres from the fish's nose, with a live tail beat.
 const span=.138,axis=at(1,0,0)
 const arrive=sample('FoodGrip',.34).sub(p).normalize()
 const heading=arrive.clone().setY(.018).normalize()
 const rot=new T.Quaternion(),offset=new V()
 const drift=at(0,0,0)
 return(t,edge)=>{
  ripple(t,edge)
  const grip=landmark('FoodGrip',new V()),throat=landmark('ThroatPass',new V())
  const meet=ease(.245,.34,t),flex=1-ease(.32,.54,t)
  const dir=heading.clone().lerp(grip.clone().sub(edge).normalize(),meet).normalize()
  const turn=throat.clone().sub(grip).normalize()
  const step=.027*ease(.34,.36,t)+.030*ease(.38,.442,t)+.034*ease(.46,.535,t)
     +.031*ease(.55,.63,t)+.017*ease(.655,.74,t)+.043*ease(.74,.79,t)
  rot.setFromUnitVectors(axis,dir)
  drift.copy(p).addScaledVector(heading,-.1*(1-ease(0,.36,t)))
  drift.y+=.004*Math.sin(t*19)
  fish.position.copy(drift).lerp(edge,meet)
  for(let i=0;i<pos.count;i++){
   const j=i*3,s=(raw[j]+.08)/.17,x=step-s*span
   const fold=1-.46*ease(.004,.057,x)
   const tail=.018*s*s*flex*Math.sin(t*tau*8-s*4.2)
   const inside=Math.max(0,x-.026)
   offset.set(x-inside,.78*raw[j+1]*fold,-raw[j+2]*.9*fold+tail).applyQuaternion(rot)
   if(inside>0)offset.addScaledVector(turn,inside)
   pos.setXYZ(i,offset.x,offset.y,offset.z)
  }
  pos.needsUpdate=true
  fish.geometry.computeVertexNormals()
  fish.visible=t<.762
 }
}

// Calibrate entry and recovery to the six poses of this individual.
// All longitudinal positions are in metres along its moving oral cavity.
function pelagicMeal(group,p,floor,sample,name,node,landmark){
 const fish=baitfish(group)
 fish.name='mahi-sardine'
 const pos=fish.geometry.attributes.position,rest=pos.array.slice(),span=.131
 const forward=sample('mouth_inner',.32).sub(p).normalize()
 const drift=at(0,0,0),offset=at(0,0,0),up=at(0,1,0)
 const t1=new V(),t2=new V(),t3=new V(),side=new V(),vertical=new V()
 return(t,lip)=>{
  const inner=landmark('mouth_inner',new V())
  const throat=landmark('throat',new V()),gullet=landmark('esophagus',new V())
  const meet=ease(.195,.32,t),quiet=1-ease(.30,.558,t)
  const a=t1.subVectors(inner,lip).length(),b=t2.subVectors(throat,inner).length()
  t1.normalize();t2.normalize();t3.subVectors(gullet,throat).normalize()
  t1.lerp(forward,1-meet).normalize()
  side.crossVectors(t1,up).normalize()
  vertical.crossVectors(side,t1).normalize()
  // The closing jaws hide the tail before the throat pulse reaches the gullet.
  const travel=span*(.69*ease(.32,.498,t)+.31*ease(.455,.59,t))+.091*ease(.57,.801,t)
  drift.copy(p).addScaledVector(forward,-.125*(1-ease(0,.325,t)))
  drift.y+=.006*Math.sin(t*tau*3)
  drift.z+=.014*Math.sin(t*tau*2)
  fish.position.copy(drift).lerp(lip,meet)
  for(let i=0;i<pos.count;i++){
   const j=3*i,s=(rest[j]+.08)/.17,x=travel-span*s
   const fold=1-.38*ease(.003,.046,x)
   const wave=.015*s*s*quiet*Math.sin(tau*t*9-s*4)
   offset.copy(t1).multiplyScalar(Math.min(x,a))
   if(x>a)offset.addScaledVector(t2,Math.min(x-a,b))
   if(x>a+b)offset.addScaledVector(t3,x-a-b)
   offset.addScaledVector(vertical,rest[j+1]*.553*fold)
   offset.addScaledVector(side,-rest[j+2]*.665*fold+wave)
   pos.setXYZ(i,offset.x,offset.y,offset.z)
  }
  pos.needsUpdate=true
  fish.geometry.computeVertexNormals()
  fish.visible=t<.808
 }
}

// Five silver baitfish, in metres relative to the moving lip plane. Distances
// are measured forward from the lips, even while the adult banks into a turn.
function pelagicShoal(group,p,floor,sample,name,node,landmark){
 const arc=name==='bait_arc',surf=name==='surf_chase'
 const meet=arc ? .64 : surf ? .59 : .51
 const school=[
  // forward stagger, height, lateral offset, length scale, reaction delay
  [0,0,0,.53,0],
  [.043,.047,-.048,.45,.013],
  [.066,-.046,.038,.49,.026],
  [.112,.013,.072,.44,.038],
  [.137,-.021,-.076,.47,.046]
 ].map(([ahead,height,side,size,delay],i)=>{
  const fish=baitfish(group)
  fish.name='mahi-bait-'+i
  fish.scale.setScalar(size)
  fish.castShadow=fish.receiveShadow=false
  return {fish,ahead,height,side,delay,phase:i*2.4,sign:side<0?-1:1}
 })
 const zero=new V(),axis=new V(),frame=new T.Quaternion(),angles=new T.Euler(0,0,0,'YZX')
 const pos=new V(),vel=new V(),before=new V()
 // Work entirely in clip time so a seek or a loop cannot reset the school.
 // The nearest fish breaks first. The rest of the turn spreads down the line.
 function track(out,t,b){
  const u=t-b.delay,a=t*tau+b.phase
  const close=ease(.09,meet,u)
  const flee=ease(meet,meet+.16,u)
  const relax=ease(meet+.17,.95,u)
  const split=ease(meet-.047,meet+.128,u)-relax
  const reach=arc ? .119 : surf ? .108 : .086
  const d=.161+(reach-.161)*close+(.192-reach)*flee-.031*relax+b.ahead
  let y=b.height*(1+.52*split),z=b.side*(1+.76*split)
  if(arc){
   // Slip out across the tangent as the predator cuts inside the arc.
   z=.65*z-.049*(1-close+relax)+(.021+.024*b.sign)*split
   y+=.025+.027*split
  }else if(surf){
   // Start down the wave ahead of the snout, then level off below it.
   y+=-.019-.066*(ease(.16,.45,u)-ease(.5,.74,u))-.036*split
   z+=b.sign*.083*split
  }else{
   // Rise out of reach before the jaws shut. No prey is taken here.
   y+=.105*(1-close+relax)+.014+.079*split
   z=.72*z+b.sign*.052*split
  }
  return out.set(-d,y+.005*Math.sin(a*2),z+.007*Math.sin(a*3))
 }
 return (t,lip)=>{
  axis.subVectors(lip,landmark('mouth_inner',zero)).normalize()
  const yaw=Math.atan2(axis.z,-axis.x),pitch=Math.asin(T.MathUtils.clamp(axis.y,-.55,.55))
  frame.setFromEuler(angles.set(0,yaw,-pitch))
  for(const b of school){
   const {fish,phase,delay}=b,u=t-delay
   const burst=ease(meet-.07,meet+.014,u)-ease(meet+.08,meet+.22,u)
   track(pos,t,b)
   fish.position.copy(pos).applyQuaternion(frame).add(lip)
   // Add the shared forward travel to the derivative in this moving frame.
   track(vel,t+.002,b).sub(track(before,t-.002,b)).multiplyScalar(250)
   vel.x-=1.36
   const beat=tau*(10*t+2*ease(meet-.07,meet+.21,u))+phase
   const bank=.27*vel.z+.07*Math.cos(beat)
   const turn=Math.atan2(vel.z,-vel.x)+.059*Math.sin(beat)
   const tilt=Math.atan2(vel.y,Math.hypot(vel.x,vel.z))
   fish.quaternion.setFromEuler(angles.set(bank,turn,-tilt)).premultiply(frame)
   fish.userData.swim(beat,.76+.45*burst)
  }
 }
}

// The signed gazelle clip already contains its grazing patch, pool or reed.
// Follow that prop for touch/replay without drawing a second copy.
function gazelleTarget(group,p,floor,sample,name){
 const water=name==='drink',grass=name==='graze'
 const target=new T.Mesh(new T.SphereGeometry(1,12,8),
  new T.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false,colorWrite:false}))
 target.name='gazelle-'+name+'-target'
 if(water)target.scale.set(.21,.045,.16)
 else if(grass)target.scale.set(.14,.08,.11)
 else target.scale.set(.075,.27,.075)
 group.add(target)
 return (t,point)=>{
  target.position.copy(point)
  target.position.y+=water ? .005 : grass ? .045 : -.23
 }
}

// Extend the existing suspension branch from its joint, leaving the actual
// grip surface, water hollow, fig and other hand contacts in the signed rig.
function siamangTree(group,hollow){
 const tree=sculpt(group,(oval,stem,piece)=>{
  const base=at(.3,-1.8,.17),knee=at(.32,-.70,.13),fork=at(.245,-.08,.07),top=at(.4,.94,.18)
  const bark=0x614736,light=0x896248
  function wood(a,b,r,s){
   stem(bark,a,b,r,s)
   oval(bark,b,s*1.03,s,s*1.03)
   for(let j=0;j<9;j++){
    const angle=tau*j/9,dx=Math.cos(angle),dz=Math.sin(angle)
    const from=a.clone().add(at(dx*r*.89,0,dz*r*.89))
    const to=b.clone().add(at(dx*s*.89,0,dz*s*.89))
    stem([0x6b4e36,0x785541,0x5b4031,0x59402f][j%4],from,to,r*.135,s*.12)
   }
  }
  wood(base,knee,.155,.122);wood(knee,fork,.125,.096);wood(fork,top,.096,.064)
  if(hollow){
   const crotch=at(-.12,-1.11,-.14)
   wood(at(.31,-1.31,.15),crotch,.146,.125)
   wood(crotch,at(-.49,-1.06,-.23),.122,.089)
  }
  const bend=at(.084,-.015,.014)
  wood(fork,bend,.072,.04);wood(bend,at(-.009,0,0),.04,.029)
  for(let j=0;j<8;j++){
   const side=j%2?1:-1
   const start=j<4?fork.clone().lerp(top,.2+.056*j):knee.clone().lerp(fork,.24+.09*(j-4))
   const end=start.clone().add(at(j<4?-.32-.11*(j%3):.18,.07+.065*(j%3),side*.24))
   stem(light,start,end,.012,.003)
   for(let i=0;i<9;i++){
    const blade=end.clone().lerp(start,.057*i),sign=i%2?1:-1
    const point=blade.clone().add(at(-.034,-.024+.039*Math.sin(i+j),sign*.07))
    stem(0x777434,blade,point,.003,.001)
    const f=.8+.19*Math.cos(i+3*j)
    piece(rounded(1).scale(.036*f,.007,.079*f),[0x386134,0x779039,0x95aa4a,0x52772c][(i+j)%4],point,[.23*sign,.33*Math.cos(i+j),.4*Math.sin(i)])
   }
  }
 })
 tree.name='siamang-support'
 // Keep the inert scenery out of the replay hit areas.
 tree.raycast=()=>{}
 return tree
}

// Keep the hollow clickable as the hand rises.
function siamangTargets(group,p,floor,sample,name,node,landmark){
 const tree=name==='foot_transfer'?null:siamangTree(group,name==='dip_drink')
 const origin=new V()
 function align(){
  if(!tree)return
  tree.position.copy(landmark('Bough',origin))
  tree.rotation.y=name==='recoil_drop'?Math.PI/2:0
 }
 if(name==='brachiate'||name==='recoil_drop')return align
 function hit(w,h,d){
  const mesh=new T.Mesh(new T.SphereGeometry(1,14,10),
   new T.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false,colorWrite:false}))
  mesh.scale.set(w,h,d)
  group.add(mesh)
  return mesh
 }
 const drinking=name==='dip_drink'
 const fruitOrPool=drinking?hit(.134,.08,.134):hit(.083,.083,.083)
 const drops=drinking?hit(.08,.08,.08):null
 return (t,point)=>{
  align()
  fruitOrPool.position.copy(point)
  if(drops)drops.position.copy(landmark('Dew',origin))
 }
}

// This rig carries the whole prey path, including the part behind the lips.
// Show water drawn past the prey and expelled at the two moving gill covers.
function grouperFlow(group,p,floor,sample,name,node,landmark){
 const feeding=name==='suction_feed'
 const traces=new T.InstancedMesh(rounded(0),new T.MeshBasicMaterial({
  color:0xdff9ed,transparent:true,depthWrite:false,opacity:.54
 }),54)
 traces.name='grouper-flow'
 traces.frustumCulled=false
 group.add(traces)
 const mat=new T.Matrix4(),v=new V()
 return t=>{
  const lips=landmark('Premaxilla',new V()).lerp(landmark('Mandible',new V()),.46)
  lips.x-=.236
  for(let lane=0;lane<3;lane++){
   const side=lane===1?1:-1
   const start=lane?(feeding?.53:.51):(feeding?.224:.108)
   const end=lane?(feeding?.905:.959):(feeding?.475:.455)
   const base=lane?landmark(lane===1?'OperculumLeft':'OperculumRight',at(.349,-.085*side,-.052)):lips
   for(let i=0;i<18;i++){
    const u=T.MathUtils.clamp(((t-start)/(end-start)-.27*(i/17))/.73,0,1)
    const f=lane?1-(1-u)**1.4:1-u**1.65
    const angle=2.4*i+.62*u,spread=(lane?.022:.014)+f*(feeding?.115:.083)
    const r=(.0028+.0015*(i%4)/3)*Math.sin(Math.PI*u)**1.4
    v.set((lane?.26:-.38)*f,Math.sin(angle)*spread+.047*f*f,
     Math.cos(angle)*spread+(lane?side*.192*f:0)).add(base)
    mat.makeScale(r*(1.3+.75*f),r,r).setPosition(v)
    traces.setMatrixAt(18*lane+i,mat)
   }
  }
  traces.instanceMatrix.needsUpdate=true
 }
}
// Rooted leaf, free bite and surface rings already travel with this fish's rig.
// Follow the actual bite point with drifting flecks. Keep that point fixed in
// the plant's frame as the animal backs away.
function gouramiFlow(group,p,floor,sample,name,node,landmark){
 const plant=name==='plant_nip',count=plant?7:39
 const motes=new T.InstancedMesh(rounded(0),new T.MeshBasicMaterial({
  color:plant?0xb8d66d:0xd9f4ea,transparent:true,depthWrite:false,opacity:plant?.78:.53
 }),count)
 motes.name=plant?'gourami-flecks':'gourami-flow'
 motes.frustumCulled=false
 group.add(motes)
 const mat=new T.Matrix4(),v=new V()
 return t=>{
  for(let lane=0;lane<(plant?1:3);lane++){
   const side=lane===1?-1:1
   const center=plant?p:lane?landmark(lane===1?'GillL':'GillR',at(.023*side,-.098,-.011)):
    landmark('Maxilla',at(0,.078,-.021))
   const start=plant?.633:lane?.51:.074,end=plant?.993:lane?.958:.445
   for(let i=0;i<(plant?7:13);i++){
    const u=T.MathUtils.clamp(((t-start)/(end-start)-.24*i/(plant?6:12))/.76,0,1)
    const f=lane||plant?1-(1-u)**1.25:1-u**1.5
    const a=i*2.4+.5*u,r=(.001+.00055*Math.sin(i*7)**2)*Math.sin(u*Math.PI)**1.4
    const radius=(lane?.008:.004)+f*.032
    if(plant){
     v.set(Math.cos(a)*(.011+.023*f),(.018+.041*Math.sin(i*2))*f+.012*f*f,-(.019+.043*f))
    }else{
     v.set((lane?.081*side*f:0)+Math.cos(a)*radius,Math.sin(a)*radius+.014*f*f,(lane?.089:-.103)*f)
    }
    mat.makeScale(r*(plant?1.45:1),r,r*(plant?.48:1.65)).setPosition(v.add(center))
    motes.setMatrixAt(13*lane+i,mat)
   }
  }
  motes.instanceMatrix.needsUpdate=true
 }
}
// The rig moves its own terminal twig and separates a small spray from it.
// Keep the trunk planted and bend only the connection to the cut end.
function masaiBrowse(group,p,floor,sample,name,node,landmark){
 if(name==='splay_drink'){
  const rim=sculpt(group,(oval,stem)=>{
   for(let i=0;i<39;i++){
    const a=i*2.4,r=.54+.058*Math.sin(i*13)
    if(Math.sin(a)>.71)continue
    const bank=at(r*1.29*Math.cos(a),-.021,r*Math.sin(a))
    oval([0x968065,0x7d694c,0xb79a74][i%3],bank,.083,.038+.012*Math.cos(3*i),.093,a*.08)
    if(i%4===1)for(let k=-2;k<=2;k++)
     stem(k%2?0xa39b52:0x737634,bank,bank.clone().add(at(.034*k,.14-.026*Math.abs(k),.04*Math.cos(i+k))),.009,.001)
   }
  })
  rim.name='masai-bank'
  return (t,point)=>rim.position.copy(point)
 }
 const knot=at(-3.56,4.49,.01),bark=0x705038
 const tree=sculpt(group,(oval,stem)=>{
  let a=at(-3.85,-.08,.28)
  for(const [i,b] of [at(-3.94,1.81,.14),at(-3.72,3.23,.03),at(-3.84,4.29,.05),knot].entries()){
   const w=.175-i*.033
   stem(bark,a,b,w,w-.033);oval(bark,b,w-.03,w-.02,w-.03)
   a=b
  }
  for(let j=0;j<9;j++){
   const fork=at(-3.84,4.29,.05),tip=at(-3.95+.61*Math.cos(j*2.4),4.8+.16*Math.sin(j),.06+.54*Math.sin(j*2.4))
   stem(j%2?0x604633:bark,fork,tip,.038,.009)
   for(let i=0;i<22;i++){
    const angle=i*2.4+j,r=.093*Math.sqrt(i)
    oval([0x788345,0x959942,0x586735,0x63722f][(i+j)%4],
     tip.clone().add(at(r*Math.cos(angle),.16-.007*i,r*Math.sin(angle))),.127,.045,.103,.11*Math.cos(angle),0)
   }
  }
 })
 tree.name='masai-acacia'
 const bough=new T.Mesh(new T.CylinderGeometry(.027,.051,1,10),new T.MeshStandardMaterial({color:bark,roughness:.93}))
 bough.name='masai-bough'
 group.add(bough)
 const up=at(0,1,0)
 return t=>{
  const end=landmark('Twig',at(.321,.012,.12))
  bough.position.copy(knot).lerp(end,.5)
  bough.scale.y=end.distanceTo(knot)
  bough.quaternion.setFromUnitVectors(up,end.sub(knot).normalize())
 }
}
// The hippo rig carries the edible blades and the remaining stems in the skin.
// Dress the surrounding bank only, so the animated bite stays visible.
function grazingBank(group,p,floor){
 const r=.32
 const turf=sculpt(group,(oval,stem)=>{
  for(let i=0;i<37;i++){
   const a=2.4*i,s=r*(1.04+.85*((i*7)%11)/11)
   const base=at(s*Math.cos(a),-.022*r,s*Math.sin(a))
   if(i%4===2)oval(i%3?0x96876d:0xb3a486,base,.098*r,.057*r,.164*r,.17,0)
   for(let k=-2;k<=2;k++){
    const blade=k*.14+.09*Math.cos(i),h=(.35+.13*Math.sin(i*5+k)-Math.abs(k)*.05)*r
    const elbow=base.clone().add(at(.31*r*blade,.62*h,.022*k*r))
    const c=[0x6c7836,0x899141,0xb19d51,0x566330][(i+2+k)%4]
    stem(c,base,elbow,.017*r,.012*r)
    stem(c,elbow,elbow.clone().add(at(.47*r*blade,.38*h,.037*k*r)),.012*r,.0006*r)
   }
  }
 })
 turf.name='grazing-verge'
 turf.position.set(p.x,floor,p.z)
 return t=>{turf.rotation.y=.006*Math.sin(t*tau)}
}

// Leave the ripples authored on the mesh intact. A shallow, uneven inlet
// fills their centre, with the bank open on the side facing the animal.
function riverMargin(group,p,floor,sample,name){
 const deep=name==='surface_breath'||name==='riverbed_push'
 const bed=name==='riverbed_push',r=deep?3.65:.86
 const center=deep?at(0,bed?2.10:p.y,-.64):p.clone()
 const disc=new T.CircleGeometry(r,112)
 const xyz=disc.attributes.position
 for(let i=1;i<xyz.count;i++){
  const a=(i-1)/112*tau,h=1+.04*Math.sin(5*a)+.035*Math.cos(9*a)
  xyz.setXY(i,xyz.getX(i)*h*(deep ? .75 : 1.23),xyz.getY(i)*h)
 }
 const water=new T.Mesh(disc,new T.MeshStandardMaterial({
  color:deep?0x468e89:0x609994,roughness:.32,transparent:true,depthWrite:false,
  opacity:deep ? .27 : .67,side:T.DoubleSide
 }))
 water.rotation.x=-Math.PI/2
 water.name='river-surface'
 water.position.copy(center)
 group.add(water)
 if(!deep){
  const bank=sculpt(group,(oval,stem)=>{
   for(let i=0;i<34;i++){
    const a=i*2.4
    if(Math.sin(a)>.62)continue
    const v=at(r*1.23*Math.cos(a),floor-center.y,r*Math.sin(a))
    oval([0x897964,0x70664e,0x977c5e][i%3],v,.22,.235+.034*Math.cos(5*a),.19,.09)
    if(i%3===1)for(let j=-2;j<=2;j++)
     stem(j%2?0x68682f:0x97883f,v,v.clone().add(at(.065*j,.55-.04*Math.abs(j),.09*Math.sin(i+j))),.017,.002)
   }
  })
  bank.name='river-bank'
  bank.position.copy(center)
 }
 const motes=new T.InstancedMesh(rounded(0),new T.MeshBasicMaterial({
  color:bed?0xc8ad77:0xdaf6e8,transparent:true,depthWrite:false,opacity:bed ? .42 : .53
 }),36)
 motes.name=bed?'silt-drift':'surface-glints'
 motes.frustumCulled=false
 group.add(motes)
 const mat=new T.Matrix4()
 return t=>{
  const a=bed?ease(.04,.29,t)*(1-ease(.62,1,t)):1
  for(let i=0;i<36;i++){
   const u=(t+i*.381966)%1,s=(.008+.012*Math.sin(i)**2)*a*Math.sin(Math.PI*u)**2
   if(bed){
    mat.makeScale(s,s*.76,s).setPosition((i%2?1:-1)*(.29+.35*u+.17*Math.sin(i)),floor+.019+.42*u*u,.7+.39*Math.sin(i*6)+.48*u)
   }else{
    const angle=i*2.4,d=r*(.29+.39*u)
    mat.makeScale(3*s,.16*s,.57*s).setPosition(center.x+d*Math.cos(angle),center.y+.004,center.z+d*Math.sin(angle))
   }
   motes.setMatrixAt(i,mat)
  }
  motes.instanceMatrix.needsUpdate=true
 }
}
// The fig, moist segment, bill and throat are animated together in the
// signed clip. Keep the surrounding litter fixed at the pickup point.
function figLitter(group,p,floor,sample,name){
 const split=name==='fruit_moisture'
 const fallen=sculpt(group,(oval,stem)=>{
  for(let i=0;i<13;i++){
   const a=i*2.4,r=(split ? .143:.078)+.053*Math.sin(3*i)**2
   const x=r*Math.cos(a),z=r*Math.sin(a),origin=at(x,.003,z)
   const c=[0x837540,0x7c4d29,0xad773e,0x746040,0x574631][i%5]
   const angle=a+.38
   const v=at(.037*Math.cos(angle),.006,.037*Math.sin(angle))
   const end=origin.clone().add(v)
   stem(0x735039,origin,end,.0017,.0007)
   for(let j=1;j<=6;j++){
    const center=origin.clone().addScaledVector(v,j/7)
    const w=Math.sin(j*Math.PI/7)*.014
    const delta=at(-w*Math.sin(angle),.002,w*Math.cos(angle))
    for(const side of [-1,1]){
     const edge=center.clone().addScaledVector(delta,side).addScaledVector(v,.08)
     stem(c,center,edge,.0037,.0018)
    }
   }
   if(i%3===0)oval(0x62331d,origin,.009,.006,.007,0,0)
  }
 })
 fallen.name='fig-litter'
 fallen.position.set(p.x,0,p.z)
 // Tiny fruit flies scatter as the bill approaches. Their path is seekable.
 const swarm=new T.InstancedMesh(rounded(0),new T.MeshBasicMaterial({color:0x473b26}),5)
 swarm.frustumCulled=false
 group.add(swarm)
 const matrix=new T.Matrix4()
 return t=>{
  const lift=ease(.05,split ? .3:.18,t)*(1-ease(.67,1,t))
  for(let i=0;i<swarm.count;i++){
   const a=i*2.4+t*tau,r=(split ? .092:.055)+.055*lift
   matrix.makeScale(.0018,.0011,.0011).setPosition(p.x+r*Math.cos(a),.034+i*.006+.014*Math.sin(i+t*tau*3)+.11*lift,r*Math.sin(a))
   swarm.setMatrixAt(i,matrix)
  }
  swarm.instanceMatrix.needsUpdate=true
 }
}

// Continue the far end of the rigged perch. The near end stays open so a
// side view keeps the toes, takeoff and cavity entrance clear.
function hornbillBough(group,p){
 const bough=sculpt(group,(oval,stem)=>{
  const base=at(.033,-.043,-.314),fork=at(.115,-.087,-.55)
  stem(0x66462e,base,fork,.034,.045)
  stem(0x57402e,fork,at(.33,-.34,-.71),.046,.066)
  for(let j=0;j<4;j++){
   const tip=at(.16+j*.084,.18-j*.061,-.61+.028*Math.cos(3*j))
   stem(0x725439,fork,tip,.012,.003)
   for(let i=0;i<11;i++){
    const a=i*2.4+j
    const leaf=tip.clone().add(at(.075*Math.cos(a),.028*Math.sin(a*3)-.008*i,.069*Math.sin(a)))
    stem(0x6f6637,tip,leaf,.0025,.0011)
    oval([0x527238,0x839241,0x487040,0x9da84b][(i+j)%4],leaf,.053,.008,.021,.45*Math.sin(i*7),1)
   }
  }
 })
 bough.name='hornbill-fork'
 return t=>{bough.rotation.z=.007*Math.sin(t*tau)}
}
// The GLB carries the grass between the incisors, its cut stubble, the lip
// ripples and the drops. Extend the ground around those surfaces only.
function steppeMargin(group,p,floor,sample,name){
 const pool=name==='drink'
 const rim=a=>1+.072*Math.cos(5*a)+.035*Math.sin(9*a)
 const edge=(a,s)=>at(Math.cos(a)*s*(pool ? .415:.172),0,Math.sin(a)*s*(pool ? .55:.262))
 const bank=sculpt(group,(oval,stem)=>{
  for(let i=0;i<57;i++){
   const a=i*2.39996,r=pool?rim(a):1
   const point=edge(a,r)
   if(pool){
    // A thin shelf slopes into the embedded water. Keep the muzzle clear.
    oval(i%3?0x877459:0x9a835f,point,.076,.027+.007*Math.cos(i),.089,.02,1)
    if(i%3===1)oval(i%2?0x776757:0xaea290,point.clone().add(at(.019,.021,.031)),.04,.018,.045,.13,1)
   }
   const base=edge(a,r+.17+.48*Math.sin(i*5)**2)
   if(pool&&base.x>.32)continue
   if((i*7)%5===1)oval(0x937e5a,base,.038,.012,.021,.18,0)
   for(let j=-2;j<=2;j++){
    const h=(pool ? .15:.112)*(.61+.29*Math.sin(i*7+j)+.084*(2-Math.abs(j)))
    const slant=at(j*.023-.011,0,.036*Math.cos(i+j*3))
    const mid=base.clone().addScaledVector(slant,.31)
    mid.y=.67*h
    const tip=base.clone().add(slant)
    tip.y=h
    const color=[0x99a253,0x929145,0x85833e,0xb19c56,0x777537][(i+j+2)%5]
    stem(color,base,mid,.0038,.0029)
    stem(color,mid,tip,.0029,.00035)
    if(j===0&&i%3===0)stem(0xd4ba75,tip,tip.clone().add(at(-.007,.034,.002)),.003,.0007)
   }
  }
 })
 bank.name=pool?'spring-bank':'steppe-tufts'
 bank.position.set(p.x,floor,p.z)
 if(!pool)return ()=>{}
 const geo=new T.CircleGeometry(1,120),xyz=geo.attributes.position
 for(let i=1;i<xyz.count;i++){
  const angle=tau*(i-1)/120,v=edge(angle,1.015*rim(angle))
  xyz.setXY(i,v.x,-v.z)
 }
 geo.computeBoundingSphere()
 const water=new T.Mesh(geo,new T.MeshStandardMaterial({
  color:0x689296,roughness:.31,transparent:true,opacity:.78,depthWrite:false,side:T.DoubleSide
 }))
 water.rotation.x=-Math.PI/2
 water.position.copy(p)
 water.position.y-=.00075
 water.name='spring-edge'
 group.add(water)
 // A narrow arc of reflected light travels along the outer edge of the spring.
 const flecks=sculpt(group,(oval)=>{
  for(let i=0;i<19;i++){
   const a=1.3+i*.182,v=edge(a,.76+.097*Math.sin(i*3))
   oval(0xc7d9c4,v,.006+.013*Math.cos(i)**2,.00042,.0018,0,0)
  }
 })
 flecks.name='spring-glints'
 flecks.position.copy(p)
 flecks.castShadow=false
 return t=>{flecks.rotation.y=.043*Math.sin(t*tau)}
}
// The signed skink carries the larva, pool and ripples. Keep the axis of
// its tongue and the approach of both jaws clear of the ground dressing.
function skinkMargin(group,p,floor,sample,name){
 const wet=name==='water_sip'
 const anchor=at(p.x,floor,p.z)
 const patch=sculpt(group,(oval,stem,piece)=>{
  const rim=a=>1+.048*Math.sin(5*a)+.035*Math.cos(9*a)
  for(let i=0;i<61;i++){
   const a=tau*i/61,c=Math.cos(a),s=Math.sin(a)
   const r=rim(a),d=wet ? .044 : .028
   const v=at(c*d*r,0,.90*s*d*r)
   if(wet){
    const color=[0x76634e,0x786451,0x675647,0x82725b][i%4]
    oval(color,v,.0055,.0019+.0006*Math.sin(i*7),.005,0,1)
    if(i%4===2)oval(0xb49c79,v.clone().multiplyScalar(1.11),.0034,.0027,.0028,.1,1)
   }
   if(c>.27||i%3===0||i%5===1)continue
   const base=v.clone().multiplyScalar(1.45+1.08*Math.sin(i*5)**2)
   const len=.012+.009*Math.sin(i*.7)**2
   const turn=a+1.2+.86*Math.cos(i*4)
   const col=[0x9a603c,0xaf8646,0x77773e,0x97804d,0x77503a][i%5]
   // Narrow curled leaves with a raised midrib and short petiole.
   const along=at(Math.cos(turn),0,Math.sin(turn))
   const across=at(-along.z,0,along.x)
   const pt=(u,b)=>base.clone().addScaledVector(along,len*u).addScaledVector(across,len*(.12*u*u+b))
   let last=pt(-1.32,0)
   last.y=.0003
   for(let j=0;j<=8;j++){
    const u=j/4-1,w=.34*(1-u*u),mid=pt(u,0)
    mid.y=.0012+.0031*u*u+.0004*Math.sin(i*2)
    stem(0xbd9d61,last,mid,.00024,.00014)
    if(j>0&&j<8)piece(rounded(0).scale(.0044,.00078,len*w),col,mid,[.13,-turn,.12*u])
    last=mid
   }
  }
 })
 patch.name=wet?'skink-bank':'skink-leaves'
 patch.position.copy(anchor)
 return ()=>{}
}
const interactions={
 Lizard_EasternBlueTongued:{
  crush_swallow:['Larva',0,skinkMargin],
  water_sip:['Pool',.375,skinkMargin]
 },
 Horse_Przewalskis:{
  graze:['Sward',.443,steppeMargin],
  drink:['Water',.5,steppeMargin]
 },
 Hornbill_Great:{
  fruit_toss:['Fig',0,figLitter],
  fruit_moisture:['SplitFruit',0,figLitter],
  takeoff:['Limb',.3,hornbillBough],
  land:['Limb',.7,hornbillBough],
  perch_rest:['Limb',.5,hornbillBough],
  branch_hop:['Limb',.55,hornbillBough],
  nest_delivery:['Limb',.62,hornbillBough]
 },
 Hippopotamus_Common:{
  lip_graze:['stubble',.43,grazingBank],
  bank_drink:['sip',.50,riverMargin],
  surface_breath:['waterline',.50,riverMargin],
  riverbed_push:['travel',.30,riverMargin]
 },
 Giraffe_Masai:{branch_browse:['Twig',.41,masaiBrowse],splay_drink:['WaterSurface',.55,masaiBrowse]},
 Gourami_Giant:{plant_nip:['Free_morsel',.53,gouramiFlow],gill_ventilation:['Maxilla',.28,gouramiFlow]},
 Grouper_Giant:{suction_feed:['Premaxilla',.39,grouperFlow],gill_pump:['Premaxilla',.34,grouperFlow]},
 Gibbon_Siamang:{pluck_fig:['Fig',.59,siamangTargets],dip_drink:['Pool',.31,siamangTargets],foot_transfer:['Fig',.63,siamangTargets],
  brachiate:['Bough',.5,siamangTargets],recoil_drop:['Bough',.5,siamangTargets]},
 Gazelle_Thomsons:{graze:['GrassBase',.424,gazelleTarget],drink:['Pool',.5,gazelleTarget],scent_mark:['ReedContact',.5,gazelleTarget]},
 Fusilier_BlueAndGold:{plankton_pick:['Maxilla',.4,fusilierCurrent],prey_intercept:['Maxilla',.6,fusilierCurrent],gill_pump:['Maxilla',.32,fusilierCurrent]},
 Dolphinfish:{swallow_fish:['mouth_contact',.32,pelagicMeal],gill_pump:['mouth_contact',.39,opercularFlow],intercept:['mouth_contact',.51,pelagicShoal],bait_arc:['mouth_contact',.64,pelagicShoal],surf_chase:['mouth_contact',.59,pelagicShoal]},
 Constrictor_YellowAnaconda:{swallow_fish:['MouthExit',.34,fishTransfer],surface_ambush:['MouthExit',.50,floodplain],burst_swim:['MouthExit',.50,floodplain]},
 Damselfish_Threespot:{plankton_snap:['mouth_contact',0.483,planktonDrift],gill_pump:['mouth_contact',.38,reefVentilation],anemone_dive:['mouth_contact',.97,hostAnemone],rise_above_host:['mouth_contact',.02,hostAnemone]},
 Constrictor_Boa:{jaw_walk:['lower_lip',0.226,jawTransfer]},
 Cichlid_Blunthead:{algal_crop:['mouth_contact',0.46,cropAlgae],gill_pump:['mouth_contact',.4,lakeFlow]},
 Chimpanzee_Western:{fruit_bite:['fruit_grip_L',0.265,gatherFruit]},
 Butterfly_MalabarRose:{
  nectar:['proboscis_tip',.55,butterflyGarden(6.3,false)],
  sip:['proboscis_tip',.55,butterflyGarden(6.3,false)],
  leaf_test:['fore_claw_L',.55,hostLeaf],
  oviposit:['abdomen_tip',.55,hostLeaf]
 },
 Cheetah:{bite_pull:['BitePoint',.442,pullStrip]},
 Carp_Koi:{
  surface_gulp:['mouth_contact',.615,floatingGrains],
  gill_pump:['mouth_contact',.4,opercularFlow],
  probe_bottom:['mouth_contact',.50,gravelBed],
  sift_spit:['mouth_contact',.55,gravelBed]
 },
 Camel_Bactrian:{browse_shrub:['mouth_contact',.407,camelBrowse]},
 Butterfly_MenelausBlueMorpho:{fruit_sip:['proboscis_tip',.55,fallenFruit],puddle:['proboscis_tip',.55,butterflyGarden(.11966,true)]},
 Butterfly_OldWorldSwallowtail:{nectar:['proboscis_tip',.55,butterflyGarden(1.968,false)],puddle:['proboscis_tip',.55,butterflyGarden(1.968,false)]},
 Butterfly_CloudlessSulphur:{nectar:['proboscis_tip',.59,sulphurGarden],drink:['proboscis_tip',.54,sulphurGarden]},
 Butterfly_EuropeanPeacock:{nectar:['proboscis_tip',.54,peacockGarden],drink:['proboscis_tip',.54,peacockGarden]},
 Shark_GreatHammerhead:{gulp_and_swallow:['mandible',.22,ventralCatch]},
 Penguin_African:{catch_fish:['mandible',.219,billCatch]},
 Lion_African:{tear_and_chew:['tongue',.291,tearMeal]},
 Tuna_PacificBluefin:{engulf:['Mandible',.332,bluefinShoal]},
 Bittern_Eurasian:{
  marsh_watch:['bill_tip',.46,reedBed],
  reed_freeze:['bill_tip',.54,reedBed],
  booming:['bill_tip',.52,reedBed],
  fish_strike:['bill_tip',45/117,reedBed],
  sip_lift:['bill_tip',45/112,reedBed]
 },
 Boar_Wild:{
  take_acorn:['lip_contact',.27,oakLitter],
  root_soil:['snout_contact',.25,oakLitter]
 },
 Buffalo_Cape:{
  crop_grass:['lip_contact',.362,meadow],
  fly_switch:['tail_tip',.26,flies]
 },
 Beaver_Eurasian:{
  willow_gnaw:['incisor_tip',.42,willow],
  burst_swim:['lip_contact',.46,backwater],
  dive_escape:['lip_contact',.46,backwater],
  alarm_slap:['lip_contact',.5,backwater],
  mud_gather:['left_hand',.27,bankMud]
 },
 Binturong:{
  fig_bite:['FigContact',.34,figs],
  tail_hold:['GripAxis',.58,grip],
  test_branch:['PalmFL',.42,pawLog]
 },
 Bison_European:{
  crop_grass:['muzzle_contact',38/108,meadow],
  paw_earth:['hoof_foreL',.34,earth]
 },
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
  const landmark=(key,offset)=>root.getObjectByName(key).localToWorld(offset.clone()).sub(root.position)
  const animate=build(group,sample(node,phase),level,sample,name,node,landmark)
  group.userData.follow=(t,width)=>{
   group.scale.setScalar(1/width)
   group.position.copy(root.position).multiplyScalar(1/width)
   animate(t,joint.getWorldPosition(live).sub(root.position))
  }
 }finally{pose(null)}
 return group
}
