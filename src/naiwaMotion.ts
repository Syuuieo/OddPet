import {clamp} from './ggbondMotion';

export const NAIWA_REACTIONS = ['laugh', 'think', 'kungfu', 'lounge'] as const;
export type NaiwaReaction = typeof NAIWA_REACTIONS[number];
export const NAIWA_LABELS: Record<NaiwaReaction,string> = {
  laugh: '边敲边笑', think: '托腮思考', kungfu: '功夫打字', lounge: '妖娆打字',
};
type Source = 'combo'|'idle'|'manual';
interface Request {kind:NaiwaReaction; source:Source; at:number; expires:number}
interface Playing extends Request {started:number; end:number; cancelled:number|null}
export interface NaiwaPose {kind:NaiwaReaction; age:number; alpha:number; source:Source}
const durations:Record<NaiwaReaction,number>={laugh:4200,think:4600,kungfu:3600,lounge:4800};
const smooth=(x:number)=>{x=clamp(x,0,1);return x*x*(3-2*x)};

/** Expressions continue during input; live hand IK remains independent of the body. */
export class NaiwaMotion {
  enabled=true;
  private previousEnabled=true;
  private active:Playing|null=null;
  private queued:Request|null=null;
  private lastInput=0;
  private nextIdle=8000;
  private idleCount=0;

  reset(now:number){this.active=null;this.queued=null;this.lastInput=now;this.nextIdle=now+8000;this.idleCount=0;}
  activity(now:number){
    this.lastInput=now;this.nextIdle=now+8000;
  }
  request(kind:NaiwaReaction,now:number,source:Source='manual'){
    if(!NAIWA_REACTIONS.includes(kind)||(!this.enabled&&source!=='manual'))return false;
    // Keep only the newest milestone rather than playing a backlog after typing.
    this.queued={kind,source,at:now,expires:now+(source==='manual'?5000:6500)};
    if(this.active&&source==='manual'&&this.active.cancelled===null)this.active.cancelled=now;
    return true;
  }
  milestone(count:number,now:number){
    const kind:NaiwaReaction|undefined=count===10?'laugh':count===30?'kungfu':count===60?'lounge':count>=100&&count%100===0?(count%300===0?'lounge':count%200===0?'kungfu':'laugh'):undefined;
    if(kind)this.request(kind,now,'combo');
  }
  stop(now:number){this.queued=null;this.nextIdle=now+20000;if(this.active&&this.active.cancelled===null)this.active.cancelled=now;}
  update(now:number,busy:boolean,privacy:boolean):NaiwaPose|null{
    if(privacy){this.reset(now);return null;}
    if(this.enabled!==this.previousEnabled){
      this.previousEnabled=this.enabled;this.nextIdle=now+8000;
      if(!this.enabled){if(this.queued?.source!=='manual')this.queued=null;if(this.active?.source!=='manual'&&this.active&&this.active.cancelled===null)this.active.cancelled=now;}
    }
    if(busy)this.activity(now);
    if(this.queued&&now>this.queued.expires)this.queued=null;
    if(this.active&&(now>=this.active.end||(this.active.cancelled!==null&&now-this.active.cancelled>=120))){
      this.active=null;this.nextIdle=Math.max(this.nextIdle,now+22000);
    }
    if(!this.active){
      if(this.queued){const q=this.queued;this.queued=null;this.active={...q,started:now,end:now+durations[q.kind],cancelled:null};}
      else if(this.enabled&&!busy&&now-this.lastInput>=300&&now>=this.nextIdle){
        const kind:NaiwaReaction=this.idleCount++%3===2?'lounge':'think';
        this.active={kind,source:'idle',at:now,expires:now+durations[kind],started:now,end:now+durations[kind],cancelled:null};
      }
    }
    const a=this.active;if(!a)return null;
    const fade=a.cancelled===null?1:smooth(1-(now-a.cancelled)/120);
    return {kind:a.kind,source:a.source,age:Math.max(0,(now-a.started)/1000),alpha:smooth((now-a.started)/240)*smooth((a.end-now)/260)*fade};
  }
  snapshot(){return {enabled:this.enabled,active:this.active?.kind??null,queued:this.queued?.kind??null,nextIdle:this.nextIdle};}
}
