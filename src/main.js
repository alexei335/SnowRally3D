import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import './style.css';

const root=document.querySelector('#game');
const scene=new THREE.Scene();
scene.background=new THREE.Color(0x9fb8c8);
scene.fog=new THREE.FogExp2(0xb9cbd4,.00145);
const camera=new THREE.PerspectiveCamera(68,innerWidth/innerHeight,.1,1800);
const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.0));
renderer.setSize(innerWidth,innerHeight);
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.outputColorSpace=THREE.SRGBColorSpace;
renderer.toneMapping=THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure=1.12;
renderer.physicallyCorrectLights=true;
const pmrem=new THREE.PMREMGenerator(renderer);
const envScene=new RoomEnvironment();
const envTarget=pmrem.fromScene(envScene,.04);
scene.environment=envTarget.texture;
pmrem.dispose();envScene.dispose?.();
new RGBELoader().load('/assets/hdri/snowy_forest_path_02_2k.hdr',texture=>{
 texture.mapping=THREE.EquirectangularReflectionMapping;
 scene.background=texture;scene.backgroundIntensity=.72;
 const outdoorPMREM=new THREE.PMREMGenerator(renderer);
 const outdoorEnv=outdoorPMREM.fromEquirectangular(texture);
 scene.environment=outdoorEnv.texture;scene.environmentIntensity=.88;
 outdoorPMREM.dispose();
},undefined,()=>{});
root.appendChild(renderer.domElement);

const hemi=new THREE.HemisphereLight(0xeaf6ff,0x53616b,1.45);scene.add(hemi);
scene.environmentIntensity=0.72;
const sun=new THREE.DirectionalLight(0xfff0d7,2.4);
sun.position.set(-80,140,-40);sun.castShadow=true;sun.shadow.mapSize.set(1536,1536);
sun.shadow.camera.left=-85;sun.shadow.camera.right=85;sun.shadow.camera.top=115;sun.shadow.camera.bottom=-115;
sun.shadow.camera.near=1;sun.shadow.camera.far=350;sun.shadow.bias=-.0002;sun.shadow.normalBias=.025;scene.add(sun);
const mat=(color,rough=.82,metal=0)=>new THREE.MeshStandardMaterial({color,roughness:rough,metalness:metal});
// World-space triplanar snow/rock detail and view-angle Fresnel sheen.
function addSurfaceShader(material,kind='snow'){
 material.onBeforeCompile=(shader)=>{
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vWorldPos;\nvarying vec3 vWorldN;');
  shader.vertexShader=shader.vertexShader.replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nvWorldPos=worldPosition.xyz;\nvWorldN=normalize(mat3(modelMatrix)*objectNormal);');
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vWorldPos;\nvarying vec3 vWorldN;\nfloat hash3(vec3 p){p=fract(p*.3183099+vec3(.1,.2,.3));p*=17.0;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}\n  float noise3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(mix(hash3(i),hash3(i+vec3(1,0,0)),f.x),mix(hash3(i+vec3(0,1,0)),hash3(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash3(i+vec3(0,0,1)),hash3(i+vec3(1,0,1)),f.x),mix(hash3(i+vec3(0,1,1)),hash3(i+vec3(1,1,1)),f.x),f.y),f.z);}\n  float triNoise(vec3 p){float n=0.0,a=.5;for(int i=0;i<4;i++){n+=(noise3(p)-.5)*a;p*=2.03;a*=.5;}return n;}');
  const base=kind==='rock'?'vec3(0.22,0.27,0.30)':'vec3(0.72,0.81,0.85)';
  const detail=kind==='rock'?'vec3(0.34,0.38,0.40)':'vec3(0.91,0.96,0.98)';
  shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   vec3 tn=abs(normalize(vWorldN)); tn=pow(tn,vec3(4.0)); tn/=max(dot(tn,vec3(1.0)),0.0001);
   vec3 pX=vWorldPos.zy*0.075; vec3 pY=vWorldPos.xz*0.075; vec3 pZ=vWorldPos.xy*0.075;
   float nX=triNoise(vec3(pX.x,0.0,pX.y)); float nY=triNoise(vec3(pY.x,0.0,pY.y)); float nZ=triNoise(vec3(pZ.x,0.0,pZ.y));
   float grain=nX*tn.x+nY*tn.y+nZ*tn.z;
   vec3 triColor=mix(${base},${detail},clamp(0.48+grain*0.42,0.0,1.0));
   diffuseColor.rgb*=triColor/${base};
  `);
  shader.fragmentShader=shader.fragmentShader.replace('#include <output_fragment>',`float fresnelEdge=pow(1.0-max(dot(normalize(vWorldN),normalize(cameraPosition-vWorldPos)),0.0),5.0);
   outgoingLight=mix(outgoingLight,vec3(0.58,0.76,0.84),fresnelEdge*${kind==='snow'?'0.34':'0.22'});
   #include <output_fragment>`);
 };
 material.needsUpdate=true;
}
const snow=mat(0xe7f0f3,.92),snowDark=mat(0xc5d5dc,.96),roadMat=mat(0x424d55,.98),rutMat=mat(0x879ca7,.99),iceMat=mat(0x9eb8c6,.22,.28);
addSurfaceShader(snow,'snow');addSurfaceShader(snowDark,'snow');addSurfaceShader(iceMat,'snow');

