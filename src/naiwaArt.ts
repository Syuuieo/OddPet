import laughUrl from './assets/naiwa-reactions/laugh-body.png';
import thinkUrl from './assets/naiwa-reactions/think-body.png';
import kungfuUrl from './assets/naiwa-reactions/kungfu-body.png';
import loungeUrl from './assets/naiwa-reactions/lounge-body.png';
import {clamp,type Point} from './ggbondMotion';
import {drawGpuMesh,makeMeshGrid,type MeshGrid} from './textureMesh';
import {triangle} from './companionArt';
import type {NaiwaPose,NaiwaReaction} from './naiwaMotion';
import type {GazeMotion} from './gazeMotion';

interface Profile {url:string; bounds:[number,number,number,number]; eyes:Point[]; width:number; height:number; shoulders:Point[]; hands:Point[]}
const profiles:Record<NaiwaReaction,Profile>={
 laugh:{url:laughUrl,bounds:[238,70,991,1279],eyes:[],width:246,height:300,shoulders:[{x:.14,y:.43},{x:.81,y:.44}],hands:[{x:.35,y:.61},{x:.57,y:.61}]},
 think:{url:thinkUrl,bounds:[225,65,961,1265],eyes:[{x:.23,y:.119},{x:.47,y:.079}],width:230,height:300,shoulders:[{x:.19,y:.40},{x:.80,y:.40}],hands:[{x:.31,y:.215},{x:.58,y:.59}]},
 kungfu:{url:kungfuUrl,bounds:[105,99,1046,1202],eyes:[{x:.455,y:.097},{x:.624,y:.076}],width:292,height:290,shoulders:[{x:.23,y:.40},{x:.70,y:.40}],hands:[{x:.42,y:.50},{x:1.03,y:.23}]},
 lounge:{url:loungeUrl,bounds:[157,95,1557,875],eyes:[{x:.692,y:.197},{x:.829,y:.137}],width:300,height:212,shoulders:[{x:.71,y:.39},{x:.92,y:.44}],hands:[{x:.79,y:-.025},{x:.67,y:.83}]},
};
const smooth=(x:number)=>{x=clamp(x,0,1);return x*x*(3-2*x)};
const gauss=(x:number,y:number,cx:number,cy:number,rx:number,ry:number)=>Math.exp(-2*(((x-cx)/rx)**2+((y-cy)/ry)**2));
function rotate(p:Point,c:Point,a:number,w:number){const x=p.x-c.x,y=p.y-c.y,co=Math.cos(a),si=Math.sin(a);return{x:p.x+(x*co-y*si-x)*w,y:p.y+(x*si+y*co-y)*w};}

/** Local mesh motion: jaw/belly, head/eyes, a palm strike, and a raised-leg arc.
 * All vertices share the same continuous deformation, so limb roots stay attached. */
export function deformNaiwa(kind:NaiwaReaction,p:Point,t:number,eyes:Point[]=profiles[kind].eyes,gaze?:GazeMotion):Point{
  let {x,y}=p;const u=x,v=y;
  const breath=Math.sin(t*2.1)*.006;
  x+=(u-.5)*breath*gauss(u,v,.5,.62,.62,.4);
  if(kind==='laugh'){
    const pulse=Math.sin(t*Math.PI*6.2),upper=(1-clamp(v,0,1))**1.4;
    y+=pulse*.022*upper;x+=Math.sin(t*9.5)*.011*upper;
    const belly=gauss(u,v,.5,.62,.52,.26);x+=(u-.5)*pulse*.075*belly;
    y+=pulse*.012*gauss(u,v,.4,.59,.42,.2);
    // The lower jaw opens and relaxes independently of the shoulder shake.
    y+=(v-.20)*(.24*Math.sin(t*19.5))*gauss(u,v,.28,.235,.29,.15);
  }else if(kind==='think'){
    const head=smooth((.46-v)/.30),angle=Math.sin(t*1.7)*.055;
    ({x,y}=rotate({x,y},{x:.49,y:.39},angle,head));
    const finger=gauss(u,v,.28,.25,.15,.15);x+=Math.sin(t*4)*.008*finger;y+=Math.cos(t*4)*.006*finger;
    x+=Math.sin(t*1.25)*.012*(1-clamp(v,0,1));
  }else if(kind==='kungfu'){
    const cycle=(t%1.35)/1.35;
    const strike=cycle<.24?-smooth(cycle/.24)*.025:cycle<.42?-.025+smooth((cycle-.24)/.18)*.090:.065*(1-smooth((cycle-.42)/.58));
    const arm=smooth((u-.57)/.36)*smooth((.57-v)/.30);
    x+=strike*arm;y-=strike*.30*arm;
    y+=Math.sin(t*Math.PI/1.35)**2*.018*(1-clamp(v,0,1));
    x-=strike*.16*smooth((.8-v)/.6);
  }else{
    // Pivot the raised leg around the hip while the supporting elbow stays planted.
    const leg=smooth((.52-u)/.29)*smooth((.67-v)/.30);
    ({x,y}=rotate({x,y},{x:.48,y:.58},Math.sin(t*2.6)*.075,leg));
    const head=smooth((u-.60)/.25)*smooth((.58-v)/.38);
    ({x,y}=rotate({x,y},{x:.79,y:.59},Math.sin(t*1.8)*.025,head));
    y+=Math.sin(t*2.1)*.008*gauss(u,v,.57,.61,.32,.25);
  }
  if(kind!=='laugh'){
    const blink=Math.max(0,1-Math.abs((t%3.1)-1.55)/.11);
    for(const e of eyes){
      const w=gauss(u,v,e.x,e.y,.058,.055);
      x+=(gaze?.eyeX??0)*.012*w;
      y+=(gaze?.eyeY??0)*.008*w;
      y-=(v-e.y)*blink*.90*w;
    }
  }
  const head=kind==='lounge'?smooth((u-.60)/.25)*smooth((.52-v)/.30):smooth((.44-v)/.30);
  x+=(gaze?.headX??0)*.013*head;y+=(gaze?.headY??0)*.010*head;
  return{x,y};
}

