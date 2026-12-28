import * as THREE from 'three';
import './style.css';

const root=document.querySelector('#game');
const scene=new THREE.Scene();
scene.background=new THREE.Color(0x9bb7c8);
scene.fog=new THREE.FogExp2(0xb9cbd4,0.00155);
const camera=new THREE.PerspectiveCamera(66,innerWidth/innerHeight,.1,1800);
const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.25));
renderer.setSize(innerWidth,innerHeight);
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.outputColorSpace=THREE.SRGBColorSpace;
renderer.toneMapping=THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure=1.28;
root.appendChild(renderer.domElement);

scene.add(new THREE.HemisphereLight(0xe4f5ff,0x596a79,2.0));
const sun=new THREE.DirectionalLight(0xfff4df,2.1);sun.position.set(-80,140,-40);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);sun.shadow.camera.left=-90;sun.shadow.camera.right=90;sun.shadow.camera.top=120;sun.shadow.camera.bottom=-120;sun.shadow.bias=-0.00025;scene.add(sun);
const mat=(color,rough=.85,metal=0)=>new THREE.MeshStandardMaterial({color,roughness:rough,metalness:metal});
const snow=mat(0xe8f2f6),snowShade=mat(0xc8dbe5),roadMat=mat(0x65727c),iceMat=mat(0x9eb7c5,.35),black=mat(0x101820,.7),rubber=mat(0x090d11),glass= new THREE.MeshStandardMaterial({color:0x142d40,roughness:.22,metalness:.45}),red=mat(0xc62d36,.45),white=mat(0xf3f5f2,.45),lamp=new THREE.MeshStandardMaterial({color:0xfff1cc,emissive:0xffd98a,emissiveIntensity:2});
const ground=new THREE.Mesh(new THREE.PlaneGeometry(1500,3600),snow);ground.rotation.x=-Math.PI/2;ground.position.set(0,-.8,1500);ground.receiveShadow=true;scene.add(ground);

function curve(z){return Math.sin(z*.0025)*31+Math.sin(z*.0062)*8+Math.sin(z*.0008)*25}
function roadY(z){return 1.8+Math.sin(z*.003)*2.1+Math.sin(z*.009)*.65}
const roadGeo=new THREE.BufferGeometry(),verts=[],indices=[],uv=[];
const seg=600;
for(let i=0;i<=seg;i++){const z=i*5,c=curve(z),y=roadY(z);for(let j=0;j<=8;j++){const x=(j/8-.5)*13;verts.push(c+x,y,z);uv.push(j/8,i/8);}}
for(let i=0;i<seg;i++)for(let j=0;j<8;j++){const a=i*9+j,b=a+9;indices.push(a,b,a+1,a+1,b,b+1);}
roadGeo.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));roadGeo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));roadGeo.setIndex(indices);roadGeo.computeVertexNormals();
const road=new THREE.Mesh(roadGeo,roadMat);road.receiveShadow=true;road.castShadow=true;scene.add(road);
const edgeGeo=new THREE.BufferGeometry(),ev=[],ei=[];
for(let i=0;i<=seg;i++){const z=i*5,c=curve(z),y=roadY(z)+.035;for(const side of [-1,1]){ev.push(c+side*6.5,y,z,c+side*7.2,y+.05,z);}}
for(let i=0;i<seg;i++)for(let s=0;s<2;s++){const a=i*4+s*2;ei.push(a,a+4,a+1,a+1,a+4,a+5);}
edgeGeo.setAttribute('position',new THREE.Float32BufferAttribute(ev,3));edgeGeo.setIndex(ei);edgeGeo.computeVertexNormals();scene.add(new THREE.Mesh(edgeGeo,iceMat));