// Procedural PBR texture sets: albedo, roughness, tangent-space normal and ambient occlusion.
function makePBRSet(kind='snow',repeatX=8,repeatY=8){
 const size=256, canvases=[0,1,2,3].map(()=>{const c=document.createElement('canvas');c.width=c.height=size;return c;});
 const [albedoCanvas,roughCanvas,normalCanvas,aoCanvas]=canvases;
 const contexts=canvases.map(c=>c.getContext('2d'));
 const images=contexts.map(ctx=>ctx.createImageData(size,size));
 const heightAt=(x,y)=>{
  const a=Math.sin(x*.115+Math.sin(y*.071)*2.1),b=Math.cos(y*.17-x*.043),c=Math.sin((x+y)*.31)*.22;
  return kind==='rock'?a*.48+b*.35+c*.25:kind==='ice'?a*.16+b*.12+c*.08:a*.25+b*.18+c*.12;
 };
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const i=(y*size+x)*4,n=(Math.sin(x*12.9898+y*78.233)*43758.5453)%1,noise=Math.abs(n);
  const h=heightAt(x,y),dx=heightAt(x+1,y)-heightAt(x-1,y),dy=heightAt(x,y+1)-heightAt(x,y-1);
  let base=kind==='rock'?[83,94,101]:kind==='ice'?[151,181,195]:kind==='dark'?[176,194,202]:[222,234,239];
  const grain=(noise-.5)*(kind==='rock'?48:kind==='ice'?13:24)+h*(kind==='rock'?25:18);
  images[0].data[i]=Math.max(0,Math.min(255,base[0]+grain));images[0].data[i+1]=Math.max(0,Math.min(255,base[1]+grain));images[0].data[i+2]=Math.max(0,Math.min(255,base[2]+grain));images[0].data[i+3]=255;
  const rough=kind==='ice'?48+noise*38:kind==='rock'?205+noise*42:kind==='dark'?220+noise*28:185+noise*58;
  for(let k=0;k<3;k++)images[1].data[i+k]=rough;images[1].data[i+3]=255;
  images[2].data[i]=Math.max(0,Math.min(255,128-dx*95));images[2].data[i+1]=Math.max(0,Math.min(255,128-dy*95));images[2].data[i+2]=250;images[2].data[i+3]=255;
  const ao=kind==='rock'?205+noise*42:218+noise*32;for(let k=0;k<3;k++)images[3].data[i+k]=ao;images[3].data[i+3]=255;
 }
 contexts.forEach((ctx,i)=>ctx.putImageData(images[i],0,0));
 const makeTex=(canvas,color=false)=>{const t=new THREE.CanvasTexture(canvas);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(repeatX,repeatY);t.colorSpace=color?THREE.SRGBColorSpace:THREE.NoColorSpace;t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());return t;};
 return {map:makeTex(albedoCanvas,true),roughnessMap:makeTex(roughCanvas),normalMap:makeTex(normalCanvas),aoMap:makeTex(aoCanvas)};
}
function applyPBR(material,kind,rx,ry){const maps=makePBRSet(kind,rx,ry);material.map=maps.map;material.roughnessMap=maps.roughnessMap;material.normalMap=maps.normalMap;material.aoMap=maps.aoMap;material.normalScale.set(kind==='rock'?.75:kind==='ice'?.22:.42);material.needsUpdate=true;}
applyPBR(snow,'snow',1,1);applyPBR(snowDark,'dark',1,1);applyPBR(iceMat,'ice',1,1);
const rubber=mat(0x090d11,.98),glass=new THREE.MeshPhysicalMaterial({color:0x142b3b,roughness:.16,metalness:.28,clearcoat:.8});
function makeRoadTexture(){
 const canvas=document.createElement('canvas');canvas.width=512;canvas.height=512;const ctx=canvas.getContext('2d');
 const img=ctx.createImageData(512,512);
 for(let i=0;i<img.data.length;i+=4){const n=65+Math.random()*38;img.data[i]=n*.82;img.data[i+1]=n*.88;img.data[i+2]=n;img.data[i+3]=255;}
 ctx.putImageData(img,0,0);
 for(let i=0;i<180;i++){const x=Math.random()*512,y=Math.random()*512;ctx.strokeStyle=Math.random()>.5?'#18212855':'#aeb9bd30';ctx.lineWidth=Math.random()*2+.3;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+(Math.random()-.5)*60,y+(Math.random()-.5)*18);ctx.stroke();}
 const tex=new THREE.CanvasTexture(canvas);tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4;return tex;
}
// Road PBR maps are assigned by applyPBR above.
const black=mat(0x10151a,.65,.25),chrome=mat(0xaab8c0,.28,.8),lamp=new THREE.MeshStandardMaterial({color:0xfff1cc,emissive:0xffd98a,emissiveIntensity:1.6});
const stageDefs=[
 {name:'СНЕЖНЫЙ ПЕРЕВАЛ',desc:'Горный серпантин · снег',curve:z=>Math.sin(z*.0025)*31+Math.sin(z*.0062)*8+Math.sin(z*.0008)*25,height:z=>2.1+Math.sin(z*.003)*2.1+Math.sin(z*.009)*.65,surface:'СНЕГ'},
 {name:'ЛЕСНОЙ МАРШРУТ',desc:'Узкая лесная грунтовка',curve:z=>Math.sin(z*.0034)*24+Math.sin(z*.008)*12+Math.sin(z*.0012)*17,height:z=>1.5+Math.sin(z*.002)*2.5+Math.sin(z*.011)*.8,surface:'ГРУНТ'},
 {name:'ЛЕДЯНОЕ ПЛАТО',desc:'Скоростные дуги · лёд',curve:z=>Math.sin(z*.0017)*38+Math.sin(z*.0048)*15,height:z=>2.5+Math.sin(z*.0024)*1.3+Math.sin(z*.007)*.45,surface:'ЛЁД'},
 {name:'КАМЕННЫЙ КАНЬОН',desc:'Колея, камни и перепады',curve:z=>Math.sin(z*.0029)*29+Math.sin(z*.009)*9,height:z=>1.8+Math.sin(z*.004)*3.2+Math.sin(z*.013)*.7,surface:'КАМНИ'}
];
let selectedStage=0,selectedCar=0;
const roadPbrMaps={snow:makePBRSet('snow',1,1),dirt:makePBRSet('rock',1,1),ice:makePBRSet('ice',1,1)};
// Photogrammetry PBR materials from Poly Haven (CC0). Procedural maps remain as offline fallback.
const photoLoader=new THREE.TextureLoader();
photoLoader.setCrossOrigin('anonymous');
const photoSets={snow:{},packedSnow:{},dirt:{},rock:{},ice:{}};
const photoAssetDefs={
 snow:{base:'snow_01',res:'2k'},
 packedSnow:{base:'snow_floor',res:'2k'},
 dirt:{base:'dirt',res:'1k'},
 rock:{base:'rocks_ground_02',res:'1k'},
 ice:{base:'snow_02',res:'1k'}
};
function applyPhotoSet(material,setName){
 const set=photoSets[setName];
 if(Object.keys(set).length<4)return;
 for(const [key,prop] of [['diff','map'],['normal','normalMap'],['rough','roughnessMap'],['ao','aoMap']]){
  if(!set[key])continue;
  const tex=set[key];tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.repeat.set(1,1);
  tex.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  tex.colorSpace=key==='diff'?THREE.SRGBColorSpace:THREE.NoColorSpace;
  material[prop]=tex;
 }
 if(set.normal)material.normalScale.set(.52,.52);
 material.needsUpdate=true;
}
function refreshPhotoMaterials(){
 applyPhotoSet(snow,'snow');applyPhotoSet(snowDark,'snow');
 const surface=activeStage().surface;
 if(surface==='СНЕГ')applyPhotoSet(roadMat,'packedSnow');
 else if(surface==='ГРУНТ')applyPhotoSet(roadMat,'dirt');
 else if(surface==='КАМНИ')applyPhotoSet(roadMat,'rock');
 else applyPhotoSet(roadMat,'ice');
 if(surface==='СНЕГ')applyPhotoSet(rutMat,'packedSnow');
 else if(surface==='ГРУНТ')applyPhotoSet(rutMat,'dirt');
 else if(surface==='КАМНИ')applyPhotoSet(rutMat,'rock');
 else applyPhotoSet(rutMat,'ice');
 applyPhotoSet(iceMat,'ice');
}
for(const [setName,asset] of Object.entries(photoAssetDefs)){
 const base=asset.base;
 const urls={
  diff:`/assets/pbr/${base}_diff_${asset.res}.jpg`,
  normal:`/assets/pbr/${base}_nor_gl_${asset.res}.jpg`,
  rough:`/assets/pbr/${base}_rough_${asset.res}.jpg`,
  ao:`/assets/pbr/${base}_ao_${asset.res}.jpg`
 };
 for(const [key,url] of Object.entries(urls)){
  photoLoader.load(url,texture=>{
   texture.colorSpace=key==='diff'?THREE.SRGBColorSpace:THREE.NoColorSpace;
   texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
   photoSets[setName][key]=texture;
   refreshPhotoMaterials();
  },undefined,()=>{});
 }
}
function setRoadSurface(stageIndex){
 const surface=stageDefs[stageIndex].surface;
 const maps=surface==='ЛЁД'?roadPbrMaps.ice:(surface==='ГРУНТ'||surface==='КАМНИ')?roadPbrMaps.dirt:roadPbrMaps.snow;
 roadMat.map=maps.map;roadMat.roughnessMap=maps.roughnessMap;roadMat.normalMap=maps.normalMap;roadMat.aoMap=maps.aoMap;
 roadMat.normalScale.set(surface==='ЛЁД'?.18:surface==='ГРУНТ'?.68:.42);
 roadMat.roughness=surface==='ЛЁД'?.24:surface==='СНЕГ'?.88:.96;roadMat.metalness=surface==='ЛЁД'?.12:0;
 roadMat.color.set(0xffffff);roadMat.needsUpdate=true;
 rutMat.map=maps.map;rutMat.roughnessMap=maps.roughnessMap;rutMat.normalMap=maps.normalMap;
 rutMat.color.set(surface==='СНЕГ'?0x879ca7:surface==='ЛЁД'?0x7193a5:0x57534d);
 rutMat.roughness=surface==='ЛЁД'?.36:.99;rutMat.needsUpdate=true;
 refreshPhotoMaterials();
}
const carDefs=[
 ['ARCTIC R1',0xc52d36,1.00,1.00,1.00],['FROST GT',0xe8e8e2,1.08,.94,1.02],['RALLY 200',0x245d9a,.96,1.12,.96],
 ['NORDIC X',0xd27a24,1.12,.91,1.04],['ICEFOX',0x299b78,.92,1.08,1.10],['STORM RS',0x343b48,1.16,.90,1.02],
 ['SNOWCAT',0xd9c43d,.90,1.14,.94],['TUNDRA S',0x7b4e9e,1.04,1.00,1.08],['RAVEN 4X4',0x202326,.94,1.20,.88],
 ['BLIZZARD',0x4f9da8,1.02,1.03,1.12],['ALPINE R',0xe07a89,1.10,.96,1.00],['GRAVEL X',0x8c633e,.98,1.16,.92],
 ['POLAR CUP',0xf0f0f0,1.14,.93,1.06],['NIGHTRUN',0x5d6570,1.06,1.06,1.00],['THUNDER',0xf07828,1.20,.88,1.04]
];
const activeStage=()=>stageDefs[selectedStage];
const curve=z=>activeStage().curve(z);
const roadY=z=>activeStage().height(z);
function terrainY(x,z){
 const d=Math.abs(x-curve(z));
 const fade=THREE.MathUtils.clamp(d/30,0,1);
 const broad=Math.sin(z*.004+x*.006)*1.15+Math.sin(z*.011-x*.009)*.42+Math.cos(x*.018+z*.002)*.72;
 const ridges=Math.sin(x*.035+z*.006)*.34+Math.cos(x*.052-z*.009)*.22;
 const microRidge=Math.pow(Math.max(0.0,Math.sin(x*.11+z*.017)),3.0)*.20+Math.pow(Math.max(0.0,Math.cos(x*.073-z*.021)),5.0)*.16;
 const relief=roadY(z)-.38-fade*2.2+broad*(.35+fade*.65)+ridges+microRidge*fade;
 return Math.min(roadY(z)-.34,relief);
}
function createTerrainGeometry(){
 const geo=new THREE.PlaneGeometry(1500,3600,220,440);
 geo.setAttribute('uv2',geo.attributes.uv.clone());
 const p=geo.attributes.position,uv=geo.attributes.uv;
 for(let i=0;i<p.count;i++){const x=p.getX(i),z=1800-p.getY(i);p.setZ(i,terrainY(x,z));uv.setXY(i,x/2,z/2);}
 geo.rotateX(-Math.PI/2);geo.computeVertexNormals();return geo;
}
const ground=new THREE.Mesh(createTerrainGeometry(),snow);ground.position.z=1800;ground.receiveShadow=true;ground.frustumCulled=false;scene.add(ground);

