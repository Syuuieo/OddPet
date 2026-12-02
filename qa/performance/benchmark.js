window.__perfDone=false;
(async()=>{
 const results=[];const canvas=document.querySelector('#pet');document.body.replaceChildren(canvas);document.body.style.cssText='margin:0;background:transparent';canvas.style.cssText='width:420px;height:440px;display:block';
 for(const skin of ['original','ggbond','hellokitty','naiwa']){
  await window.ggQA.reset('65','viewer',skin==='original'?'ggbond':skin);const e=window.ggQA.engine();e.embedded=false;e.resize();
  if(skin==='original')e.ggbond.renderBody=function(ctx){ctx.save();ctx.translate(this.bodyX,this.bodyY);ctx.rotate(this.tilt);ctx.drawImage(this.images.idle,-744*.285,-1000*.285,1448*.285,1086*.285);ctx.restore()};
  const times=[],intervals=[];let draws=0,totalDraws=0;
  const draw=CanvasRenderingContext2D.prototype.drawImage,render=e.render;
  CanvasRenderingContext2D.prototype.drawImage=function(...args){draws++;return draw.apply(this,args)};
  e.render=function(){const t=performance.now();draws=0;render.call(e);times.push(performance.now()-t);totalDraws+=draws};
  window.ggQA.resume();let previous=0;
  await new Promise(resolve=>{let frame=0;function tick(t){if(previous)intervals.push(t-previous);previous=t;e.onGlobalMouseMove(.5+.45*Math.sin(t*.003),.5+.45*Math.cos(t*.002));if(frame%6===0)e.onKeyDown([65,75,80,32][Math.floor(frame/6)%4],false);if(frame%6===3)e.onKeyUp([65,75,80,32][Math.floor(frame/6)%4]);if(++frame<36)requestAnimationFrame(tick);else resolve()}requestAnimationFrame(tick)});
  e.stop();CanvasRenderingContext2D.prototype.drawImage=draw;e.render=render;
  const samples=intervals.slice(8).sort((a,b)=>a-b),renderSamples=times.slice(8).sort((a,b)=>a-b),mean=a=>a.reduce((x,y)=>x+y,0)/a.length;
  results.push({skin,width:canvas.width,height:canvas.height,fps:1000/mean(samples),frameMedianMs:samples[Math.floor(samples.length*.5)],frameP95Ms:samples[Math.floor(samples.length*.95)],renderMedianMs:renderSamples[Math.floor(renderSamples.length*.5)],renderP95Ms:renderSamples[Math.floor(renderSamples.length*.95)],drawsPerFrame:totalDraws/times.length,samples:samples.length});
 }
 window.__perfResults=results;window.__perfDone=true;
})().catch(error=>{window.__perfError=String(error);window.__perfDone=true});
