import kittyUrl from './assets/friends/hellokitty.png';
import naiwaUrl from './assets/friends/naiwa-v2.png';
import {clamp, mix, type Point, type ArmPose} from './ggbondMotion';
import {drawGpuMesh,makeMeshGrid,type MeshGrid} from './textureMesh';
import type {GazeMotion} from './gazeMotion';
export type FriendSkin = 'ggbond' | 'hellokitty' | 'naiwa';
type Side = 'left'|'right';
interface Profile {url:string; anchor:Point; scale:number; bottom:number; neck:number; headTop:number; eyes:Point[]; eyeRadius:number; arms:Record<Side,{polygon:Point[]; bones:Point[]}>}
const pts=(pairs:number[][]):Point[]=>pairs.map(([x,y])=>({x,y}));
const kittyLeft={polygon:pts([[438,750],[441,812],[402,898],[366,1014],[209,1014],[201,897],[317,811],[370,751]]),bones:pts([[412,790],[351,857],[300,924],[268,987]])};
const kittyRight={polygon:pts([[738,749],[800,754],[858,822],[955,908],[958,1010],[807,1013],[775,902],[737,815]]),bones:pts([[772,790],[827,857],[872,923],[900,986]])};
const frogLeft={polygon:pts([[360,370],[420,418],[365,500],[330,548],[280,610],[235,680],[244,736],[225,783],[163,792],[132,760],[132,703],[179,601],[248,510],[298,440]]),bones:pts([[399,423],[302,562],[208,688],[175,767]])};
const mirror=(v:Point)=>({x:1293-v.x,y:v.y});
export const friendProfiles:Record<Exclude<FriendSkin,'ggbond'>,Profile>={
 hellokitty:{url:kittyUrl,anchor:{x:595,y:1120},scale:.268,bottom:1145,neck:770,headTop:260,eyes:pts([[398,525],[788,525]]),eyeRadius:90,arms:{left:kittyLeft,right:kittyRight}},
 naiwa:{url:naiwaUrl,anchor:{x:646,y:980},scale:.285,bottom:1217,neck:410,headTop:110,eyes:pts([[545,178],[752,178]]),eyeRadius:50,arms:{left:frogLeft,right:{polygon:frogLeft.polygon.map(mirror),bones:frogLeft.bones.map(mirror)}}},
};
const smooth=(t:number)=>{t=clamp(t,0,1);return t*t*(3-2*t)};
export function triangle(ctx:CanvasRenderingContext2D,img:CanvasImageSource,s:Point[],d:Point[]){
 const [a,b,c]=s,[p,q,r]=d,det=(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);if(Math.abs(det)<1e-8)return;
 const aa=((q.x-p.x)*(c.y-a.y)-(r.x-p.x)*(b.y-a.y))/det,bb=((q.y-p.y)*(c.y-a.y)-(r.y-p.y)*(b.y-a.y))/det;
 const cc=((r.x-p.x)*(b.x-a.x)-(q.x-p.x)*(c.x-a.x))/det,dd=((r.y-p.y)*(b.x-a.x)-(q.y-p.y)*(c.x-a.x))/det;
 const center={x:(p.x+q.x+r.x)/3,y:(p.y+q.y+r.y)/3};ctx.save();ctx.beginPath();
 for(let i=0;i<3;i++){const v=d[i],dx=v.x-center.x,dy=v.y-center.y,n=Math.hypot(dx,dy)||1,x=v.x+dx/n*.18,y=v.y+dy/n*.18;i?ctx.lineTo(x,y):ctx.moveTo(x,y)}ctx.closePath();ctx.clip();ctx.transform(aa,bb,cc,dd,p.x-aa*a.x-cc*a.y,p.y-bb*a.x-dd*a.y);const iw=img instanceof HTMLImageElement?img.naturalWidth:(img as HTMLCanvasElement).width,ih=img instanceof HTMLImageElement?img.naturalHeight:(img as HTMLCanvasElement).height;
 const x=Math.max(0,Math.floor(Math.min(a.x,b.x,c.x))-1),y=Math.max(0,Math.floor(Math.min(a.y,b.y,c.y))-1),w=Math.min(iw,Math.ceil(Math.max(a.x,b.x,c.x))+1)-x,h=Math.min(ih,Math.ceil(Math.max(a.y,b.y,c.y))+1)-y;
 if(w>0&&h>0)ctx.drawImage(img,x,y,w,h,x,y,w,h);ctx.restore();
}
function mesh(ctx:CanvasRenderingContext2D,img:HTMLCanvasElement,topology:MeshGrid,deform:(v:Point)=>Point){
 const source=topology.source,target=source.map(deform);
 if(!drawGpuMesh(ctx,img,topology,target))for(let i=0;i<topology.indices.length;i+=3){const [a,b,c]=topology.indices.subarray(i,i+3);triangle(ctx,img,[source[a],source[b],source[c]],[target[a],target[b],target[c]])}
 return target;
}
const grid=(min:number,max:number,n:number)=>Array.from({length:n+1},(_,i)=>mix(min,max,i/n));
export class CompanionArt {
 readonly image=new Image();private body:HTMLCanvasElement|null=null;private arms:Partial<Record<Side,HTMLCanvasElement>>={};
 private attachedArms:Partial<Record<Side,HTMLCanvasElement>>={};
 private bodyGrid:MeshGrid|null=null;private armGrids:Partial<Record<Side,MeshGrid>>={};
 readonly profile:Profile;
 constructor(public id:Exclude<FriendSkin,'ggbond'>){this.profile=friendProfiles[id];this.image.src=this.profile.url;}
 get ready(){return this.image.complete&&this.image.naturalWidth>0;}
 point(p:Point,origin:Point,tilt:number){const sourceY=this.id==='naiwa'&&p.y>900?900+(p.y-900)*.35:p.y;const x=(p.x-this.profile.anchor.x)*this.profile.scale,y=(sourceY-this.profile.anchor.y)*this.profile.scale;return{x:origin.x+x*Math.cos(tilt)-y*Math.sin(tilt),y:origin.y+x*Math.sin(tilt)+y*Math.cos(tilt)}}
 shoulder(side:Side,origin:Point,tilt:number){return this.point(this.profile.arms[side].bones[0],origin,tilt)}
 private prepare(){
  if(this.body||!this.ready)return;
  const canvas=()=>{const c=document.createElement('canvas');c.width=this.image.naturalWidth;c.height=this.image.naturalHeight;return c};
  const path=(ctx:CanvasRenderingContext2D,poly:Point[])=>{ctx.beginPath();poly.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath()};
  this.body=canvas();const b=this.body.getContext('2d')!;b.drawImage(this.image,0,0);b.clearRect(0,this.profile.bottom,this.body.width,this.body.height);
  for(const side of ['left','right'] as const){const c=canvas(),ctx=c.getContext('2d')!,poly=this.profile.arms[side].polygon;path(ctx,poly);ctx.clip();ctx.drawImage(this.image,0,0);this.arms[side]=c;if(this.id==='hellokitty'){b.save();b.globalCompositeOperation='destination-out';path(b,poly);b.fill();b.restore()}}
  if(this.id==='naiwa'){
   const left=pts([[0,0],[0,340],[350,340],[385,405],[370,490],[353,566],[310,650],[290,738],[300,835],[0,835],[0,1217]]);
   b.save();b.globalCompositeOperation='destination-in';path(b,[...left,...left.map(v=>({x:1293-v.x,y:v.y})).reverse()]);b.fill();b.restore();
  }
 }
 drawBody(ctx:CanvasRenderingContext2D,origin:Point,tilt:number,gaze:GazeMotion){
  this.prepare();if(!this.body)return;const p=this.profile;
  if(!this.bodyGrid){const xs=[...new Set([...grid(0,this.body.width,14),...p.eyes.flatMap(e=>[-1,-.5,0,.5,1].map(t=>e.x+t*p.eyeRadius))])].sort((a,b)=>a-b);
  const ys=[...new Set([...grid(0,p.bottom,18),...p.eyes.flatMap(e=>[-1,-.5,0,.5,1].map(t=>e.y+t*p.eyeRadius))])].sort((a,b)=>a-b);
  this.bodyGrid=makeMeshGrid(xs,ys,this.body.width,this.body.height);}
  mesh(ctx,this.body,this.bodyGrid,v=>{
   const weight=smooth((p.neck-v.y)/(p.neck-p.headTop));const angle=gaze.headX*.035*weight;
   const x=v.x-p.anchor.x,y=v.y-p.neck;
   let dx=x*Math.cos(angle)-y*Math.sin(angle)-x+gaze.headX*19*weight,dy=x*Math.sin(angle)+y*Math.cos(angle)-y+gaze.headY*13*weight;
   for(const e of p.eyes){const radius=Math.hypot((v.x-e.x)/p.eyeRadius,(v.y-e.y)/p.eyeRadius),w=smooth(1-radius);dx+=gaze.eyeX*12*w;dy+=gaze.eyeY*8*w;}
   return this.point({x:v.x+dx,y:v.y+dy},origin,tilt);
  });
 }
 drawArm(ctx:CanvasRenderingContext2D,side:Side,pose:ArmPose,squash:number,origin:Point,tilt:number,anchorWeight=0){
  this.prepare();let img=this.arms[side];if(!img)return [];
  const p=this.profile,a=p.arms[side],src=a.bones,dst=[pose.shoulder,pose.elbow,pose.wrist,pose.tip];
  if(anchorWeight>.01){
   if(!this.attachedArms[side]){const c=document.createElement('canvas');c.width=img.width;c.height=img.height;const cx=c.getContext('2d')!;cx.drawImage(img,0,0);cx.globalCompositeOperation='destination-in';const gradient=cx.createLinearGradient(0,src[0].y-25,0,src[0].y+65);gradient.addColorStop(0,'rgba(255,255,255,0)');gradient.addColorStop(1,'white');cx.fillStyle=gradient;cx.fillRect(0,0,c.width,c.height);this.attachedArms[side]=c;}
   img=this.attachedArms[side]!;
  }
  function bone(v:Point,i:number){const s=src[i],e=src[i+1],d=dst[i],f=dst[i+1],dx=e.x-s.x,dy=e.y-s.y,len=Math.hypot(dx,dy),tx=f.x-d.x,ty=f.y-d.y,l=Math.max(.01,Math.hypot(tx,ty));const t=((v.x-s.x)*dx+(v.y-s.y)*dy)/(len*len),normal=(-(v.x-s.x)*dy+(v.y-s.y)*dx)/len*p.scale*(i===2?.82*(1+squash*.05):1);return{x:d.x+tx*t-ty/l*normal,y:d.y+ty*t+tx/l*normal}}
  const deform=(v:Point)=>{let i=0,t=0;if(v.y>src[1].y-50){i=1;t=smooth((v.y-src[1].y+50)/100)}if(v.y>src[2].y-35){i=2;t=smooth((v.y-src[2].y+35)/70)}const b=bone(v,Math.max(0,i-1)),c=bone(v,i);let rigid=this.point(v,origin,tilt);if(anchorWeight>0){const attached=bone(v,0);rigid={x:mix(rigid.x,attached.x,anchorWeight),y:mix(rigid.y,attached.y,anchorWeight)}}const blend=smooth((v.y-src[0].y+30)/60);return{x:mix(rigid.x,mix(b.x,c.x,t),blend),y:mix(rigid.y,mix(b.y,c.y,t),blend)}};
  const minX=Math.min(...a.polygon.map(v=>v.x)),maxX=Math.max(...a.polygon.map(v=>v.x)),minY=Math.min(...a.polygon.map(v=>v.y)),maxY=Math.max(...a.polygon.map(v=>v.y));
  const topology=this.armGrids[side]??(this.armGrids[side]=makeMeshGrid(grid(minX,maxX,8),grid(minY,maxY,16),img.width,img.height));
  return mesh(ctx,img,topology,deform);
 }
}