let roadGroup=null;
function buildRoad(){
 if(roadGroup)scene.remove(roadGroup);roadGroup=new THREE.Group();
 const seg=1200,verts=[],uv=[],idx=[];
 for(let i=0;i<=seg;i++){const z=i*2.5,c=curve(z),y=roadY(z);for(let j=0;j<=10;j++){const x=(j/10-.5)*13;verts.push(c+x,y,z);uv.push(((j/10)-.5)*13/2,z/2);}}
 for(let i=0;i<seg;i++)for(let j=0;j<10;j++){const a=i*11+j,b=a+11;idx.push(a,b,a+1,a+1,b,b+1);}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setAttribute('uv2',g.attributes.uv.clone());g.setIndex(idx);g.computeVertexNormals();
 const m=new THREE.Mesh(g,roadMat);m.receiveShadow=true;m.castShadow=true;roadGroup.add(m);
 // Twin compacted wheel ruts with shallow recessed profiles along the full 3 km stage.
 const rutGeo=new THREE.BufferGeometry(),rv=[],ruv=[],ri=[];
 for(let i=0;i<=seg;i++){
  const z=i*2.5,c=curve(z),y=roadY(z)-.018;
  for(const side of [-1,1]){
   const center=c+side*2.22;
   rv.push(center-.34,y,z,center+.34,y,z);
   ruv.push(-.34/2,z/2,.34/2,z/2);
  }
 }
 for(let i=0;i<seg;i++)for(let side=0;side<2;side++){
  const a=i*4+side*2,b=a+4;ri.push(a,b,a+1,a+1,b,b+1);
 }
 rutGeo.setAttribute('position',new THREE.Float32BufferAttribute(rv,3));
 rutGeo.setAttribute('uv',new THREE.Float32BufferAttribute(ruv,2));
 rutGeo.setAttribute('uv2',rutGeo.attributes.uv.clone());rutGeo.setIndex(ri);rutGeo.computeVertexNormals();
 const ruts=new THREE.Mesh(rutGeo,rutMat);ruts.receiveShadow=true;roadGroup.add(ruts);
 const edge=new THREE.BufferGeometry(),ev=[],euv=[],ei=[];
 for(let i=0;i<=seg;i++){const z=i*2.5,c=curve(z),y=roadY(z)+.035;for(const s of [-1,1]){ev.push(c+s*6.5,y,z,c+s*7.1,y+.07,z);euv.push(0,z/2,.3,z/2);}}
 for(let i=0;i<seg;i++)for(let s=0;s<2;s++){const a=i*4+s*2;ei.push(a,a+4,a+1,a+1,a+4,a+5);}
 edge.setAttribute('position',new THREE.Float32BufferAttribute(ev,3));edge.setAttribute('uv',new THREE.Float32BufferAttribute(euv,2));edge.setAttribute('uv2',edge.attributes.uv.clone());edge.setIndex(ei);edge.computeVertexNormals();const em=new THREE.Mesh(edge,iceMat);em.receiveShadow=true;roadGroup.add(em);scene.add(roadGroup);
}
setRoadSurface(selectedStage);
buildRoad();

// Uneven banks and distant mountain silhouettes.
const bankGeo=new THREE.PlaneGeometry(260,3300,80,240);bankGeo.rotateX(-Math.PI/2);
bankGeo.setAttribute('uv2',bankGeo.attributes.uv.clone());
const bp=bankGeo.attributes.position,buv=bankGeo.attributes.uv;
for(let i=0;i<bp.count;i++){const x=bp.getX(i),z=bp.getZ(i)+1500;bp.setY(i,terrainY(x,z)+.02);buv.setXY(i,x/2,z/2);}
bankGeo.computeVertexNormals();const banks=new THREE.Mesh(bankGeo,snowDark);banks.position.set(0,-.25,1500);banks.receiveShadow=true;scene.add(banks);
const mountainMat=mat(0x91a6b1),mountainSnow=mat(0xe6edf0);
for(let i=0;i<38;i++){const h=70+Math.random()*115,r=45+Math.random()*65,z=-100+Math.random()*3400,s=Math.random()<.5?-1:1;
 const m=new THREE.Mesh(new THREE.ConeGeometry(r,h,6),mountainMat);m.position.set(curve(z)+s*(135+Math.random()*190),h/2-5,z);m.rotation.y=Math.random()*6;m.castShadow=true;scene.add(m);
 const cap=new THREE.Mesh(new THREE.ConeGeometry(r*.55,h*.42,6),mountainSnow);cap.position.y=h*.28;m.add(cap);
}

