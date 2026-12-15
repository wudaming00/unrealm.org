// Habitat illustration and world-space stage props for the public atlas.
// Deterministic, offline, no photo downloads or changes to the signed model.
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {prepareForaging,baitfish} from './atlas-foraging.mjs'
const V=T.Vector3, tau=Math.PI*2, clamp=T.MathUtils.clamp
const ease=(a,b,x)=>{const u=clamp((x-a)/(b-a),0,1);return u*u*(3-2*u)}
function seed(n){return ()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296)}
function surface(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c}
const biomes={
 lake:['#c6ebd5','#74c6cb','#3f90a3','#215666','#366469','#2e5863','#d5d89e'],
 pond:['#d7efc1','#77bc99','#447f72','#466348','#466748','#2c5340','#ccdc83'],
 steppe:['#548fac','#f2dcc5','#c9ab7f','#b89164','#705e50','#65503b','#e3cb98'],
 plains:['#689cb0','#fbe9c3','#d3b170','#b98545','#7c6030','#655025','#eed991'],
 woods:['#5c9189','#e4ebbd','#97a571','#6e744c','#375445','#364935','#c5c67c'],
 marsh:['#87b6bd','#f8e6bb','#9bb8a4','#669795','#486655','#3b5946','#ecd690'],
 coast:['#6c9db1','#f1edda','#dbc9a6','#b39c79','#657569','#625d4d','#e6ddb6'],
 litter:['#427562','#c8d79c','#a1a369','#6e643e','#496336','#3c4829','#e8d89b'],
 canopy:['#508576','#e1ecae','#b3c978','#5f8a3c','#436632','#305137','#cfdb70'],
 reef:['#a7ebdf','#46aeb8','#207489','#0e435a','#214d59','#163840','#66c7b2'],
 sea:['#7ed4df','#3086aa','#175a7d','#092a45','#15415c','#0b323e','#6bacb5']
}
export function habitat(id,group){
 if(id==='Lizard_EasternBlueTongued')return 'litter'
 if(id==='Gourami_Giant')return 'lake'
 if(id==='Grouper_Giant')return 'reef'
 if(id==='Gibbon_Siamang'||id==='Hornbill_Great')return 'canopy'
 if(id==='Constrictor_YellowAnaconda')return 'marsh'
 if(id==='Cichlid_Blunthead')return 'lake'
 if(id==='Constrictor_Boa')return 'litter'
 if(id==='Carp_Koi')return 'pond'
 if(id==='Camel_Bactrian'||id==='Horse_Przewalskis')return 'steppe'
 if(id==='Butterfly_OldWorldSwallowtail')return 'plains'
 if(id==='Butterfly_CloudlessSulphur')return 'plains'
 if(id==='Butterfly_EuropeanPeacock')return 'canopy'
 if(id==='Antelope_Nyala')return 'woods'
 if(id==='Aardvark')return 'plains'
 if(/Shark|Tuna|Sunfish|Jelly|Whale|Dolphin|Marlin|Manta/.test(id))return 'sea'
 if(group==='Fish'||/Anemone|Manatee|Ray$|Moray|Hawksbill|SeaTurtle|Octopus|Coral|Seadragon|Seahorse/.test(id))return 'reef'
 if(/Penguin|Puffin|SeaLion|Seal_|Walrus/.test(id))return 'coast'
 if(/Frog|Toad|Flamingo|Crocodile|Alligator|Hippo|Bittern|Heron|Otter|Beaver|Stork|Duck|Capybara/.test(id))return 'marsh'
 if(/Butterfly|Binturong|MalaysianLeaf|Mantis|TreeFrog/.test(id))return 'canopy'
 if(['Insect','Arthropod','Arachnid'].includes(group)||/Centipede|Spider/.test(id))return 'litter'
 if(/Elephant|Giraffe|Lion_|Antelope|Ostrich|Zebra|Cheetah|Hyena|Buffalo_Cape|Rhino|Wildebeest|Komodo|Scarab|Gazelle|Meerkat|Camel/.test(id))return 'plains'
 return 'woods'
}
const submerged=mode=>mode==='sea'||mode==='reef'||mode==='pond'||mode==='lake'
function panorama(mode,aspect,woodedBank=false,reedMarsh=false){
 const rng=seed(22473),W=1280,H=800,w=W,h=H,sea=submerged(mode),forest=woodedBank||['woods','litter','canopy'].includes(mode)
 const [zen,sky,far,near,tree,dark,glint]=biomes[mode]
 const img=surface(W,H),g=img.getContext('2d'),radius=clamp(1.6/aspect,.58,2)
 function fade(x,y,r,col,a=1){
  const grd=g.createRadialGradient(x,y,0,x,y,r);grd.addColorStop(0,col);grd.addColorStop(1,col+'00')
  g.globalAlpha=a;g.fillStyle=grd;g.fillRect(x-r,y-r,2*r,2*r)
 }
 function oval(x,y,a,b,c,alpha=1,angle=0){
  g.globalAlpha=alpha;g.fillStyle=c;g.beginPath();g.ellipse(x,y,a,b,angle,0,tau);g.fill()
 }
 function poly(pts,c,opacity=1){
  g.globalAlpha=opacity;g.fillStyle=c;g.beginPath();g.moveTo(...pts[0]);for(let i=1;i<pts.length;i++)g.lineTo(...pts[i]);g.closePath();g.fill()
 }
 function line(x,y,b,c,width,color,alpha=1){
  g.globalAlpha=alpha;g.lineWidth=width;g.strokeStyle=color;g.beginPath();g.moveTo(x,y);g.lineTo(b,c);g.stroke()
 }
 function gradient(y1,y2,stops){
  const grad=g.createLinearGradient(0,y1,0,y2);stops.forEach(([t,c])=>grad.addColorStop(t,c));g.fillStyle=grad;g.globalAlpha=1;g.fillRect(0,y1,w,y2-y1)
 }
 // The horizon is behind the model. Shapes become finer and more desaturated with distance.
 gradient(0,h,[[0,zen],[.39,sky],[.54,far],[1,near]])
 const middle=330
 function ridge(y,range,color,a){
  const pts=[[0,h]];let d=0;const freq=rng()*7,roll=rng()*7
  for(let i=0;i<=w+4;i+=4){
   d=d*.93+(rng()-.5)*.16
   pts.push([i,y+range*(d+.32*Math.sin(i*.012+freq)+.45*Math.sin(i*.005+roll)+.14*Math.sin(i*.027+roll))])
  }
  pts.push([w,h]);poly(pts,color,a)
 }
 function canopy(x,y,r,col,alpha,ratio=.42){
  for(let i=0;i<38;i++){
   const a=rng()*tau,d=rng(),xx=x+Math.cos(a)*r*d,yy=y+Math.sin(a)*r*ratio*d,rad=r*(.09+.27*rng())
   oval(xx,yy,rad,rad*ratio,col,alpha*(.3+rng()*.7))
   if(i%2===0)oval(xx,yy-rad*ratio*.55,rad*.74,rad*ratio*.65,glint,alpha*.075)
  }
 }
 function acacia(x,y,s,l){
  g.save();g.translate(x,y);g.scale(s*radius,s)
  poly([[-5,0],[0,-37],[-5,-66],[5,-50],[5,0]],dark,l)
  for(let i=0;i<10;i++){
   let a=(i/9-.5)*175,b=-96+Math.abs(a)*.32+rng()*17,c=a*.48+rng()*18-9
   line(0,-36,c,b+20,4.6,dark,l);line(c,b+20,a,b,2.5,dark,l)
   canopy(a,b,25+rng()*22,tree,l,.25)
  }
  g.restore()
 }
 if(sea){
  // Sunlit layers of open water and soft coral silhouettes, away from the animal.
  for(let i=0;i<370;i++){
   const y=rng()**2*98
   oval(w*rng(),y,rng()*71,1+rng()*4,'#d9ffef',(.1+rng()*.24)*(1-y/100),rng()*.08-.04)
  }
  for(let i=0;i<46;i++){
   const x=rng()*w,span=8+rng()*74,dx=(x-840)*.46-140
   poly([[x,-8],[x+span,-8],[x+span+dx*1.6,610],[x+dx,610]],'#bcf9f3',.014+rng()*.034)
  }
  fade(830,-65,575,'#efffeb',.72)
  if(mode==='lake'){
   ridge(515,134,'#337882',.48);ridge(570,109,'#366e77',.52)
   gradient(551,h,[[0,'#68887500'],[.45,'#86a88d'],[1,'#59746d']])
   // Bands of rounded, algae-capped shore rock, in descending depth order.
   for(let layer=0;layer<3;layer++){
    const far=layer===0
    for(let i=0;i<38;i++){
     const x=w*rng(),y=573+97*layer+89*rng()+55*Math.sin(x*.012+layer)
     const r=(36+layer*32)*(1.1+rng()),tilt=rng()*.5-.25
     const tone=far?'#446c71':['#526461','#4f615b','#536b63','#405d59'][i%4]
     oval(x,y+27,r*1.33,r*.39,'#213c42',.46)
     oval(x,y,r,r*.63,tone,.96,tilt)
     oval(x-3,y-r*.16,r*.92,r*.44,far?'#67938a':'#829064',.86,tilt)
     for(let j=0;j<14;j++){
      const dx=r*(rng()-.5)*1.67,dy=Math.sqrt(1-(dx/r)**2)*r*.53
      oval(x+dx,y-dy+tilt*dx,3+rng()*.17*r,1+rng()*.06*r,j%2?'#b6bd73':'#67854e',.5,tilt)
     }
    }
   }
  }
  if(mode==='pond'){
   // Viewed from below. Lily pads break the light at the waterline.
   ridge(546,113,'#36645b',.48);ridge(612,67,'#33675b',.53)
   gradient(570,h,[[0,'#aeaa7a00'],[.5,'#a99d71'],[1,'#6c7456']])
   for(let i=0;i<28;i++){
    const x=w*rng(),y=5+62*rng(),r=12+64*rng()
    if(x>290&&x<w-270&&i%3)continue
    const bend=(rng()-.5)*98
    g.beginPath();g.moveTo(x,y);g.bezierCurveTo(x+bend,y+200,x-bend,y+392,x+bend,688)
    g.lineWidth=2.3;g.globalAlpha=.32;g.strokeStyle='#476743';g.stroke()
    oval(x,y,r,r*.155,i%2?'#648449':'#495f39',.75,.06*Math.sin(i))
    for(let j=0;j<6;j++)line(x,y,x+r*.89*Math.cos(j),y+r*.1*Math.sin(j),1.5,'#a6b564',.36)
   }
   for(let j=0;j<650;j++){
    const x=w*rng(),r=rng(),y=575+250*r,s=(1+13*rng())*r
    oval(x,y,s*1.6,s*.65,j%3?'#695f47':'#dec390',.4,.25*Math.sin(j))
   }
   for(let i=0;i<76;i++){
    const x=i%2?w-rng()*216:rng()*215,y=680+rng()*120
    const height=55+rng()**2*374,lean=98*(rng()-.5)
    poly([[x,y],[x-10,y-height*.36],[x+lean,y-height],[x+15,y-height*.4]],i%2?'#365c37':'#698444',.5)
   }
  }
  if(mode==='reef'){
   ridge(426,108,'#3c8b94',.55);ridge(490,70,'#377681',.7)
   gradient(444,800,[[0,'#74afa900'],[.61,'#87baa9'],[1,'#5b9990']])
   for(let i=0;i<58;i++){
    const x=rng()*w,y=500+rng()*242,r=(.16+Math.abs(x/w-.5)**2*3)*(48+rng()*165)
    if(Math.abs(x/w-.5)>.36||y>621)canopy(x,y,r,i%3?'#236877':'#4c9185',.55,.74)
   }
   for(let i=0;i<15;i++){
    const x=i%2?rng()*120:w-rng()*118,y=506+rng()*202
    function branch(px,py,s,angle,n){
     const bx=px+s*Math.sin(angle),by=py-s*Math.cos(angle)
     line(px,py,bx,by,1.4*n,i%2?'#e79463':'#bd726a',.68)
     if(n>1){branch(bx,by,s*.79,angle+.65*rng(),n-1);branch(bx,by,s*.77,angle-.65*rng(),n-1)}
    }
    branch(x,y,14+23*rng(),rng()-.5,5)
   }
  }
  for(let i=0;i<370;i++)oval(w*rng(),h*rng(),rng()*1.9,rng()*2.1,'#d7fff4',.13+rng()*.38)
  gradient(80,h,[[0,'#04395600'],[.6,'#003a5616'],[1,'#00293ac7']])
 }else{
  fade(w*.68,121,330,'#fff7c9',.9);oval(w*.68,121,37*radius,37,'#fffde3',.72)
  for(let i=0;i<74;i++)oval(rng()*w,88+rng()*165,15+rng()*130,2+rng()*7,'#fffde3',.125)
  ridge(202,73,tree,.2);ridge(248,66,tree,.32);ridge(277,39,tree,.34)
  if(forest){
   for(let i=0;i<57;i++){
    const x=rng()*w,y=260+110*rng(),s=3+rng()**3*32
    line(x,y,x+140*(rng()-.5),-64,s,tree,.16)
    canopy(x,15+rng()*190,90,tree,.23,.75)
   }
   for(let i=0;i<14;i++)poly([[760+rng()*160,0],[878+rng()*160,0],[200+rng()*400,438],[100+rng()*380,394]],'#fffbcc',.056)
   for(const x of [20,80,1200,1280]){
    line(x,395,x+90*(rng()-.5),-14,50+rng()*76,dark,.65)
    canopy(x,65,180,dark,.77,.72)
   }
   for(let i=0;i<83;i++)canopy(rng()*w,302+rng()*77,rng()*83+12,tree,.5,.71)
  }else if(mode==='steppe'){
   ridge(184,83,'#898697',.39)
   ridge(214,63,'#847366',.77)
   ridge(256,44,'#bd977a',.9)
   ridge(293,20,'#d5b688',.99)
   for(let i=0;i<96;i++){
    const x=rng()*w,y=300+54*rng(),r=4+rng()**3*14
    oval(x+8,y+2,r*1.7,2,dark,.25)
    canopy(x,y-r*.18,r,'#746940',.58,.46)
   }
  }else if(mode!=='coast'&&!reedMarsh){
   for(let i=0;i<80;i++)canopy(rng()*w,middle-40+rng()*25,8+22*rng(),tree,.32,.54)
   for(let i=0;i<11;i++)acacia(rng()*w,307+12*rng(),.14+rng()*.35,.46)
   acacia(w*.14,344,1.07,.93);acacia(w*.86,320,.58,.67)
  }
  fade(w*.54,244,415,'#fff3c6',.49)
  gradient(300,h,[[0,far+'00'],[.135,far],[.65,near],[1,dark]])
  if(mode==='coast'){
   gradient(278,470,[[0,'#708e9c'],[.68,'#72aeb5'],[.94,'#e3f2e6'],[1,far]])
   for(let i=0;i<510;i++)oval(rng()*w,285+175*rng(),1+37*rng(),rng()*2,'#eef8e7',.08+.36*rng())
  }
  for(let i=0;i<3400;i++){
   const y=323+rng()*456,x=rng()*w,s=(y-303)/340
   oval(x,y,(1+19*rng())*s,.5+rng()*1.7*s,i%2?glint:tree,rng()*.23)
   if(mode!=='coast'&&mode!=='marsh')line(x,y,x+s*(rng()-.33)*11,y-s*(3+9*rng()),.4+1.7*s,i%3?glint:dark,.32)
  }
  if(mode==='marsh')for(let i=0;i<820;i++)oval(w*rng(),370+h*.44*rng(),rng()*44,rng()*2,'#d2ebd7',.21)
  if(reedMarsh){
   gradient(266,602,[[0,'#b0b46f00'],[.25,'#99aa70'],[.37,'#789481'],[.55,'#89b2ac'],[1,'#72b2b500']])
   for(let i=0;i<450;i++){
    const x=w*rng(),y=317+36*rng(),h=21+130*rng(),tilt=38*(rng()-.44)
    line(x,y,x+tilt,y-h,1.2+rng()*3,i%3?'#958e46':'#4b6747',.52)
    if(i%3===0)oval(x+tilt,y-h,4,12,'#926a3b',.55,tilt/h)
   }
   for(let i=0;i<190;i++){
    const x=w*rng(),y=366+169*rng()
    oval(x,y,.7+rng()*51,.6+2.6*rng(),i%3?'#cddab7':'#57856f',.42)
   }
   for(const s of [-1,1])for(let i=0;i<64;i++){
    const a=2*rng()-1,x=w*.5+s*(499+130*rng()),y=407+228*rng()
    const sx=69*a,sy=125+332*rng(),ink=i%3?'#676c33':'#817f36'
    line(x,y,x+sx,y-sy,2+5*rng(),ink,.72)
    oval(x+sx,y-sy,7,24,'#835a29',.79,sx/sy)
    poly([[x,y],[x+sx*.58,y-sy*.48],[x+107*a,y-sy*.71]],ink,.65)
   }
  }
  if(woodedBank){
   // A still backwater, with the reflections broken into horizontal strokes.
   gradient(307,518,[[0,'#4d7758'],[.044,'#aac38d'],[.052,'#416d62'],[.54,'#b9d4bc'],[1,'#638e8900']])
   for(let i=0;i<460;i++){
    const x=w*rng(),y=319+122*rng()
    oval(x,y,rng()*48,.5+2*rng(),i%3?'#d3eedb':tree,.21)
   }
   for(const side of [-1,1])for(let i=0;i<96;i++){
    const x=w/2+side*(415+rng()*255),y=409+104*rng(),a=rng()-.5
    const h=(.7+rng())*(y-293)*.63
    line(x,y,x+a*h*.54,y-h,2.9,i%2?'#6e8b4e':'#566739',.84)
    if(i%4===1)line(x+a*h*.45,y-h*.83,x+a*h*.54,y-h,7,'#685431',.86)
   }
  }
  if(mode==='canopy'){
   gradient(309,800,[[0,'#aac15500'],[.38,'#a1c34d'],[1,'#4c8245']])
   for(let i=-8;i<=8;i++)line(i*180+340,800,i*160+1050,386,5,'#e4eca0',.17)
  }
  if(forest)for(let i=0;i<80;i++)fade(w*rng(),rng()*580,4+rng()**2*45,'#ffffb7',.1+rng()*.27)
  fade(w*.42,499,470,'#fff3ca',.18)
 }
 // Optical depth leaves the interactive subject in sharp focus.
 const bg=surface(W,H),b=bg.getContext('2d')
 b.filter='blur('+(forest?6:mode==='reef'?4:2.8)+'px)';b.drawImage(img,-10,-10,w+20,h+20);b.filter='none'
 const v=b.createRadialGradient(w*.5,h*.42,198,w*.5,h*.42,790)
 v.addColorStop(0,'#06161500');v.addColorStop(1,'#071b2394');b.fillStyle=v;b.fillRect(0,0,w,h)
 const t=new T.CanvasTexture(bg);t.colorSpace=T.SRGBColorSpace;t.generateMipmaps=false;t.minFilter=T.LinearFilter;return t
}

