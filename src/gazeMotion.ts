import {clamp,spring} from './ggbondMotion';
/** Eyes acquire the cursor first; the head follows with a slower damped response. */
export class GazeMotion {
 enabled=true;eyeX=0;eyeY=0;headX=0;headY=0;
 private vx=0;private vy=0;private hx=0;private hy=0;
 update(dt:number,nx:number,ny:number,privacy=false){
  const valid=Number.isFinite(nx)&&Number.isFinite(ny),active=this.enabled&&!privacy&&valid;
  const x=active?clamp((nx-.5)*2,-1,1):0,y=active?clamp((ny-.5)*2,-1,1):0;
  [this.eyeX,this.vx]=spring(this.eyeX,this.vx,x,22,dt);[this.eyeY,this.vy]=spring(this.eyeY,this.vy,y,22,dt);
  [this.headX,this.hx]=spring(this.headX,this.hx,x,9,dt);[this.headY,this.hy]=spring(this.headY,this.hy,y,9,dt);
 }
 reset(){this.eyeX=this.eyeY=this.headX=this.headY=this.vx=this.vy=this.hx=this.hy=0;}
 snapshot(){return{enabled:this.enabled,eyeX:this.eyeX,eyeY:this.eyeY,headX:this.headX,headY:this.headY}}
}