// Tree clusters are instanced for mobile performance; collision proxies remain individually tracked.
const treeGeo=new THREE.ConeGeometry(1,1,7),trunkGeo=new THREE.CylinderGeometry(.13,.21,1.2,6);
const treeMat=mat(0x29434a),trunkMat=mat(0x584b40),dummy=new THREE.Object3D();
const treeWind={uTreeTime:{value:0}};
treeMat.onBeforeCompile=shader=>{
 shader.uniforms.uTreeTime=treeWind.uTreeTime;
 shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nuniform float uTreeTime;');
 shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed.x+=sin(uTreeTime*1.25+position.y*2.0)*0.035*max(position.y+0.5,0.0);');
};
treeMat.customProgramCacheKey=()=> 'snow-rally-tree-wind-v1';treeMat.needsUpdate=true;
const trunks=new THREE.InstancedMesh(trunkGeo,trunkMat,520),crowns=new THREE.InstancedMesh(treeGeo,treeMat,520);
const obstacles=[];
const rocks=[];
for(let i=0;i<520;i++){
 const z=Math.random()*3100+20,side=Math.random()<.5?-1:1,offset=8.4+Math.random()*2.8;
 const x=curve(z)+side*offset,scale=2.8+Math.random()*7;
 const groundY=terrainY(x,z);
 obstacles.push({x,z,r:scale*.052,kind:'tree',hit:false,side,offset,scale});
 // Trunk starts at the snow surface; crown overlaps its top instead of floating above it.
 dummy.position.set(x,groundY+scale*.42,z);
 dummy.scale.set(scale*.24,scale*.70,scale*.24);
 dummy.rotation.set(0,Math.random()*6,0);dummy.updateMatrix();trunks.setMatrixAt(i,dummy.matrix);
 dummy.position.set(x,groundY+scale*1.08,z);
 dummy.scale.set(scale*.65,scale*1.25,scale*.65);
 dummy.updateMatrix();crowns.setMatrixAt(i,dummy.matrix);
}
trunks.instanceMatrix.needsUpdate=true;crowns.instanceMatrix.needsUpdate=true;
trunks.castShadow=true;trunks.receiveShadow=true;crowns.castShadow=true;crowns.receiveShadow=true;scene.add(trunks,crowns);
// Visible roadside boulders with matching solid collision proxies.
const rockGeo=new THREE.DodecahedronGeometry(1,1),rockMat=mat(0x59666e,.94);
const rockInstances=new THREE.InstancedMesh(rockGeo,rockMat,150);
for(let i=0;i<150;i++){
 const z=24+Math.random()*3060,side=Math.random()<.5?-1:1,offset=7.6+Math.random()*19;
 const scale=.55+Math.random()*1.25,x=curve(z)+side*offset,y=terrainY(x,z)+scale*.42;
 dummy.position.set(x,y,z);dummy.rotation.set(Math.random()*.5,Math.random()*6,Math.random()*.5);
 dummy.scale.set(scale*(.8+Math.random()*.7),scale*(.55+Math.random()*.5),scale*(.8+Math.random()*.7));dummy.updateMatrix();rockInstances.setMatrixAt(i,dummy.matrix);
 rocks.push({x,z,r:scale*.82,side,offset,scale});
}
rockInstances.instanceMatrix.needsUpdate=true;rockInstances.castShadow=true;rockInstances.receiveShadow=true;scene.add(rockInstances);
const markers=[];
const posts=new THREE.InstancedMesh(new THREE.BoxGeometry(.13,.85,.13),mat(0xe9eff0),180);
for(let i=0;i<90;i++)for(let j=0;j<2;j++){const z=i*34+15,side=j?1:-1,x=curve(z)+side*7.8;markers.push({x,z,r:.16});dummy.position.set(x,roadY(z)+.42,z);dummy.rotation.set(0,0,0);dummy.scale.set(1,1,1);dummy.updateMatrix();posts.setMatrixAt(i*2+j,dummy.matrix);}posts.castShadow=true;scene.add(posts);