// These details live in the same world as the feet. Follow the tracking camera
// over an infinite repeating tile instead of sliding the animal across the frame.
function details(mode){
 const rng=seed(1098),land=!submerged(mode),grass=!['coast','marsh','sea','canopy'].includes(mode)
 const [,,,sand,brown,dark,light]=biomes[mode]
 const pos=[],col=[],p=new T.Color(),modes=mode==='marsh'||mode==='coast'
 function triangle(x,y,z,dx,dy,dz,r,color,strength){
  pos.push(x-r,y,z+r*.25, x+r,y,z-r*.25, x+dx,y+dy,z+dz)
  p.set(color).multiplyScalar(strength);col.push(p.r,p.g,p.b,p.r,p.g,p.b,p.r*1.25,p.g*1.25,p.b*1.25)
 }
 for(let i=0;i<(land?1280:95);i++){
  const x=rng()*2-1,z=rng()*2-1,y=land?.0001:rng()*1.3-.7
  const size=(.001+rng()**3*.008)*(land?1:.43)
  triangle(x,y,z,size*.3,.0004+(land?0:size),size*(modes?.44:1.66),size*(modes?3:1),i%3?light:dark,.55+rng()*.6)
  if(grass&&land&&i%7===0){
   const length=.005+rng()**3*.035
   for(let k=0;k<11;k++)triangle(x+rng()*.029,y,z+rng()*.013,length*(rng()-.45),length*(.4+rng()),length*(rng()-.5),.0016,k%2?brown:light,.62+rng()*.6)
  }
 }
 const geom=new T.BufferGeometry();geom.setAttribute('position',new T.Float32BufferAttribute(pos,3));geom.setAttribute('color',new T.Float32BufferAttribute(col,3))
 const mat=new T.ShaderMaterial({
  uniforms:{travel:{value:new V()},amount:{value:1}},
  vertexShader:`attribute vec3 color;varying vec4 shade;uniform vec3 travel;uniform float amount;
  void main(){vec3 p=position+travel;p.xz=mod(p.xz+1.,2.)-1.;shade=vec4(color,amount*(1.-smoothstep(.49,.93,length(p.xz))));gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
  fragmentShader:`varying vec4 shade;
  void main(){
   gl_FragColor=shade;
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`,side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true
 })
 const mesh=new T.Mesh(geom,mat);mesh.frustumCulled=false;return mesh
}
function mat(color,extra={}){return new T.MeshStandardMaterial({color,roughness:.77,side:T.DoubleSide,...extra})}
function put(parent,geometry,material,x=0,y=0,z=0){
 const obj=new T.Mesh(geometry,material);obj.position.set(x,y,z);parent.add(obj);return obj
}
function ell(parent,color,x,y,z,a,b,c){
 const o=put(parent,new T.SphereGeometry(1,14,9),mat(color),x,y,z);o.scale.set(a,b,c);return o
}
function sprig(parent,height,style='sprig'){
 const rng=seed(3842),leaves=[],colors=[],c=new T.Color()
 const blade=style==='grass'
 function point(x,y,z,l){leaves.push(x,y,z);colors.push(c.r*l,c.g*l,c.b*l)}
 for(let i=0;i<(blade?34:19);i++){
  const a=i*2.4+(.4*rng()),cos=Math.cos(a),sin=Math.sin(a),color=['#577929','#97b938','#3e7729','#b7c75b','#669632'][i%5]
  c.set(color)
  const h=height*(.57+.62*rng()),y=blade?0:height*(i/24+.1),b=blade?.46*rng():.26+rng()*.4
  function pt(t,side){
   const radius=h*b*t,wide=(blade?.04*(1-t):.128*Math.sin(Math.PI*t))*h*side
   point(cos*radius-sin*wide,y+h*(blade?t-.28*t*t:t*.61-.33*t*t)-Math.abs(wide)*.33,sin*radius+cos*wide,.56+.61*t+(side<0?.16:0))
  }
  for(let j=0;j<5;j++)for(const d of [-1,1]){
   let a=j/5,b=(j+1)/5;pt(a,0);pt(a,d);pt(b,d);pt(a,0);pt(b,d);pt(b,0)
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(leaves,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals()
 put(parent,g,mat('white',{vertexColors:true}))
 if(!blade)put(parent,new T.CylinderGeometry(height*.013,height*.034,height,8),mat(0x685931),0,height/2)
}
function fish(parent){
 const swimmer=baitfish(parent)
 parent.userData.swim=swimmer.userData.swim
}
function pond(){
 const g=new T.Group(),n=76,rng=seed(29493)
 const canvas=surface(256,256),ctx=canvas.getContext('2d'),grad=ctx.createRadialGradient(128,128,10,128,128,128)
 for(const [t,c] of [[0,'#5b9898'],[.6,'#79afb0'],[.86,'#b5ccae'],[.91,'#d7dcc5'],[.94,'#6f6846'],[1,'#74583c00']])grad.addColorStop(t,c)
 ctx.fillStyle=grad;ctx.fillRect(0,0,256,256)
 for(let i=0;i<144;i++){
  const x=rng()*185+28,y=28+rng()*192
  if(Math.hypot(x-128,y-128)>102)continue
  ctx.fillStyle=i%3?'#e7fff445':'#23656335';ctx.fillRect(x,y,rng()*20+3,rng()*2+.5)
 }
 const t=new T.CanvasTexture(canvas);t.colorSpace=T.SRGBColorSpace
 const geometry=new T.CircleGeometry(.25,n),p=geometry.attributes.position
 for(let i=1;i<p.count;i++){
  const a=(i-1)*tau/n,r=1+Math.sin(a*3)*.063+Math.sin(a*7)*.027
  p.setXY(i,p.getX(i)*r,p.getY(i)*r)
 }
 const water=put(g,geometry,new T.MeshBasicMaterial({map:t,transparent:true,side:T.DoubleSide,depthWrite:false}))
 water.rotation.x=-Math.PI/2;water.renderOrder=2
 for(let i=0;i<9;i++){
  const a=rng()*tau,s=.013+rng()*.013,r=.232+rng()*.018
  const stone=put(g,new T.DodecahedronGeometry(1,0),mat(i%2?0x817867:0x998863,{flatShading:true}),Math.cos(a)*r,.001,Math.sin(a)*r)
  stone.scale.set(s,s*.45,s*.88)
 }
 const rings=[]
 for(let i=0;i<3;i++){
  const r=put(g,new T.RingGeometry(.971,1,60),new T.MeshBasicMaterial({color:0xf1fffa,transparent:true,depthWrite:false,side:T.DoubleSide}),0,.002+i*.0003,0)
  r.rotation.x=-Math.PI/2;r.renderOrder=4;rings.push(r)
 }
 g.userData.rings=rings
 return g
}
// Local +Z points away from the animal. The lowered edge of the mound
// meets the tongue; the taller ridges stay behind that contact point.
function termiteMound(g){
 const rng=seed(742),pieces=[],c=new T.Color()
 function clay(x,y,z,w,h,d,color){
  const geo=new T.IcosahedronGeometry(1,1),p=geo.attributes.position,rgb=[]
  c.set(color)
  for(let i=0;i<p.count;i++){
   const a=p.getX(i),b=p.getY(i),u=p.getZ(i)
   const r=1+.09*Math.sin(6*a+3*u)*Math.cos(8*b)-.24*b
   p.setXYZ(i,x+a*w*r,Math.max(0,y+b*h),z+u*d*r)
   const shade=.84+.18*b+.07*Math.sin(11*a+14*u)
   rgb.push(c.r*shade,c.g*shade,c.b*shade)
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));geo.computeVertexNormals()
  pieces.push(geo)
 }
 clay(0,0,.049,.093,.044,.106,0xb16a3e)
 for(let i=0;i<7;i++){
  const a=i*2.4
  clay(.037*Math.sin(a),.02,.098+.022*Math.cos(a),.026+rng()*.018,.048+rng()*.075,.032,0xc17a4c)
 }
 for(let i=0;i<26;i++){
  const a=i*2.4,r=.07+rng()*.045,s=.005+rng()*.013
  clay(r*Math.sin(a),0,.043+r*Math.cos(a),s,.78*s,1.23*s,i%2?0xbd7848:0x965131)
 }
 const mound=put(g,mergeGeometries(pieces),mat(0xffffff,{vertexColors:true,flatShading:true}))
 pieces.forEach(o=>o.dispose());mound.castShadow=true;mound.receiveShadow=true
 const hole=ell(g,0x46281e,0,.037,.001,.026,.005,.019)
 hole.rotation.x=-.3
 const workers=new T.Group();g.add(workers)
 for(const [size,color,offset] of [[.004,0xeec887,0],[.0026,0x793f23,.005]]){
  const parts=[]
  for(let i=0;i<16;i++){
   const a=i*2.4,r=.012+.006*Math.cos(i*2)+offset
   parts.push(new T.SphereGeometry(size,6,4).scale(.64,.55,1).rotateY(a)
    .translate(Math.sin(a)*r,.043+r*.3*Math.cos(a),Math.cos(a)*r))
  }
  put(workers,mergeGeometries(parts),mat(color));parts.forEach(o=>o.dispose())
 }
 g.userData.workers=workers
}
function browseShrub(g){
 const stems=[],wood=mat(0x75512d)
 for(let i=0;i<8;i++){
  const x=.078*Math.sin(i*2.4),z=i===0?0:.101+.056*Math.cos(i*2.4)
  const end=new V(x,i===0?.91:.54+.31*Math.sin(3.6*i),z)
  const start=new V(x*.18,0,.083),axis=end.clone().sub(start)
  const stem=new T.CylinderGeometry(.002,.008,axis.length(),7)
  const mid=start.lerp(end,.5)
  stem.applyQuaternion(new T.Quaternion().setFromUnitVectors(new V(0,1,0),axis.normalize()))
  stems.push(stem.translate(mid.x,mid.y,mid.z))
  const tuft=new T.Group();sprig(tuft,.108,'branch')
  tuft.position.copy(end);tuft.rotation.z=.32*Math.sin(2*i)
  g.add(tuft)
 }
 put(g,mergeGeometries(stems),wood);stems.forEach(o=>o.dispose())
 g.traverse(o=>{if(o.isMesh)o.castShadow=true})
}
export function makeFood(kind){
 const g=new T.Group()
 if(kind==='termites')termiteMound(g)
 if(kind==='shrub')browseShrub(g)
 if(kind==='fish')fish(g)
 if(kind==='grass'||kind==='branch')sprig(g,.118,kind)
 if(kind==='bites'){
  for(let i=0;i<5;i++)ell(g,i%2?0xaf6b42:0x893c31,.034*Math.sin(2*i),.017,.032*Math.cos(i*2),.034,.023,.024)
 }
 if(kind==='algae')sprig(g,.055,'grass')
 if(kind==='plankton'){
  const rng=seed(42)
  for(let i=0;i<10;i++)ell(g,i%3?0xe8d99f:0xf7aa67,rng()*.1-.05,rng()*.076-.038,rng()*.06-.03,.008,.009,.006)
 }
 if(kind==='copepod'){
  ell(g,0xffb279,0,0,0,.016,.009,.008)
  ell(g,0x472b23,.011,.004,0,.003,.003,.006)
  for(let i=0;i<4;i++)ell(g,0xec905c,-.016-.005*i,.001*i,0,.004,.005-.0008*i,.004)
  for(const s of [-1,1]){
   ell(g,0xffdb95,-.037,.004+.003*s,0,.008,.0017,.002).rotation.z=-s*.36
   const arc=new T.QuadraticBezierCurve3(new V(.009,.003,0),new V(.029,.019*s,.004),new V(-.015,.036*s,.007))
   put(g,new T.TubeGeometry(arc,9,.0012,5,false),mat(0xffdb95))
  }
 }
 if(kind==='detritus'){
  const o=seedBall();o.scale.setScalar(.27);o.position.y=.044;g.add(o)
 }
 if(kind==='fruit'){
  ell(g,0xe9912e,0,.039,0,.057,.049,.05)
  ell(g,0x619e27,.03,.084,0,.04,.009,.02).rotation.z=.39
 }
 if(kind==='flower'){
  for(let i=0;i<10;i++){
   let a=i*tau/10;ell(g,0xf5bdaa,.061*Math.cos(a),0,.061*Math.sin(a),.05,.014,.023).rotation.y=-a
  }
  ell(g,0xecaa2c,0,.013,0,.043,.023,.043)
 }
 if(kind==='insect'){
  ell(g,0x58371d,0,.015,0,.036,.014,.014)
  for(const s of [-1,1])ell(g,0xcbdab9,.01,.023,.026*s,.018,.003,.036).rotation.y=s*.45
 }
 return g
}
export function diet(id,mode){
 if(id==='Lizard_EasternBlueTongued')return 'insect'
 if(id==='Hornbill_Great')return 'fruit'
 if(id==='Gourami_Giant')return 'algae'
 if(id==='Constrictor_YellowAnaconda')return 'fish'
 if(id==='Damselfish_Threespot'||id==='Fusilier_BlueAndGold')return 'plankton'
 if(id==='Cichlid_Blunthead')return 'algae'
 if(id==='Constrictor_Boa')return 'bites'
 if(id==='Carp_Koi')return 'plankton'
 if(id==='Chimpanzee_Western')return 'fruit'
 if(id==='Aardvark')return 'termites'
 if(id==='Antelope_Nyala'||id==='Antelope_Springbok')return 'shrub'
 if(['Babirusa_NorthSulawesi','Boar_Wild','Binturong','Bear_Sun','Bear_Grizzly'].includes(id))return 'fruit'
 if(id==='Bannerfish_Schooling'||id==='Batfish_Longfin')return 'plankton'
 if(/Butterfly|Hummingbird/.test(id))return 'flower'
 if(/Anemone|Sunfish|Jelly|Flamingo|Ray$/.test(id))return 'plankton'
 if(/Beaver|Manatee|Giraffe|Gorilla|MalaysianLeaf|Hawksbill/.test(id))return 'branch'
 if(/Penguin|Crocodile|Bear|Otter|Seal_|Puffin|Bittern|Heron/.test(id)||submerged(mode))return 'fish'
 if(/Wolf|Lion_|Tiger|Lynx|Leopard|Cheetah|Hyena|Komodo|Viper|Jaguar/.test(id))return 'bites'
 if(/Spider|Centipede|Tarantula|Frog|Toad|Chameleon/.test(id))return 'insect'
 if(/SacredScarab/.test(id))return 'detritus'
 if(/Beetle|Monkey|Parrot|Panda_Red/.test(id))return 'fruit'
 return 'grass'
}

// Locate the relevant joint on the actual rig. Pose sampling never writes to
// the GLB or to the stored tracks, and is repeated only on a new interaction.
function locate(root){
 const marker=root.getObjectByName('mark_clypeus')
 if(marker)return [marker]
 const joints=[]
 root.traverse(o=>{if(o.isBone)joints.push(o)})
 for(const re of [/^(nasal\d+|proboscis\d+|galea\d+)$/i,/^lingual$/i,/^(mandible|jaw|bite|snout|beak|muzzle)$/i,/^(chelicera|mandible|forcipule)/i,/^(head|skull|cranium|cephalon)$/i]){
  const a=joints.filter(o=>re.test(o.name))
  if(!a.length)continue
  if(/\d$/.test(a[0].name)&&!/^mandible/i.test(a[0].name))return [a.sort((x,y)=>parseInt(y.name.match(/\d+/)[0])-parseInt(x.name.match(/\d+/)[0]))[0]]
  return a
 }
 return []
}
function makeShadow(){
 const c=surface(128,128),g=c.getContext('2d'),gr=g.createRadialGradient(64,64,0,64,64,64)
 gr.addColorStop(0,'#17241efa');gr.addColorStop(.44,'#17241eb0');gr.addColorStop(1,'#17241e00')
 g.fillStyle=gr;g.fillRect(0,0,128,128)
 const s=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:new T.CanvasTexture(c),transparent:true,depthWrite:false}))
 s.rotation.x=-Math.PI/2;s.position.y=.0001;s.renderOrder=1;return s
}

// Interactive habitat objects tied to a movement rather than attached to the camera.
function browseTree(overhang=false){
 const tree=new T.Group(),rng=seed(13),wood=mat(0x624829,{flatShading:true})
 function limb(a,b,r,R){
  const v=b.clone().sub(a),o=put(tree,new T.CylinderGeometry(R,r,v.length(),7),wood)
  o.quaternion.setFromUnitVectors(new V(0,1,0),v.normalize())
  o.position.copy(a).lerp(b,.5);o.castShadow=true
 }
 const fork=overhang?new V(-.307,-.19,-.09):new V(-.14,-.19,-.019)
 const foot=overhang?new V(-.32,-1,-.10):new V(-.126,-1.06,-.052)
 limb(foot,fork,.031,.014)
 const fragments=[],colors=[],c=new T.Color()
 for(let i=0;i<13;i++){
  const end=new V(i===0?0:-.30+rng()*.265,rng()*.075-.05,rng()*.2-.1)
  if(i===0)end.set(0,0,0)
  else if(overhang){end.x-=.062;end.z-=.055}
  const joint=end.clone().lerp(fork,.46);joint.y+=.063
  limb(fork,joint,.009,.006);limb(joint,end,.006,.002)
  for(let j=0;j<55;j++){
   const a=rng()*tau,d=Math.sqrt(rng()),x=end.x+Math.cos(a)*.083*d,y=end.y+(rng()-.5)*.044,z=end.z+Math.sin(a)*.06*d
   const xx=Math.sin(a)*.019,zz=Math.cos(a)*.019
   fragments.push(x,y,z,x+xx,y+.012,z+zz,x-zz*.56,y+.003,z+xx*.56)
   c.set([0xa7bf48,0x80a33c,0x688b37,0x446a2e][j%4])
   for(let q=0;q<3;q++)colors.push(c.r,c.g,c.b)
  }
 }
 const leaves=new T.BufferGeometry()
 leaves.setAttribute('position',new T.Float32BufferAttribute(fragments,3));leaves.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 leaves.computeVertexNormals()
 put(tree,leaves,mat(0xffffff,{vertexColors:true}))
 return tree
}
function reefShelter(){
 const group=new T.Group(),rng=seed(1064)
 const rock=put(group,new T.DodecahedronGeometry(.22,1),mat(0x796762,{flatShading:true}))
 rock.scale.set(1.25,.39,1);rock.position.y=-.043
 const base=put(group,new T.DodecahedronGeometry(.26,1),mat(0x4d6566,{flatShading:true}),.038,-.237,-.037)
 base.scale.set(1.09,.9,1.15)
 const slab=put(group,new T.DodecahedronGeometry(.4,1),mat(0x325654,{flatShading:true}),-.028,-.52,-.03)
 slab.scale.set(1.4,.97,1.4)
 const arms=new T.Group(),eggs=new T.Group()
 group.add(arms,eggs)
 const curves=[],tips=[]
 for(let i=0;i<51;i++){
  const a=i*2.399,r=.15*Math.sqrt((i+.5)/51),x=r*Math.sin(a),z=r*Math.cos(a),h=.085+rng()*.089
  const p=new V(x*1.32+.026,h,z*1.2)
  const curve=new T.CatmullRomCurve3([new V(x,0,z),new V(x*1.15,h*.47,z+.024),p])
  curves.push(new T.TubeGeometry(curve,6,.009,6,false))
  tips.push(new T.SphereGeometry(.013,7,5).translate(p.x,p.y,p.z))
 }
 for(const [objects,color] of [[curves,0xc77762],[tips,0xffc09a]]){
  const geometry=mergeGeometries(objects);objects.forEach(o=>o.dispose());put(arms,geometry,mat(color))
 }
 const clutch=[]
 for(let i=0;i<41;i++){
  let a=i*2.4,r=.087*Math.sqrt(i/41)
  clutch.push(new T.SphereGeometry(.009,7,5).scale(1,1.6,1).translate(Math.sin(a)*r,.051-.27*r,Math.cos(a)*r))
 }
 put(eggs,mergeGeometries(clutch),mat(0xf0923f));clutch.forEach(o=>o.dispose())
 group.userData={arms,eggs};return group
}
function seedBall(){
 const geom=new T.IcosahedronGeometry(.25,5),points=geom.attributes.position,p=new V()
 for(let i=0;i<points.count;i++){
  p.fromBufferAttribute(points,i)
  p.multiplyScalar(.998+.037*Math.sin(p.x*52+p.z*16)*Math.cos(p.y*77))
  points.setXYZ(i,p.x,p.y,p.z)
 }
 geom.computeVertexNormals()
 const m=new T.Mesh(geom,mat(0x755139,{flatShading:true}))
 m.castShadow=true;return m
}
function bubbles(){
 const geom=new T.SphereGeometry(1,10,6),m=mat(0x9edddf,{roughness:.15,transparent:true,opacity:.59,depthWrite:false})
 const obj=new T.InstancedMesh(geom,m,18);obj.frustumCulled=false
 return obj
}

export function makeHabitat({scene,root,renderer,sun,cam,id,group,program,release,repaint,interact}){
 const mode=habitat(id,group),aquatic=submerged(mode),fallback=locate(root)
 let joints=fallback,contact=null
 const floor=new T.Group(),space=new T.Group(),shadow=makeShadow(),pool=pond()
 const dietKind=diet(id,mode),meal=makeFood(dietKind)
 const highBrowse=program.high_browse?browseTree(true):null
 if(highBrowse){space.add(highBrowse);highBrowse.visible=false}
 const prey=program.prey_lunge&&dietKind==='plankton'?makeFood('copepod'):null
 if(prey){space.add(prey);prey.visible=false}
 let kind=dietKind,food=meal
 const receiver=put(floor,new T.PlaneGeometry(4,4),new T.ShadowMaterial({opacity:.3,transparent:true,depthWrite:false}))
 receiver.receiveShadow=true;receiver.rotation.x=-Math.PI/2
 const leaf=makeFood('grass'),rays=new T.Raycaster()
 const props=details(mode),pelagic=aquatic?props:details('sea')
 const sprites=aquatic?[props]:[props,pelagic]
 floor.add(shadow,props,pool);space.add(floor,food,leaf)
 if(!aquatic)space.add(pelagic)
 scene.add(space)
 const scratch=new V(),p=new V(),pin=new V(),aim=new V(),touch=new V(),heading=new V()
 const cache=new Map(),calibrated=new Map()
 const encounters=new Map()
 let encounter=null
 const tree=id==='Giraffe_Reticulated'?browseTree():null
 const shelter=id==='Anemonefish_Clown'?reefShelter():null
 const ball=id==='Beetle_SacredScarab'?seedBall():null
 const current=aquatic?bubbles():null
 const inst=new T.Matrix4(),marsh=id==='Flamingo_Greater'
 for(const o of [shelter,ball,current,tree])if(o)space.add(o)
 const clumps=new T.Group()
 if(kind==='grass')for(let i=-2;i<=2;i++){
  const clump=new T.Group()
  sprig(clump,.083+.01*Math.sin(i*2),'grass');clump.position.set(i*.045,0,.025*Math.cos(i*3));clump.rotation.y=i*1.8
  clumps.add(clump)
 }
 space.add(clumps)
 let clip='',flowX=0,flowZ=0
 let enabled=false,atSea=aquatic,activeMode=mode,slot='',dist=1,start=.32,level=0,initial=true,ratio=1
 const elephant=/Elephant/.test(id),high=/Gorilla|Giraffe/.test(id)
 const drinkRig={
  Constrictor_YellowAnaconda:['WaterLip',.030],
  Constrictor_Boa:['lower_lip',0.0155],
  Chimpanzee_Western:['mouth_contact',0.014],
  Cheetah:['TongueTip',.003],
  Camel_Bactrian:['mouth_contact',.034],
  Bittern_Eurasian:['bill_tip',.030],
  Boar_Wild:['lip_contact',.032],
  Buffalo_Cape:['lip_contact',.034],
  Beaver_Eurasian:['lip_contact',.050],
  Binturong:['WaterContact',.016],
  Bison_European:['muzzle_contact',.010]
 }[id]
 const drinkJoint=drinkRig?.[0]
 const lip=(drinkJoint&&root.getObjectByName(drinkJoint))||root.getObjectByName('muzzle')
 const freshwater=id==='Constrictor_YellowAnaconda'?new Set(['burst_swim','surface_ambush','swallow_fish']):id==='Beaver_Eurasian'&&new Set(['burst_swim','dive_escape','alarm_slap'])
 const groundedMeal=!aquatic&&(!!lip||kind==='termites'||kind==='shrub'||id==='Antelope_Sable')
 const floatingMeal=aquatic&&lip&&kind==='plankton'
 if(groundedMeal&&kind==='fruit')food.traverse(o=>{if(o.isMesh)o.castShadow=true})
 const origin=new V()
 function configureShadow(){
  const use=enabled&&!atSea
  if(use!==renderer.shadowMap.enabled){
   renderer.shadowMap.enabled=use;renderer.shadowMap.type=T.PCFSoftShadowMap
   sun.castShadow=use
   root.traverse(m=>{if(m.isMesh){m.castShadow=use;for(const mat of [m.material].flat())if(mat)mat.needsUpdate=true}})
  }
  sun.position.set(-3,5,5).multiplyScalar(dist)
  const bound=dist*.87
  Object.assign(sun.shadow.camera,{left:-bound,right:bound,bottom:-bound,top:bound,near:dist*.05,far:dist*14})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.mapSize.set(768,768);sun.shadow.bias=-.0006;sun.shadow.normalBias=dist*.0012
 }
 function background(w,h){
  if(w&&h)ratio=w/h
  if(!enabled){scene.background=null;return}
  const key=activeMode+(ratio>1.27?'wide':'narrow')
  if(!cache.has(key))cache.set(key,panorama(activeMode,ratio,id==='Beaver_Eurasian',['Bittern_Eurasian','Constrictor_YellowAnaconda','Hippopotamus_Common'].includes(id)))
  scene.background=cache.get(key)
 }
 function sample(){
  const pos=new V(),t=new V()
  if(!joints.length)return pos.set(-.27,-.045,0)
  joints.forEach(n=>pos.add(n.getWorldPosition(t)))
  pos.divideScalar(joints.length*dist)
  if(contact||elephant||kind==='flower')return pos
  // Estimate the outer edge of the mouth from nearby posed surface samples.
  const axis=pos.clone();axis.y=0
  if(!axis.lengthSq())axis.x=-1
  axis.normalize()
  if(/Penguin/.test(id))axis.set(0,0,1)
  if(/Tarantula/.test(id))axis.set(0,0,1)
  const forward=axis.clone()
  if(!atSea&&!high&&id!=='Penguin_African')axis.y=-.9
  if(id==='Penguin_African')axis.y=slot==='water'?-.97:-.23
  if(tree)axis.y=slot==='water'?-.98:.53
  const cap=/Beetle|Centipede|Tarantula/.test(id)?.08:.152
  let best=-1
  const tip=pos.clone()
  root.traverse(m=>{
   if(!m.isMesh||!m.geometry.attributes.position)return
   const count=m.geometry.attributes.position.count
   for(let i=0;i<count;i+=Math.max(1,Math.floor(count/2100))){
    m.getVertexPosition(i,t);t.applyMatrix4(m.matrixWorld).divideScalar(dist)
    const d=t.distanceToSquared(pos)
    if(d>cap*cap)continue
    const s=scratch.subVectors(t,pos).dot(axis)-d
    if(s>best){best=s;tip.copy(t)}
   }
  })
  if(best<=0)tip.addScaledVector(forward,.035)
  return tip
 }
 function setTrack(name,w,pose){
  dist=w;clip=name;slot=program[name]||'special'
  if(encounter)encounter.visible=false
  // A high-reaching display has a different food source from the
  // ground-feeding clip. Sample the highest lip position for its leaves.
  const reaching=highBrowse&&name==='high_browse'
  const hunting=prey&&name==='prey_lunge'
  food.visible=false
  kind=reaching?'canopy':hunting?'copepod':dietKind
  food=reaching?highBrowse:hunting?prey:meal
  if(reaching||hunting)slot='food'
  if(kind==='flower'&&name==='flower')slot='food'
  if(id==='Crocodile_Saltwater'&&name==='breach')slot='food'
  if(name==='peek'&&/Viper/.test(id))slot='water'
  flowX=root.position.x/w;flowZ=root.position.z/w
  atSea=aquatic||/swim|^dive|dive_under/.test(name)&&/Penguin|Crocodile|Otter|Seal|Frog/.test(id)
  const onBank=id==='Hornbill_Great'&&['fruit_toss','fruit_moisture','dodge_back','duet_call','bill_threat'].includes(name)
  const m=onBank?'woods':atSea&&!aquatic?'sea':mode
  if(activeMode!==m){activeMode=m;background()}
  space.scale.setScalar(w)
  if(initial){
   // The first pose is the resting frame of the exported GLB.
   if(!aquatic){
    let lo=Infinity
    root.traverse(o=>{
     if(!o.isMesh)return
     let n=o.geometry.attributes.position.count
     for(let i=0;i<n;i+=Math.max(1,Math.floor(n/4800))){
      o.getVertexPosition(i,p);lo=Math.min(lo,p.applyMatrix4(o.matrixWorld).y)
     }
    })
    if(isFinite(lo)&&Math.abs(lo-root.position.y)<.36*w)level=lo-root.position.y
    // The first clip includes a branch below the hornbill's feet. The
    // grounded clips use the sole pads and the fig at the rig origin.
    if(id==='Hornbill_Great'||Math.abs(level)<.007*w)level=0
   }
   initial=false
  }
  configureShadow()
  if(!enabled)return
  if(!encounters.has(name)){
   const item=prepareForaging(id,name,root,pose,level)
   if(item)space.add(item)
   encounters.set(name,item)
  }
  encounter=encounters.get(name)
  if(encounter)encounter.visible=true
  if(encounter||!['food','water'].includes(slot))return
  // Prefer the rig's explicit lip / tongue landmark over an estimated
  // silhouette, especially when the animal also has a moving jaw.
  if(groundedMeal||floatingMeal){
   contact=id==='Aardvark'?root.getObjectByName(slot==='food'?'tongue_tip':'nose_disc'):lip
   if(id==='Bear_Sun'&&slot==='water')contact=root.getObjectByName('tongue_tip')||lip
   joints=contact?[contact]:fallback
  }
  if(!calibrated.has(name)){
   // The touch point is calculated only once per clip. The clip is restored
   // to its original time even for a mid-sequence scene switch or a seek.
   let best=Infinity,at=.32,chosen,off,center
   const fixed=atSea||high&&slot==='food'||id==='Penguin_African'&&slot==='food'
   try{
    const fixedFrame=hunting?.5:name==='plankton_snap'?.456:.32
    const samples=name==='lap_pool'?[.36,.48,.60,.72]:reaching?[.4,.43,.453,.48,.50,.54,.59]:[.12,.2,.28,.34,.4,.48,.55,.62,.7,.78]
    for(const t of fixed?[fixedFrame]:samples){
     pose(t)
     const q=sample(),z=q.y-root.position.y/w
     const cost=(reaching?-z:z)+Math.abs(t-(reaching?.453:.37))*.02
     if(cost<best){
      best=cost;chosen=q;at=t;off=q.clone().sub(joint())
      center=root.position.clone().divideScalar(w)
     }
    }
   }finally{pose(null)}
   calibrated.set(name,{at,chosen,off,center})
  }
  const c=calibrated.get(name)
  start=c.at;pin.copy(c.chosen);aim.copy(c.off);origin.copy(c.center)
  heading.copy(pin)
  if(groundedMeal||floatingMeal)heading.sub(origin)
  heading.y=0;heading.normalize()
 }
 function joint(){
  const q=new V()
  if(!joints.length)return q.set(-.27,-.045,0)
  for(const o of joints)q.add(o.getWorldPosition(scratch))
  return q.divideScalar(joints.length*dist)
 }
 function update(t,travel=null){
  if(!enabled)return
  const y=(root.position.y+level)/dist,coast=mode==='coast'
  const swimming=freshwater&&freshwater.has(clip)
  const slope=cam.position.y/cam.position.length(),visibility=ease(.005,.145,slope)
  floor.position.y=atSea?0:y
  const perched=id==='Hornbill_Great'&&['takeoff','fly','land','perch_rest','branch_hop','nest_delivery'].includes(clip)
  const suspended=perched||id==='Gibbon_Siamang'&&['brachiate','pluck_fig','recoil_drop','dip_drink','vertical_climb'].includes(clip)
  floor.visible=(!atSea||aquatic)&&!swimming&&!suspended
  shadow.visible=receiver.visible=!atSea&&!perched&&visibility>0
  receiver.material.opacity=.32*visibility
  const spread=clamp(-y,.02,.5)
  shadow.scale.set(.82,.32+spread*.2,1)
  shadow.material.opacity=visibility*(.28+.15*(1-spread))
  for(const o of sprites){
   o.visible=o===pelagic?atSea:!atSea&&!perched
   if(o.visible){
    o.material.uniforms.travel.value.copy(travel||root.position).divideScalar(travel?1:dist).setY(0)
    o.material.uniforms.amount.value=atSea?.65:visibility*.8
   }
  }
  if(current){
   current.visible=slot==='water'&&!encounter
   if(current.visible){
    touch.copy(joint()).add(aim)
    const d=scratch.copy(heading)
    if(d.lengthSq()<.1)d.set(-1,0,0)
    for(let i=0;i<18;i++){
     let f=(i*.618+t*2)%1,r=(.004+.004*Math.sin(i*17)**2)*Math.sin(Math.PI*f)
     const v=(1-f)*.24
     inst.makeScale(r,r,r)
     inst.setPosition(touch.x+d.x*v,touch.y+.038*Math.sin(i*2.6+f*3)+v*.28,touch.z+d.z*v+.06*Math.cos(i*2.4))
     current.setMatrixAt(i,inst)
    }
    current.instanceMatrix.needsUpdate=true
   }
  }
  if(shelter){
   const eggs=clip==='fan_clutch',brush=clip==='brush_anemone'
   shelter.visible=eggs||brush||slot==='rest'
   shelter.userData.eggs.visible=eggs;shelter.userData.arms.visible=!eggs
   shelter.position.set(eggs?-.28:brush?-.30+root.position.x/dist-flowX:.22,eggs?-.28:brush?-.335:-.41,brush?root.position.z/dist-flowZ:-.08)
   shelter.userData.arms.rotation.z=.14*Math.sin(t*tau*2)
  }
  if(ball){
   ball.visible=clip==='roll'
   ball.position.set(.194,y+.25,.005)
   ball.rotation.z=(root.position.x/dist-flowX)*4
  }
  const drinking=slot==='water'&&!atSea&&!encounter
  const feeding=slot==='food'&&!encounter
  pool.visible=(drinking||marsh&&feeding)&&visibility>.03;food.visible=feeding;leaf.visible=feeding&&elephant
  clumps.visible=feeding&&kind==='grass'
  if(tree){
   tree.visible=feeding
   if(feeding){
    tree.position.copy(pin);tree.position.y+=.044
    tree.position.x-=.008
    tree.rotation.z=.007*Math.sin(t*tau*3)
   }
  }
  if(encounter){encounter.userData.follow(t,dist);return}
  if(!feeding&&!drinking)return
  touch.copy(joint()).add(aim)
  // Contact coordinates are sampled at a particular pose. Compensate
  // for the animated framing target so a rooted prop stays on the ground.
  if(groundedMeal)pin.copy(calibrated.get(clip).chosen).sub(origin).addScaledVector(root.position,1/dist)
  if(drinking||marsh&&feeding){
   // Surface heights follow readback of the lowest lip or tongue pass.
   // The pool belongs to the floor group, so subtract its local height.
   const waterline=drinkJoint&&contact?Math.max(.001,(drinkRig[1]-level)/dist):null
   const surfaceHeight=drinking?(waterline??(['Bear_Sun','Bear_Grizzly'].includes(id) ? .017/dist : .001)):.001
   pool.position.set(pin.x,surfaceHeight,pin.z)
   const r=drinkJoint ? .68 : mode==='litter'||mode==='canopy' ? .32 : coast ? .68 : 1
   pool.scale.set(r,1,r*.82)
   const amt=ease(.135,.016,touch.y-y-surfaceHeight)
   pool.userData.rings.forEach((o,i)=>{
    const f=(t*3+i/3)%1
    o.scale.setScalar((.012+.133*f));o.material.opacity=amt*Math.sin(f*Math.PI)*.9
    o.position.x=clamp((touch.x-pin.x)/r,-.05,.05);o.position.z=clamp((touch.z-pin.z)/r,-.07,.07)
   })
   if(drinking)return
  }
  food.userData.swim?.(t*tau*10,1-.84*ease(start,start+.14,t))
  const vanish=1-.48*ease(.7,.92,t)
  const pickup=ease(start-.06,start+.08,t)
  const base=pin.clone()
  let scale=1
  if(kind==='canopy'){
   food.position.copy(pin)
   food.position.x-=.012
   food.position.y+=.011
   food.scale.set(1,Math.max(.04,food.position.y-y),1)
   return
  }
  if(floatingMeal){
   // The mouth landmark on this fish is just above the opening.
   const pull=ease(start-.14,start,t),chase=kind==='copepod'
   food.position.copy(base).sub(origin).addScaledVector(root.position,1/dist)
   food.position.addScaledVector(heading,chase?-.073+.17*t:.046).lerp(touch,pull)
   food.position.y+=(chase?.024:.013)*Math.sin(t*tau*(chase?4:2))*(1-pull)
   if(id==='Bannerfish_Schooling')food.position.y-=.0012/dist
   food.rotation.y=chase?Math.atan2(-heading.z,heading.x):t*1.8
   if(chase)food.rotation.z=.34*Math.sin(t*tau*6)
    const gulp=ease(start,start+.137,t)
    food.position.addScaledVector(heading,-.058*gulp)
    food.visible=gulp<1
    food.scale.setScalar(1-.4*gulp)
   return
  }
  if(groundedMeal&&kind==='fruit'){
   // Keep the fruit on the forest floor until the lip reaches it.
   const radius=clamp((pin.y-y)*.58,.009,.041)
   const bite=ease(start-.025,start+.043,t)
   const gulp=ease(start+.044,start+.221,t)
   const size=radius*(1-.37*gulp)
   food.position.copy(base).setY(y+radius).addScaledVector(heading,-radius*.35)
   food.position.lerp(touch,bite)
   food.position.y-=.039*size/.049
   food.position.addScaledVector(heading,-gulp*(radius+.026))
   food.visible=gulp<1
   food.scale.setScalar(Math.max(.0001,size/.049))
   return
  }
  if(kind==='termites'||kind==='shrub'){
   food.position.copy(pin).setY(y)
   food.rotation.y=Math.atan2(heading.x,heading.z)
   if(kind==='termites'){
    food.scale.set(1,clamp((pin.y-y)/.042,.55,1.6),1)
    const insects=food.userData.workers
    insects.position.x=.002*Math.sin(7*tau*t)
    insects.scale.setScalar(1-.47*ease(.06,.004,touch.distanceTo(pin)))
   }else{
    const height=clamp((pin.y-y-.058)/.91,.065,.81)
    food.scale.set(1,height,1)
    for(const tuft of food.children)if(tuft.isGroup)tuft.scale.y=1/height
    food.rotation.x=.025*Math.sin(3*tau*t)*ease(.09,.005,touch.distanceTo(pin))
   }
   return
  }
  if(kind==='grass'){
   clumps.position.copy(base);clumps.position.y=y
   clumps.rotation.y=Math.atan2(heading.x,heading.z)+.46
   clumps.scale.setScalar(1.22-.23*pickup)
   if(id==='Antelope_Sable'){
    // Keep the grazed tuft near 14 cm in this metre-scale edition.
    clumps.scale.y=.14/(.078*dist)
    food.position.copy(base).setY(y)
    food.scale.set(1,(.14-.04*pickup)/(.10*dist),1)
    return
   }
  }
  if(elephant){
   base.y=y;leaf.position.copy(base);leaf.scale.setScalar(.75+.45*(1-pickup))
   food.position.copy(base).lerp(touch,pickup)
   food.rotation.z=pickup*(heading.x<0?1.25:-1.25);scale=(1.38-.24*pickup)*vanish
  }else if(id==='Penguin_African'){
   // Fallback for older exports that predate the jaw markers.
   const grip=ease(.04,.22,t),gulp=ease(.42,.69,t)
   food.position.copy(touch).addScaledVector(heading,.11*(1-grip)-.084*gulp)
   food.position.y-=.10*(1-grip)
   food.rotation.set(0,.12,.16*Math.sin(16*t));scale=.44
   food.visible=gulp<1
  }else if(marsh){
   food.position.copy(base);food.position.y=y+.024;scale=.87
  }else if(id==='Manatee_WestIndian'){
   food.position.copy(pin);food.position.y-=.099
   food.rotation.z=.3*Math.sin(t*tau);scale=1.1-.34*pickup
  }else if(kind==='fish'&&(atSea||clip==='breach')){
   // Pose against the sampled lip before traversing the mouth. Tail follows
   // the head past the lip; no uniform scale-to-zero at a fixed clock time.
   const snap=ease(Math.max(.01,start-.235),start,t)
   const gulp=ease(start,start+.19,t)
   const size=.56
   food.position.copy(touch).addScaledVector(heading,.163*(1-snap)-.072*gulp)
   food.position.y+=.016*Math.sin(27*t)*(1-snap)
   food.rotation.y=Math.atan2(-heading.z,heading.x)+.32*Math.sin(28*t)*(1-snap)
   food.rotation.z=.22*Math.sin(24*t)*(1-snap)
   food.visible=gulp<1
   scale=size
  }else if(atSea||kind==='insect'||clip==='breach'){
   const snap=ease(Math.max(.02,start-.26),start,t),gulp=ease(start,start+.21,t)
   food.position.copy(touch).addScaledVector(heading,.18*(1-snap)-.053*gulp)
   food.position.y+=Math.sin(t*12)*.017*(1-snap)
   food.rotation.y=Math.atan2(-heading.z,heading.x)+Math.sin(t*26)*.19
   scale=.78-.33*gulp
   food.visible=gulp<1
  }else if(tree){
   food.position.copy(touch);food.position.x-=.003;food.position.y-=.02
   food.rotation.z=1.04;scale=(.74-.3*pickup)*vanish
  }else if(high){
   food.position.copy(touch).addScaledVector(heading,.044)
   food.position.y-=.089;food.rotation.z=.55
   scale=(.97-.41*pickup)*vanish
  }else{
   base.y=kind==='flower'?pin.y-.014:y+(kind==='fish'?.025:0)
   if(kind==='bites'||kind==='fruit'||kind==='insect')base.addScaledVector(heading,.047)
   food.position.copy(base)
   food.rotation.y=Math.atan2(heading.x,heading.z)
   scale=kind==='grass'||kind==='branch'||kind==='flower'?1.25-.3*pickup:1.16-.67*ease(start+.04,start+.44,t)
  }
  food.scale.setScalar(Math.max(.0001,scale))
 }
 function switchTo(on,w,h){
  enabled=on;space.visible=on;configureShadow();background(w,h);repaint()
 }
 let down=null
 const press=e=>{down=[e.clientX,e.clientY]}
 const hit=e=>{
  if(!enabled||!down||Math.hypot(e.clientX-down[0],e.clientY-down[1])>6)return
  down=null
  const obj=[encounter,shelter,ball,tree,food,clumps,pool,current].filter(o=>o?.visible)
  if(!obj.length)return
  const box=renderer.domElement.getBoundingClientRect()
  rays.setFromCamera(new T.Vector2((e.clientX-box.left)/box.width*2-1,1-(e.clientY-box.top)/box.height*2),cam)
  if(rays.intersectObjects(obj,true).length)interact('clip',shelter?.visible&&slot==='rest'?'brush_anemone':clip)
 }
 const canvas=renderer.domElement
 canvas.addEventListener('pointerdown',press);canvas.addEventListener('pointerup',hit)
 function dispose(){
  for(const item of encounters.values())item?.traverse(o=>{if(o.isInstancedMesh)o.dispose()})
  if(current)current.dispose();canvas.removeEventListener('pointerdown',press);canvas.removeEventListener('pointerup',hit)
  scene.background=null;cache.forEach(t=>t.dispose());cache.clear();release(space);sun.shadow.dispose();sun.castShadow=false;renderer.shadowMap.enabled=false
 }
 return {setTrack,update,switchTo,background,dispose,mode}
}