const mountainMat=mat(0xa9bdc9),mountainTop=mat(0xeaf2f4);
for(let i=0;i<34;i++){const h=65+Math.random()*110,r=50+Math.random()*60;const m=new THREE.Mesh(new THREE.ConeGeometry(r,h,5),mountainMat);const z=-100+Math.random()*3300,side=(Math.random()<.5?-1:1);m.position.set(curve(z)+side*(130+Math.random()*170),h/2-5,z);m.rotation.y=Math.random()*6;scene.add(m);const cap=new THREE.Mesh(new THREE.ConeGeometry(r*.55,h*.46,5),mountainTop);cap.position.y=h*.28;m.add(cap);}
const treeGeo=new THREE.ConeGeometry(1,1,6),trunkGeo=new THREE.CylinderGeometry(.13,.2,1.2,5);
const treeMat=mat(0x25424b),trunkMat=mat(0x574b43),dummy=new THREE.Object3D();
const trunks=new THREE.InstancedMesh(trunkGeo,trunkMat,520),crowns=new THREE.InstancedMesh(treeGeo,treeMat,520);
const treeObstacles=[];for(let i=0;i<520;i++){const z=Math.random()*3100+20,side=Math.random()<.5?-1:1,x=curve(z)+side*(12+Math.random()*75),scale=2.5+Math.random()*7;treeObstacles.push({x,z,r:Math.max(1.2,scale*.28)});dummy.position.set(x,scale*.18+roadY(z)-1,z);dummy.scale.set(scale*.24,scale*.43,scale*.24);dummy.rotation.set(0,Math.random()*6,0);dummy.updateMatrix();trunks.setMatrixAt(i,dummy.matrix);dummy.position.set(x,scale*.7+roadY(z)-1,z);dummy.scale.set(scale*.65,scale,scale*.65);dummy.updateMatrix();crowns.setMatrixAt(i,dummy.matrix);}
scene.add(trunks,crowns);
const posts=new THREE.InstancedMesh(new THREE.BoxGeometry(.12,.8,.12),white,180),markers=new THREE.InstancedMesh(new THREE.BoxGeometry(.13,.22,.14),red,180);
for(let i=0;i<90;i++){const z=i*34+15;for(let j=0;j<2;j++){const s=j===0?-1:1,x=curve(z)+s*7.8;dummy.position.set(x,roadY(z)+.4,z);dummy.rotation.set(0,0,0);dummy.scale.set(1,1,1);dummy.updateMatrix();posts.setMatrixAt(i*2+j,dummy.matrix);dummy.position.set(x,roadY(z)+.65,z);dummy.updateMatrix();markers.setMatrixAt(i*2+j,dummy.matrix);}}
scene.add(posts,markers);

function makeCar(){
 const car=new THREE.Group();
 const chassis=new THREE.Mesh(new THREE.BoxGeometry(1.9,.55,4.05),red);chassis.position.y=.92;car.add(chassis);
 const hood=new THREE.Mesh(new THREE.BoxGeometry(1.82,.22,1.25),white);hood.position.set(0,1.28,1.08);car.add(hood);
 const cabin=new THREE.Mesh(new THREE.BoxGeometry(1.55,.78,1.75),white);cabin.position.set(0,1.48,-.15);car.add(cabin);
 const windshield=new THREE.Mesh(new THREE.BoxGeometry(1.48,.57,.055),glass);windshield.position.set(0,1.53,.76);windshield.rotation.x=-.24;car.add(windshield);
 const rearGlass=new THREE.Mesh(new THREE.BoxGeometry(1.42,.52,.05),glass);rearGlass.position.set(0,1.55,-1.05);rearGlass.rotation.x=.25;car.add(rearGlass);
 for(const s of [-1,1]){const sideWin=new THREE.Mesh(new THREE.BoxGeometry(.04,.48,1.35),glass);sideWin.position.set(s*.79,1.53,-.12);car.add(sideWin);const mirror=new THREE.Mesh(new THREE.BoxGeometry(.22,.14,.24),black);mirror.position.set(s*1.03,1.43,.55);car.add(mirror);}
 const stripe=new THREE.Mesh(new THREE.BoxGeometry(.28,.025,1.15),red);stripe.position.set(0,1.405,1.05);car.add(stripe);
 const spoiler=new THREE.Mesh(new THREE.BoxGeometry(2.05,.1,.38),black);spoiler.position.set(0,1.65,-1.75);car.add(spoiler);
 for(const s of [-1,1]){const lampMesh=new THREE.Mesh(new THREE.BoxGeometry(.42,.18,.07),lamp);lampMesh.position.set(s*.58,1.08,2.06);car.add(lampMesh);const tail=new THREE.Mesh(new THREE.BoxGeometry(.4,.16,.07),red);tail.position.set(s*.62,1.03,-2.06);car.add(tail);}
 const wheels=[];
 for(const x of [-.98,.98])for(const z of [-1.32,1.32]){const pivot=new THREE.Group();pivot.position.set(x,.62,z);car.add(pivot);const tire=new THREE.Mesh(new THREE.CylinderGeometry(.43,.43,.28,14),rubber);tire.rotation.z=Math.PI/2;pivot.add(tire);const rim=new THREE.Mesh(new THREE.CylinderGeometry(.24,.24,.3,12),mat(0xaab7c0,.32,.7));rim.rotation.z=Math.PI/2;pivot.add(rim);wheels.push({pivot,tire,x,z});}
 car.userData.wheels=wheels;return car;
}
const player=makeCar();player.position.set(curve(0),roadY(0)+.08,5);player.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});scene.add(player);
const rivals=[];
for(let n=0;n<3;n++){const rival=makeCar();rival.scale.setScalar(.9);scene.add(rival);rivals.push({mesh:rival,z:55+n*36,phase:n*2.2,speed:30+n*3});}
const snowParticles=new THREE.BufferGeometry(),particlePositions=new Float32Array(650*3);for(let i=0;i<650;i++){particlePositions[i*3]=(Math.random()-.5)*90;particlePositions[i*3+1]=Math.random()*35;particlePositions[i*3+2]=Math.random()*120;}snowParticles.setAttribute('position',new THREE.BufferAttribute(particlePositions,3));const flakes=new THREE.Points(snowParticles,new THREE.PointsMaterial({color:0xffffff,size:.22,transparent:true,opacity:.8}));scene.add(flakes);