let rallyModelTemplate=null,rallyModelLod1=null;
function makeDetailedCar(index,template=rallyModelTemplate){
 const d=carDefs[index],car=new THREE.Group(),model=template.clone(true);
 const silhouettes=[[1,1,1],[1.045,.98,.96],[.97,1.04,1.07],[1.075,.96,1.035],[.94,1.08,.93]],shape=silhouettes[index%silhouettes.length];
 model.scale.set(shape[0],shape[1],shape[2]);model.position.y=.165;car.add(model);car.updateMatrixWorld(true);
 const nodes={};
 model.traverse(o=>{
  if(o.name)nodes[o.name]=o;
  if(o.isMesh){
   o.castShadow=true;o.receiveShadow=true;
   const mats=Array.isArray(o.material)?o.material:[o.material];
   const tinted=mats.map(source=>{
    const material=source.clone(),name=(source.name||o.name||'').toLowerCase();
    if(material.color&&!/glass|window|tire|rubber|wheel|rim|lamp|light|chrome|metal|grille|interior|brake/.test(name)){
     material.color.multiply(new THREE.Color(d[1]));
     if('roughness' in material)material.roughness=Math.min(material.roughness,.48);
     if('metalness' in material)material.metalness=Math.max(material.metalness,.12);
    }
    return material;
   });
   o.material=Array.isArray(o.material)?tinted:tinted[0];
  }
 });
 const wheels=[];
 for(const suffix of ['FL','FR','RL','RR']){
  const wheel=nodes['wheel_'+suffix];
  if(!wheel)continue;
  const front=suffix[0]==='F',pivot=front?(nodes['steer_'+suffix]||wheel):wheel;
  const pos=new THREE.Vector3();wheel.getWorldPosition(pos);car.worldToLocal(pos);
  wheels.push({pivot,tire:wheel,x:pos.x,z:pos.z});
 }
 if(wheels.length!==4)return null;
 car.userData={wheels,stats:{power:d[2],grip:d[3],weight:d[4]},name:d[0],detailedModel:true};
 return car;
}
function makeCar(index,lowDetail=false){
 const template=lowDetail?(rallyModelLod1||rallyModelTemplate):rallyModelTemplate;
 if(template){const detailed=makeDetailedCar(index,template);if(detailed)return detailed;}
 const d=carDefs[index],paint=new THREE.MeshPhysicalMaterial({color:d[1],roughness:.34,metalness:.22,clearcoat:.82,clearcoatRoughness:.22}),trim=mat(0x171d22,.48,.28),stripe=mat(index%2?0xf0f4f4:0x151d25,.4,.24),car=new THREE.Group();
 const style=index%5,wide=[1.82,1.94,2.02,1.88,2.08][style],len=[3.92,4.28,4.48,4.08,4.62][style];
 const wheelZ=len*.335,roofWidth=wide*[.72,.76,.70,.78,.74][style],roofLength=len*[.36,.39,.34,.38,.42][style];
 const lower=new THREE.Mesh(new THREE.BoxGeometry(wide,.42,len),paint);lower.position.y=.84;car.add(lower);
 const hood=new THREE.Mesh(new THREE.BoxGeometry(wide*.94,.19,len*.30),paint);hood.position.set(0,1.13,len*.30);car.add(hood);
 const rearDeck=new THREE.Mesh(new THREE.BoxGeometry(wide*.91,.18,len*.19),paint);rearDeck.position.set(0,1.10,-len*.37);car.add(rearDeck);
 const cabin=new THREE.Mesh(new THREE.BoxGeometry(roofWidth,.59,roofLength),paint);cabin.position.set(0,1.43,-.12);car.add(cabin);
 const wind=new THREE.Mesh(new THREE.BoxGeometry(roofWidth*.94,.48,.045),glass);wind.position.set(0,1.43,roofLength*.48);wind.rotation.x=-.30;car.add(wind);
 const rearGlass=new THREE.Mesh(new THREE.BoxGeometry(roofWidth*.92,.45,.045),glass);rearGlass.position.set(0,1.43,-roofLength*.49);rearGlass.rotation.x=.30;car.add(rearGlass);
 for(const side of [-1,1]){
  const sideGlass=new THREE.Mesh(new THREE.BoxGeometry(.035,.38,roofLength*.72),glass);sideGlass.position.set(side*(roofWidth*.51),1.43,-.10);car.add(sideGlass);
  const mirror=new THREE.Mesh(new THREE.BoxGeometry(.20,.12,.22),trim);mirror.position.set(side*(wide*.56),1.34,len*.16);car.add(mirror);
  const headlamp=new THREE.Mesh(new THREE.BoxGeometry(.39,.14,.08),lamp);headlamp.position.set(side*wide*.31,1.03,len*.49);car.add(headlamp);
  const fog=new THREE.Mesh(new THREE.CylinderGeometry(.075,.075,.045,12),chrome);fog.rotation.z=Math.PI/2;fog.position.set(side*wide*.39,.79,len*.50);car.add(fog);
  const tail=new THREE.Mesh(new THREE.BoxGeometry(.35,.14,.07),new THREE.MeshStandardMaterial({color:0xb51f28,emissive:0x5b080e,emissiveIntensity:.35}));tail.position.set(side*wide*.34,1.00,-len*.50);car.add(tail);
  const skirt=new THREE.Mesh(new THREE.BoxGeometry(.12,.16,len*.55),trim);skirt.position.set(side*wide*.51,.60,0);car.add(skirt);
  const flareGeo=new THREE.TorusGeometry(.48,.075,7,18,Math.PI);const flare=new THREE.Mesh(flareGeo,trim);flare.rotation.y=Math.PI/2;flare.position.set(side*wide*.50,.63,wheelZ);car.add(flare);
  const rearFlare=flare.clone();rearFlare.position.z=-wheelZ;car.add(rearFlare);
 }
 const bumper=new THREE.Mesh(new THREE.BoxGeometry(wide*1.04,.17,.18),trim);bumper.position.set(0,.64,len*.51);car.add(bumper);
 const grille=new THREE.Mesh(new THREE.BoxGeometry(wide*.34,.20,.035),black);grille.position.set(0,.91,len*.505);car.add(grille);
 const frontSplitter=new THREE.Mesh(new THREE.BoxGeometry(wide*1.08,.075,.35),chrome);frontSplitter.position.set(0,.51,len*.51);car.add(frontSplitter);
 const hoodScoop=new THREE.Mesh(new THREE.BoxGeometry(.48,.10,.38),trim);hoodScoop.position.set(0,1.27,len*.25);car.add(hoodScoop);
 for(let v=-1;v<=1;v+=2){const livery=new THREE.Mesh(new THREE.BoxGeometry(.12,.018,len*.68),stripe);livery.position.set(v*wide*.24,1.055,-.015);car.add(livery);}
 const roofScoop=new THREE.Mesh(new THREE.BoxGeometry(.42,.14,.48),trim);roofScoop.position.set(0,1.80,-.04);car.add(roofScoop);
 const wing=new THREE.Mesh(new THREE.BoxGeometry(wide*1.12,.10,.32),trim);wing.position.set(0,1.58,-len*.48);car.add(wing);
 for(const side of [-1,1]){const support=new THREE.Mesh(new THREE.BoxGeometry(.07,.28,.08),chrome);support.position.set(side*wide*.34,1.43,-len*.46);car.add(support);}
 const wheels=[];
 for(const x of [-wide*.51,wide*.51])for(const z of [-wheelZ,wheelZ]){
  const pivot=new THREE.Group();pivot.position.set(x,.57,z);car.add(pivot);
  const tire=new THREE.Mesh(new THREE.CylinderGeometry(.405,.405,.30,24),rubber);tire.rotation.z=Math.PI/2;pivot.add(tire);
  const rim=new THREE.Mesh(new THREE.CylinderGeometry(.245,.245,.315,16),chrome);rim.rotation.z=Math.PI/2;pivot.add(rim);
  const hub=new THREE.Mesh(new THREE.CylinderGeometry(.105,.105,.325,12),trim);hub.rotation.z=Math.PI/2;pivot.add(hub);
  wheels.push({pivot,tire,x,z});
 }
 const exhaust=new THREE.Mesh(new THREE.CylinderGeometry(.055,.07,.28,10),chrome);exhaust.rotation.x=Math.PI/2;exhaust.position.set(-wide*.32,.55,-len*.52);car.add(exhaust);
 // Cockpit details, roll cage, seats and rally safety equipment.
 const dash=new THREE.Mesh(new THREE.BoxGeometry(roofWidth*.92,.12,.20),trim);dash.position.set(0,1.20,roofLength*.20);car.add(dash);
 for(const sx of [-.34,.34]){
  const seat=new THREE.Mesh(new THREE.BoxGeometry(.38,.48,.42),trim);seat.position.set(sx,1.16,-.10);seat.rotation.x=-.08;car.add(seat);
  const headrest=new THREE.Mesh(new THREE.BoxGeometry(.24,.18,.12),stripe);headrest.position.set(sx,1.43,-.12);car.add(headrest);
 }
 const cageMat=chrome;
 for(const sx of [-1,1]){const bar=new THREE.Mesh(new THREE.CylinderGeometry(.035,.035,.92,8),cageMat);bar.position.set(sx*roofWidth*.47,1.42,-.10);bar.rotation.z=sx*.10;car.add(bar);}
 const cageCross=new THREE.Mesh(new THREE.CylinderGeometry(.035,.035,roofWidth*.92,8),cageMat);cageCross.rotation.z=Math.PI/2;cageCross.position.set(0,1.76,-.10);car.add(cageCross);
 const doorHandleMat=chrome;for(const sx of [-1,1]){const handle=new THREE.Mesh(new THREE.BoxGeometry(.18,.035,.045),doorHandleMat);handle.position.set(sx*wide*.505,1.00,-.05);car.add(handle);
  const vent=new THREE.Mesh(new THREE.BoxGeometry(.36,.09,.035),trim);vent.position.set(sx*wide*.505,.91,.20);car.add(vent);
 }
 car.userData={wheels,stats:{power:d[2],grip:d[3],weight:d[4]},name:d[0]};
 car.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});return car;
}
let player=makeCar(selectedCar);player.position.set(curve(5),roadY(5)-.165,5);scene.add(player);
const rivals=[];
for(let n=0;n<3;n++){const mesh=makeCar((n*4+2)%carDefs.length);mesh.scale.setScalar(.92);scene.add(mesh);rivals.push({mesh,carIndex:(n*4+2)%carDefs.length,z:65+n*42,phase:n*2.2,speed:27+n*3});}

