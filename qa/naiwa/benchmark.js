window.__perfDone=false;
(async()=>{
 const results=[],q=window.ggQA,canvas=document.querySelector('#pet');document.body.replaceChildren(canvas);document.body.style.cssText='margin:0;background:transparent';canvas.style.cssText='width:420px;height:440px;display:block';
 for(const kind of ['normal','laugh','think','kungfu','lounge']){
  await q.reset('65','viewer','naiwa');while(!q.reactionReady())await new Promise(r=>setTimeout(r,20));const e=q.engine();e.embedded=false;e.resize();q.autoReactions(false);q.resume();if(kind!=='normal')q.reaction(kind);
  const times=[],intervals=[];let draws=0,total=0,previous=0,frame=0;const draw=CanvasRenderingContext2D.prototype.drawImage,render=e.render;
  CanvasRenderingContext2D.prototype.drawImage=function(...args){draws++;return draw.apply(this,args)};
  e.render=function(){const start=performance.now();draws=0;render.call(e);times.push(performance.now()-start);total+=draws};
  await new Promise(resolve=>{function tick(t){if(previous)intervals.push(t-previous);previous=t;if(frame%15===0)e.onKeyDown([65,75,83,80][Math.floor(frame/15)%4],false);if(frame%15===10)e.onKeyUp([65,75,83,80][Math.floor(frame/15)%4]);if(++frame<190)requestAnimationFrame(tick);else resolve()}requestAnimationFrame(tick)});
  e.stop();CanvasRenderingContext2D.prototype.drawImage=draw;e.render=render;const f=intervals.slice(30).sort((a,b)=>a-b),r=times.slice(30).sort((a,b)=>a-b),mean=a=>a.reduce((x,y)=>x+y,0)/a.length;
  results.push({kind,width:canvas.width,height:canvas.height,fps:1000/mean(f),frameP95Ms:f[Math.floor(f.length*.95)],renderMedianMs:r[Math.floor(r.length*.5)],renderP95Ms:r[Math.floor(r.length*.95)],drawsPerFrame:total/times.length,active:q.snapshot().naiwa.pose?.kind??null});
 }
 window.__perfResults=results;window.__perfDone=true;
})().catch(e=>{window.__perfError=String(e);window.__perfDone=true});