const state={z:5,speed:0,steer:0,throttle:0,brake:0,hand:false,elapsed:0,finished:false,started:false,offroad:0,collisionFlash:0};
const held={left:false,right:false,gas:false,brake:false,handbrake:false};
let selectedStage=0;
const stageCurves=[z=>Math.sin(z*.0025)*31+Math.sin(z*.0062)*8+Math.sin(z*.0008)*25,z=>Math.sin(z*.0034)*24+Math.sin(z*.008)*12,z=>Math.sin(z*.0017)*38+Math.sin(z*.0048)*15];
const baseCurve=curve;
function setStage(n){selectedStage=n;document.querySelectorAll('[data-stage]').forEach(b=>b.classList.toggle('selected',Number(b.dataset.stage)===n));}
function stageCurve(z){return stageCurves[selectedStage](z);}
document.querySelectorAll('[data-control]').forEach(btn=>{const key=btn.dataset.control;const down=e=>{e.preventDefault();held[key]=true;btn.classList.add('active');state.started=true;};const up=e=>{e.preventDefault();held[key]=false;btn.classList.remove('active');};btn.addEventListener('pointerdown',down);btn.addEventListener('pointerup',up);btn.addEventListener('pointercancel',up);btn.addEventListener('pointerleave',up);});
addEventListener('keydown',e=>{if(e.code==='ArrowLeft'||e.code==='KeyA')held.left=true;if(e.code==='ArrowRight'||e.code==='KeyD')held.right=true;if(e.code==='ArrowUp'||e.code==='KeyW')held.gas=true;if(e.code==='ArrowDown'||e.code==='KeyS')held.brake=true;if(e.code==='Space')held.handbrake=true;state.started=true;});
addEventListener('keyup',e=>{if(e.code==='ArrowLeft'||e.code==='KeyA')held.left=false;if(e.code==='ArrowRight'||e.code==='KeyD')held.right=false;if(e.code==='ArrowUp'||e.code==='KeyW')held.gas=false;if(e.code==='ArrowDown'||e.code==='KeyS')held.brake=false;if(e.code==='Space')held.handbrake=false;});
function reset(){state.z=5;state.speed=0;state.steer=0;state.elapsed=0;state.finished=false;state.started=false;player.position.set(curve(5),roadY(5)+.08,5);player.rotation.set(0,0,0);document.querySelector('#finish').classList.add('hidden');document.querySelector('#message').textContent='ГОТОВ К СТАРТУ';}
document.querySelector('#restart').onclick=()=>{reset();document.querySelector('#stage-menu').classList.remove('hidden');};document.querySelector('#again').onclick=()=>{reset();document.querySelector('#stage-menu').classList.remove('hidden');};
document.querySelectorAll('[data-stage]').forEach(b=>b.addEventListener('click',()=>setStage(Number(b.dataset.stage))));
document.querySelector('#start-race').onclick=()=>{document.querySelector('#stage-menu').classList.add('hidden');state.started=true;messageEl.textContent='ПОЕХАЛИ!';};
const speedEl=document.querySelector('#speed'),timeEl=document.querySelector('#time'),meterEl=document.querySelector('#meters'),progressEl=document.querySelector('#progress'),messageEl=document.querySelector('#message');
function fmt(t){const m=Math.floor(t/60),s=Math.floor(t%60),c=Math.floor((t%1)*100);return String(m).padStart(2,'0')+':'+String(s).padStart(2,'0')+'.'+String(c).padStart(2,'0');}
let last=performance.now();
function frame(now){requestAnimationFrame(frame);const dt=Math.min((now-last)/1000,.04);last=now;
 if(!state.finished){const steerInput=(held.left?1:0)-(held.right?1:0);state.steer=THREE.MathUtils.damp(state.steer,steerInput,5,dt);const accel=held.gas?27:0,brake=held.brake?42:0;state.speed+=accel*dt;state.speed-=brake*dt;state.speed-=state.speed*(state.speed>0?0.34:1.8)*dt;if(held.handbrake)state.speed-=17*dt;state.speed=THREE.MathUtils.clamp(state.speed,0,62);
  const kmh=Math.round(state.speed*3.6);const yaw=state.steer*(.25+state.speed*.012)*(held.handbrake?1.55:1);player.rotation.y=THREE.MathUtils.damp(player.rotation.y,-yaw*.55,4,dt);
  const lateral=state.steer*state.speed*(held.handbrake?1.1:.58);const targetX=curve(state.z);const x=player.position.x+lateral*dt;player.position.x=THREE.MathUtils.damp(x,targetX+state.steer*state.speed*.11,1.5,dt);state.z+=state.speed*dt;player.position.z=state.z;player.position.y=roadY(state.z)+.08+Math.sin(state.z*.06)*.025;
  state.offroad=Math.abs(player.position.x-curve(state.z));
  let hit=false;
  if(state.offroad>6.0){hit=true;player.position.x=curve(state.z)+Math.sign(player.position.x-curve(state.z))*6.0;}
  for(const ob of treeObstacles){if(Math.abs(ob.z-state.z)<ob.r+1.8 && Math.abs(ob.x-player.position.x)<ob.r+1.2){hit=true;break;}}
  for(let i=0;i<rivals.length;i++){const r=rivals[i];if(Math.abs(r.z-state.z)<3.2 && Math.abs(r.mesh.position.x-player.position.x)<2.2){hit=true;break;}}
  if(hit){state.speed=Math.max(0,state.speed-48*dt);state.collisionFlash=Math.min(1,state.collisionFlash+dt*5);messageEl.textContent='СТОЛКНОВЕНИЕ!';}
  else {state.collisionFlash=Math.max(0,state.collisionFlash-dt*2);messageEl.textContent=state.started?'ДЕРЖИ ТРАЕКТОРИЮ':'ВЫБЕРИ ЭТАП';}

  if(state.started)state.elapsed+=dt;
  for(let i=0;i<4;i++){const w=player.userData.wheels[i];w.pivot.rotation.y=(w.z>0)?-state.steer*.48:0;w.tire.rotation.x-=state.speed*dt*2.4;}
  rivals.forEach((r,i)=>{r.z+=r.speed*dt*.52;if(r.z>state.z+120)r.z=state.z-100-i*20;const rx=curve(r.z)+Math.sin(r.z*.015+r.phase)*3;r.mesh.position.set(rx,roadY(r.z)+.08,r.z);r.mesh.rotation.y=Math.atan2(curve(r.z+2)-curve(r.z-2),4);});
  if(state.z>=3000){state.finished=true;document.querySelector('#result').textContent='Время: '+fmt(state.elapsed)+' · Максимальная скорость: '+kmh+' км/ч';document.querySelector('#finish').classList.remove('hidden');}
  speedEl.textContent=String(kmh).padStart(3,'0');document.querySelector('#gear').textContent=String(Math.max(1,Math.min(6,Math.floor(kmh/32)+1)));timeEl.textContent=fmt(state.elapsed);meterEl.textContent=Math.min(3000,Math.floor(state.z))+' / 3000 м';progressEl.style.width=Math.min(100,state.z/30)+'%';
 }
 const lookZ=state.z+8;const cx=curve(state.z);const followOffset=new THREE.Vector3(0,5.1,-11.5);followOffset.applyAxisAngle(new THREE.Vector3(0,1,0),player.rotation.y);const desired=player.position.clone().add(followOffset);camera.position.lerp(desired,1-Math.exp(-4.5*dt));const lookTarget=player.position.clone().add(new THREE.Vector3(0,1.15,9).applyAxisAngle(new THREE.Vector3(0,1,0),player.rotation.y));camera.lookAt(lookTarget);
 flakes.position.set(player.position.x,player.position.y+5,player.position.z+20);const p=flakes.geometry.attributes.position;for(let i=0;i<p.count;i++){p.array[i*3+1]-=dt*7;if(p.array[i*3+1]<-2)p.array[i*3+1]=30;}p.needsUpdate=true;
 renderer.render(scene,camera);
}
requestAnimationFrame(frame);
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,1.25));});