function replaceCarWithDetailedModel(old,index,lowDetail=false){
 const parent=old.parent,next=makeCar(index,lowDetail);
 next.position.copy(old.position);next.rotation.copy(old.rotation);next.scale.copy(old.scale);
 if(parent){parent.add(next);parent.remove(old);}
 return next;
}
const rallyModelLoader=new GLTFLoader();
rallyModelLoader.load('/assets/models/rally-car-lod0.glb',gltf=>{
 rallyModelTemplate=gltf.scene;
 player=replaceCarWithDetailedModel(player,selectedCar,false);
 const rivalLoader=new GLTFLoader();
 rivalLoader.load('/assets/models/rally-car-lod1.glb',lod=>{
  rallyModelLod1=lod.scene;
  rivals.forEach(r=>{r.mesh=replaceCarWithDetailedModel(r.mesh,r.carIndex,true);});
 },undefined,()=>{});
},undefined,()=>{});

// GPU-driven snow: vertex shader animates falling flakes; CPU only updates one time uniform.
const particles=new THREE.BufferGeometry(),particlePositions=new Float32Array(900*3),particleSeeds=new Float32Array(900);
for(let i=0;i<900;i++){particlePositions[i*3]=(Math.random()-.5)*100;particlePositions[i*3+1]=Math.random()*34;particlePositions[i*3+2]=(Math.random()-.5)*120;particleSeeds[i]=Math.random()*40;}
particles.setAttribute('position',new THREE.BufferAttribute(particlePositions,3));particles.setAttribute('aSeed',new THREE.BufferAttribute(particleSeeds,1));
const snowUniforms={uTime:{value:0}};
const snowParticleMat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:snowUniforms,vertexShader:`
 uniform float uTime;attribute float aSeed;varying float vAlpha;
 void main(){vec3 p=position;p.y=mod(p.y-uTime*(5.0+mod(aSeed,4.0))+aSeed,36.0)-2.0;p.x+=sin(uTime*.7+aSeed)*.8;
 vec4 mv=modelViewMatrix*vec4(p,1.0);gl_Position=projectionMatrix*mv;gl_PointSize=clamp(2.4*(30.0/-mv.z),1.0,4.0);vAlpha=.48+mod(aSeed,10.0)*.035;}
`,fragmentShader:`varying float vAlpha;void main(){float r=length(gl_PointCoord-.5);if(r>.5)discard;gl_FragColor=vec4(0.91,0.97,1.0,(1.0-smoothstep(.22,.5,r))*vAlpha);}`});
const flakes=new THREE.Points(particles,snowParticleMat);scene.add(flakes);

const state={z:5,speed:0,steer:0,yaw:0,yawRate:0,lateralVelocity:0,longAccel:0,lateralAccel:0,elapsed:0,finished:false,started:false,offroad:0,damage:0,impactCooldown:0};
const held={left:false,right:false,gas:false,brake:false,handbrake:false};
let settings={quality:'medium',cameraDistance:1,shadows:true,particles:true};
const ui=(id)=>document.querySelector(id);
const speedEl=ui('#speed'),timeEl=ui('#time'),meterEl=ui('#meters'),progressEl=ui('#progress'),messageEl=ui('#message');
function bindControl(btn){
 const key=btn.dataset.control;
 const down=e=>{e.preventDefault();if(btn.setPointerCapture&&e.pointerId!==undefined){try{btn.setPointerCapture(e.pointerId);}catch{}}
  held[key]=true;btn.classList.add('active');state.started=true;};
 const up=e=>{if(e)e.preventDefault();held[key]=false;btn.classList.remove('active');};
 btn.addEventListener('pointerdown',down);btn.addEventListener('pointerup',up);btn.addEventListener('pointercancel',up);btn.addEventListener('lostpointercapture',up);
}
document.querySelectorAll('[data-control]').forEach(bindControl);
addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space'].includes(e.code))e.preventDefault();if(e.code==='ArrowLeft'||e.code==='KeyA')held.left=true;if(e.code==='ArrowRight'||e.code==='KeyD')held.right=true;if(e.code==='ArrowUp'||e.code==='KeyW')held.gas=true;if(e.code==='ArrowDown'||e.code==='KeyS')held.brake=true;if(e.code==='Space')held.handbrake=true;state.started=true;});
addEventListener('keyup',e=>{if(e.code==='ArrowLeft'||e.code==='KeyA')held.left=false;if(e.code==='ArrowRight'||e.code==='KeyD')held.right=false;if(e.code==='ArrowUp'||e.code==='KeyW')held.gas=false;if(e.code==='ArrowDown'||e.code==='KeyS')held.brake=false;if(e.code==='Space')held.handbrake=false;});
const clearControls=()=>{for(const key of Object.keys(held))held[key]=false;document.querySelectorAll('[data-control]').forEach(b=>b.classList.remove('active'));};
addEventListener('blur',clearControls);document.addEventListener('visibilitychange',()=>{if(document.hidden)clearControls();});
function fmt(t){const m=Math.floor(t/60),s=Math.floor(t%60),c=Math.floor((t%1)*100);return String(m).padStart(2,'0')+':'+String(s).padStart(2,'0')+'.'+String(c).padStart(2,'0');}
function updateCarChoice(i){selectedCar=i;const old=player;player=makeCar(i);player.position.copy(old.position);player.rotation.copy(old.rotation);scene.remove(old);scene.add(player);ui('#selected-car').textContent=carDefs[i][0];document.querySelectorAll('[data-car]').forEach(b=>b.classList.toggle('selected',Number(b.dataset.car)===i));}
function trackHeading(z){return Math.atan2(curve(z+1)-curve(z-1),2);}
function reset(){state.z=5;state.speed=0;state.steer=0;state.yaw=trackHeading(5);state.yawRate=0;state.lateralVelocity=0;state.impactCooldown=0;state.elapsed=0;state.finished=false;state.started=false;state.damage=0;player.position.set(curve(5),roadY(5)-.165,5);player.rotation.set(0,state.yaw,0);rivals.forEach((r,i)=>r.z=65+i*42);ui('#finish').classList.add('hidden');messageEl.textContent='ГОТОВ К СТАРТУ';}
function selectStage(n){
 selectedStage=n;setRoadSurface(n);buildRoad();
 ground.geometry.dispose();ground.geometry=createTerrainGeometry();
 for(let i=0;i<obstacles.length;i++){
  const ob=obstacles[i],x=curve(ob.z)+ob.side*ob.offset,y=terrainY(x,ob.z);ob.x=x;
  dummy.position.set(x,y+ob.scale*.42,ob.z);dummy.scale.set(ob.scale*.24,ob.scale*.70,ob.scale*.24);dummy.rotation.set(0,0,0);dummy.updateMatrix();trunks.setMatrixAt(i,dummy.matrix);
  dummy.position.set(x,y+ob.scale*1.08,ob.z);dummy.scale.set(ob.scale*.65,ob.scale*1.25,ob.scale*.65);dummy.updateMatrix();crowns.setMatrixAt(i,dummy.matrix);
 }
 trunks.instanceMatrix.needsUpdate=true;crowns.instanceMatrix.needsUpdate=true;
 for(let i=0;i<rocks.length;i++){
  const ob=rocks[i],x=curve(ob.z)+ob.side*ob.offset,y=terrainY(x,ob.z)+ob.scale*.42;ob.x=x;
  dummy.position.set(x,y,ob.z);dummy.rotation.set(0,0,0);dummy.scale.setScalar(ob.scale);dummy.updateMatrix();rockInstances.setMatrixAt(i,dummy.matrix);
 }
 rockInstances.instanceMatrix.needsUpdate=true;
 for(let i=0;i<90;i++)for(let j=0;j<2;j++){const z=i*34+15,side=j?1:-1,x=curve(z)+side*7.8;markers[i*2+j].x=x;dummy.position.set(x,roadY(z)+.42,z);dummy.rotation.set(0,0,0);dummy.scale.set(1,1,1);dummy.updateMatrix();posts.setMatrixAt(i*2+j,dummy.matrix);}
 posts.instanceMatrix.needsUpdate=true;
 const bp=banks.geometry.attributes.position;for(let i=0;i<bp.count;i++){const x=bp.getX(i),z=bp.getZ(i)+1500;bp.setY(i,terrainY(x,z)+.02);}bp.needsUpdate=true;banks.geometry.computeVertexNormals();
 state.yaw=trackHeading(state.z);player.rotation.y=state.yaw;player.position.set(curve(state.z),roadY(state.z)-.165,state.z);
 ui('#selected-stage').textContent=stageDefs[n].name;document.querySelectorAll('[data-stage]').forEach(b=>b.classList.toggle('selected',Number(b.dataset.stage)===n));
}
document.querySelectorAll('[data-stage]').forEach(b=>b.addEventListener('click',()=>selectStage(Number(b.dataset.stage))));
document.querySelectorAll('[data-car]').forEach(b=>b.addEventListener('click',()=>updateCarChoice(Number(b.dataset.car))));
ui('#start-race').onclick=()=>{reset();ui('#stage-menu').classList.add('hidden');state.started=true;messageEl.textContent='ПОЕХАЛИ!';};
ui('#restart').onclick=()=>{reset();ui('#stage-menu').classList.remove('hidden');};
ui('#again').onclick=()=>{reset();ui('#stage-menu').classList.remove('hidden');};
ui('#settings-open').onclick=()=>ui('#settings').classList.remove('hidden');
ui('#settings-close').onclick=()=>ui('#settings').classList.add('hidden');
ui('#quality').onchange=e=>{const q=e.target.value;settings.quality=q;renderer.setPixelRatio(Math.min(devicePixelRatio,q==='low'?.85:q==='medium'?1:1.35));sun.shadow.mapSize.setScalar(q==='low'?512:q==='medium'?1024:1536);sun.shadow.map?.dispose();sun.shadow.map=null;};
ui('#shadows').onchange=e=>{settings.shadows=e.target.checked;renderer.shadowMap.enabled=settings.shadows;sun.castShadow=settings.shadows;};
ui('#particles-toggle').onchange=e=>{settings.particles=e.target.checked;flakes.visible=settings.particles;};
ui('#camera-distance').oninput=e=>{settings.cameraDistance=Number(e.target.value)/100;};