export class NaiwaArt {
  gaze?:GazeMotion;
  private images:Record<NaiwaReaction,HTMLImageElement>;
  private grids:Partial<Record<NaiwaReaction,MeshGrid>>={};
  constructor(){this.images=Object.fromEntries(Object.entries(profiles).map(([k,p])=>{const i=new Image();i.src=p.url;return[k,i]})) as Record<NaiwaReaction,HTMLImageElement>;}
  ready(kind:NaiwaReaction){const i=this.images[kind];return i.complete&&i.naturalWidth>0;}
  get allReady(){return Object.keys(profiles).every(k=>this.ready(k as NaiwaReaction));}
  private dimensions(kind:NaiwaReaction){const p=profiles[kind],[x0,y0,x1,y1]=p.bounds,scale=Math.min(p.width/(x1-x0),p.height/(y1-y0));return{w:(x1-x0)*scale,h:(y1-y0)*scale};}
  point(pose:NaiwaPose,centerX:number,logicalW:number,p:Point){
    const bottom=pose.kind==='lounge'?347:380;
    const {w,h}=this.dimensions(pose.kind),center=clamp(centerX,w/2+18,logicalW-w/2-18);
    const q=deformNaiwa(pose.kind,p,pose.age,profiles[pose.kind].eyes,this.gaze);
    return{x:center+(q.x-.5)*w,y:bottom+(q.y-1)*h+(1-pose.alpha)*9};
  }
  shoulder(pose:NaiwaPose,side:'left'|'right',centerX:number,logicalW:number){return this.point(pose,centerX,logicalW,profiles[pose.kind].shoulders[side==='left'?0:1]);}
  hand(pose:NaiwaPose,side:'left'|'right',centerX:number,logicalW:number){return this.point(pose,centerX,logicalW,profiles[pose.kind].hands[side==='left'?0:1]);}
  draw(ctx:CanvasRenderingContext2D,pose:NaiwaPose,centerX:number,logicalW:number){
    if(!this.ready(pose.kind)||pose.alpha<=.001)return;
    const p=profiles[pose.kind],im=this.images[pose.kind],[x0,y0,x1,y1]=p.bounds,bw=x1-x0,bh=y1-y0;
    let grid=this.grids[pose.kind];
    if(!grid){
      const xs=[...new Set([...Array.from({length:25},(_,i)=>i/24*im.naturalWidth),...p.eyes.flatMap(e=>[-1,-.5,0,.5,1].map(d=>x0+(e.x+d*.065)*bw))])].sort((a,b)=>a-b);
      const ys=[...new Set([...Array.from({length:29},(_,i)=>i/28*im.naturalHeight),...p.eyes.flatMap(e=>[-1,-.5,0,.5,1].map(d=>y0+(e.y+d*.058)*bh))])].sort((a,b)=>a-b);
      grid=this.grids[pose.kind]=makeMeshGrid(xs,ys,im.naturalWidth,im.naturalHeight);
    }
    const target=grid.source.map(v=>this.point(pose,centerX,logicalW,{x:(v.x-x0)/bw,y:(v.y-y0)/bh}));
    ctx.save();ctx.globalAlpha*=pose.alpha;
    if(!drawGpuMesh(ctx,im,grid,target)){
      // Software fallback is bounded: one textured pose, no per-frame image decoding.
      for(let i=0;i<grid.indices.length;i+=3){const [a,b,c]=grid.indices.subarray(i,i+3);triangle(ctx,im,[grid.source[a],grid.source[b],grid.source[c]],[target[a],target[b],target[c]])}
    }
    ctx.restore();
  }
}