const audio={ctx:null,osc:null,gain:null,wind:null,windGain:null};
function startAudio(){if(audio.ctx)return;try{
 audio.ctx=new AudioContext();
 audio.osc=audio.ctx.createOscillator();audio.gain=audio.ctx.createGain();audio.osc.type='sawtooth';audio.gain.gain.value=0;audio.osc.connect(audio.gain).connect(audio.ctx.destination);audio.osc.start();
 const buffer=audio.ctx.createBuffer(1,audio.ctx.sampleRate*2,audio.ctx.sampleRate),data=buffer.getChannelData(0);
 for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*.32;
 audio.wind=audio.ctx.createBufferSource();audio.wind.buffer=buffer;audio.wind.loop=true;
 const filter=audio.ctx.createBiquadFilter();filter.type='lowpass';filter.frequency.value=430;
 audio.windGain=audio.ctx.createGain();audio.windGain.gain.value=.012;
 audio.wind.connect(filter).connect(audio.windGain).connect(audio.ctx.destination);audio.wind.start();
 }catch{}}
document.addEventListener('pointerdown',startAudio,{once:true});
let last=performance.now();
function frame(now){requestAnimationFrame(frame);const dt=Math.min((now-last)/1000,.04);last=now;
 if(!state.finished){
  // Vehicle dynamics: steering angle drives yaw rate; heading is integrated, never assigned as an absolute steering angle.
  const steerInput=(held.right?1:0)-(held.left?1:0);
  state.steer=THREE.MathUtils.damp(state.steer,steerInput,held.handbrake?10:7,dt);
  const stats=player.userData.stats;
  const surface=activeStage().surface;
  const gripBase=surface==='ЛЁД'?.43:surface==='ГРУНТ'?.78:surface==='КАМНИ'?.66:.92;
  const throttle=held.gas?1:0,braking=held.brake?1:0;
  const steerAngle=state.steer*.48;
  const wheelbase=2.72,trackWidth=1.58,cgHeight=.58,mass=1180*stats.weight,iz=mass*2.15;
  const vx=Math.max(0,state.speed),vy=state.lateralVelocity,r=state.yawRate||0;
  const staticFront=mass*9.81*(1.36/wheelbase),staticRear=mass*9.81*(1.36/wheelbase);
  const longTransfer=mass*(state.longAccel||0)*cgHeight/wheelbase;
  const latTransfer=mass*(state.lateralAccel||0)*cgHeight/trackWidth;
  let sumLong=0,sumLat=0,yawMoment=0;
  // Four independent contact patches: each tyre gets its own load, slip angle and friction-circle limit.
  for(const wheel of player.userData.wheels){
   const front=wheel.z>0,steer=front?steerAngle:0;
   const wheelLong=vx-r*wheel.x;
   const wheelLat=vy+r*wheel.z;
   const tireLong=wheelLong*Math.cos(steer)+wheelLat*Math.sin(steer);
   const tireLat=wheelLat*Math.cos(steer)-wheelLong*Math.sin(steer);
   const slip=Math.atan2(tireLat,Math.max(.8,tireLong));
   const axleLoad=front?staticFront-longTransfer:staticRear+longTransfer;
   const sideLoad=-Math.sign(wheel.x)*latTransfer;
   const normalLoad=Math.max(mass*9.81*.035,(axleLoad*.5)+sideLoad);
   let mu=gripBase*stats.grip;
   if(held.handbrake&&!front)mu*=.58;
   const cornerStiffness=front?35500:38500;
   let tireLatForce=THREE.MathUtils.clamp(-cornerStiffness*slip,-mu*normalLoad,mu*normalLoad);
   let tireLongForce=throttle*mass*8.0*stats.power/4;
   if(braking)tireLongForce-=mass*9.2/4;
   if(held.handbrake&&!front)tireLongForce-=mass*5.2/2;
   const forceLimit=mu*normalLoad;
   const combined=Math.hypot(tireLongForce,tireLatForce);
   if(combined>forceLimit){const scale=forceLimit/combined;tireLongForce*=scale;tireLatForce*=scale;}
   const bodyLat=tireLatForce*Math.cos(steer)+tireLongForce*Math.sin(steer);
   const bodyLong=tireLongForce*Math.cos(steer)-tireLatForce*Math.sin(steer);
   sumLong+=bodyLong;sumLat+=bodyLat;
   yawMoment+=wheel.z*bodyLat-wheel.x*bodyLong;
  }
  const longAccel=sumLong/mass-.12*vx;
  const lateralAccel=sumLat/mass-vx*r;
  state.longAccel=longAccel;state.lateralAccel=lateralAccel;
  const yawAccel=yawMoment/iz;
  state.speed=THREE.MathUtils.clamp(state.speed+longAccel*dt,0,58);
  state.lateralVelocity+=lateralAccel*dt;
  state.yawRate=THREE.MathUtils.clamp(r+yawAccel*dt,-2.35,2.35);
  state.yaw+=state.yawRate*dt;
  const prevX=player.position.x,prevZ=player.position.z;
  const dx=(Math.sin(state.yaw)*state.speed+Math.cos(state.yaw)*state.lateralVelocity)*dt;
  const dz=(Math.cos(state.yaw)*state.speed-Math.sin(state.yaw)*state.lateralVelocity)*dt;
  player.position.x+=dx;player.position.z+=dz;state.z=player.position.z;
  let collision=false;
  const off=Math.abs(player.position.x-curve(state.z));
  if(off>6.35){
   state.offroad=THREE.MathUtils.clamp((off-6.35)/8,0,1);
   state.speed=Math.max(0,state.speed-(2.5+state.offroad*10)*dt);
   state.lateralVelocity*=Math.max(0,1-1.8*dt);
   state.damage=Math.min(100,state.damage+state.offroad*dt*.45);
  }else state.offroad=0;
  // Solid circular obstacle contacts. Impacts push the car out instead of letting it pass through.
  state.impactCooldown=Math.max(0,state.impactCooldown-dt);
  const resolveStatic=(ob,impact)=> {
   const sx=player.position.x-prevX,sz=player.position.z-prevZ,segLen=sx*sx+sz*sz;
   const t=segLen>.0001?THREE.MathUtils.clamp(((ob.x-prevX)*sx+(ob.z-prevZ)*sz)/segLen,0,1):1;
   const closestX=prevX+sx*t,closestZ=prevZ+sz*t,ox=closestX-ob.x,oz=closestZ-ob.z;
   const minDist=ob.r+1.05,dist=Math.hypot(ox,oz);
   if(dist<minDist){
    collision=true;const nx=dist>.001?ox/dist:1,nz=dist>.001?oz/dist:0,penetration=minDist-dist;
    player.position.x=closestX+nx*(penetration+.06);player.position.z=closestZ+nz*(penetration+.06);state.z=player.position.z;
    const closing=Math.max(0,-state.speed*(nx*Math.sin(state.yaw)+nz*Math.cos(state.yaw)));
    state.speed=Math.max(0,state.speed-impact*closing*.72);
    state.lateralVelocity+=nx*Math.min(5,impact*2.2);
    if(state.impactCooldown===0){state.damage=Math.min(100,state.damage+Math.max(2,closing*impact*.42));state.impactCooldown=.35;}
   }
  };
  for(const ob of obstacles)resolveStatic(ob,1.15);
  for(const ob of rocks)resolveStatic(ob,1.35);
  for(const ob of markers)resolveStatic(ob,1.05);
  for(const r of rivals){
   const ox=player.position.x-r.mesh.position.x,oz=player.position.z-r.mesh.position.z,dist=Math.hypot(ox,oz),minDist=2.05;
   if(dist<minDist){collision=true;const nx=dist>.001?ox/dist:1,nz=dist>.001?oz/dist:0;player.position.x+=nx*(minDist-dist+.04);player.position.z+=nz*(minDist-dist+.04);state.z=player.position.z;const impactSpeed=state.speed;state.speed=Math.max(0,state.speed-Math.max(3,impactSpeed*.32));state.lateralVelocity+=(nx*Math.cos(state.yaw)-nz*Math.sin(state.yaw))*3;if(state.impactCooldown===0){state.damage=Math.min(100,state.damage+Math.max(4,impactSpeed*.22));state.impactCooldown=.35;}}
  }
  player.rotation.y=state.yaw;
  const targetSurfaceY=state.offroad>.02?terrainY(player.position.x,state.z)-.165:roadY(state.z)-.165;
  player.position.y=THREE.MathUtils.damp(player.position.y,targetSurfaceY,11,dt)+Math.sin(state.z*.055)*.025+Math.abs(state.steer)*.025;
  // The two front wheels steer together; rear wheels stay aligned with the chassis.
  for(const w of player.userData.wheels){
   w.pivot.rotation.y=w.z>0?steerAngle:0;
   const wx=player.position.x+Math.cos(state.yaw)*w.x+Math.sin(state.yaw)*w.z;
   const wz=player.position.z-Math.sin(state.yaw)*w.x+Math.cos(state.yaw)*w.z;
   const surfaceY=Math.abs(wx-curve(wz))<6.45?roadY(wz):terrainY(wx,wz);
   const suspension=THREE.MathUtils.clamp(surfaceY-player.position.y+.405,.40,.73);
   w.pivot.position.y=THREE.MathUtils.damp(w.pivot.position.y,suspension,20,dt);
   w.tire.rotation.x-=state.speed*dt*2.4;
  }
  player.rotation.x=THREE.MathUtils.damp(player.rotation.x,THREE.MathUtils.clamp(-state.longAccel*.008,-.085,.085),5,dt);
  player.rotation.z=THREE.MathUtils.damp(player.rotation.z,THREE.MathUtils.clamp(-state.lateralAccel*.012,-.11,.11),5,dt);
  const kmh=Math.round(state.speed*3.6);
  rivals.forEach((r,i)=>{r.z+=r.speed*dt*.48;if(r.z>state.z+125)r.z=state.z-90-i*18;const rx=curve(r.z)+Math.sin(r.z*.015+r.phase)*2.5;r.mesh.position.set(rx,roadY(r.z)-.165,r.z);r.mesh.rotation.y=Math.atan2(curve(r.z+2)-curve(r.z-2),4);});
  if(state.started)state.elapsed+=dt;
  messageEl.textContent=collision?'КОНТАКТ / ПОВРЕЖДЕНИЯ':state.started?'ДЕРЖИ ТРАЕКТОРИЮ':'ВЫБЕРИ ЭТАП';
  speedEl.textContent=String(kmh).padStart(3,'0');ui('#gear').textContent=String(Math.max(1,Math.min(6,Math.floor(kmh/32)+1)));
  timeEl.textContent=fmt(state.elapsed);meterEl.textContent=Math.min(3000,Math.floor(state.z))+' / 3000 м';progressEl.style.width=Math.min(100,state.z/30)+'%';
  ui('#damage').textContent=Math.round(state.damage)+'%';
  if(state.z>=3000){state.finished=true;ui('#result').textContent='Время: '+fmt(state.elapsed)+' · Макс. скорость: '+kmh+' км/ч';ui('#finish').classList.remove('hidden');}
  if(audio.ctx&&audio.osc){audio.osc.frequency.setTargetAtTime(55+state.speed*5,audio.ctx.currentTime,.08);audio.gain.gain.setTargetAtTime(held.gas?.018:.004,audio.ctx.currentTime,.08);if(audio.windGain)audio.windGain.gain.setTargetAtTime(.008+state.speed*.00045,audio.ctx.currentTime,.2);}
 }
 // Chase camera is attached to the car's local rear axis, never to its side.
 const back=new THREE.Vector3(0,5.0,(-12.2-3.5*settings.cameraDistance));
 back.applyAxisAngle(new THREE.Vector3(0,1,0),state.yaw);
 const desired=player.position.clone().add(back);
 camera.position.lerp(desired,1-Math.exp(-4.8*dt));
 const target=player.position.clone().add(new THREE.Vector3(0,1.0,7).applyAxisAngle(new THREE.Vector3(0,1,0),state.yaw));
 camera.lookAt(target);
 flakes.position.set(player.position.x,player.position.y+5,player.position.z+20);
 snowUniforms.uTime.value=now/1000;treeWind.uTreeTime.value=now/1000;
 renderer.render(scene,camera);
}
requestAnimationFrame(frame);
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,settings.quality==='low'?.85:settings.quality==='medium'?1:1.35));});
