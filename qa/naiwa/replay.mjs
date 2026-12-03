// Real renderer replay; input is simulated, not a recording of the user's keyboard.
import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright-core');
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true});
const page=await browser.newPage({viewport:{width:540,height:456},deviceScaleFactor:2});
const errors=[];page.on('pageerror',e=>errors.push(String(e)));
await page.goto(process.env.PREVIEW_URL||'http://127.0.0.1:1421/ggbond-preview.html');
await page.waitForFunction(()=>window.ggQA?.ready()&&window.ggQA.reactionReady());
const checks=[];
for(const layout of ['65','108'])for(const orientation of ['viewer','cat'])for(const kind of ['laugh','think','kungfu','lounge']){
 const result=await page.evaluate(async({layout,orientation,kind})=>{
  const q=window.ggQA;await q.reset(layout,orientation,'naiwa');while(!q.reactionReady())await new Promise(r=>setTimeout(r,10));q.autoReactions(false);q.reaction(kind);q.step(400);const contacts=[];
  for(const vk of [65,80,32,13,81]){q.key(vk);q.step(220);const s=q.snapshot(),h=[s.left,s.right].find(h=>h.vk===vk&&h.mode==='key'),p=q.keyPoint(vk);contacts.push({vk,error:h?Math.hypot(h.position.x-p.x,h.position.y-p.y):Infinity,pose:s.naiwa.pose?.kind,oneHand:['think','lounge'].includes(kind)?s.right.vk===vk:true});q.key(vk,false);q.step(20)}
  q.mouse(.1,.8);q.button('left',true);q.key(75);q.step(230);const both=q.snapshot();q.privacy(true);q.step(20);const privateState=q.snapshot();
  q.privacy(false);q.reaction(kind);q.step(300);q.engine().setCatAppearance('hellokitty');q.step(20);const switched=q.snapshot();
  return{layout,orientation,kind,contacts,both:{left:both.left.mode,right:both.right.mode,pose:both.naiwa.pose?.kind},privacy:privateState.naiwa.pose===null,skinReset:switched.naiwa.active===null};
 },{layout,orientation,kind});
 for(const c of result.contacts){assert.ok(c.error<.01,JSON.stringify(result));assert.equal(c.pose,kind);assert.equal(c.oneHand,true)}
 assert.deepEqual(result.both,{left:'mouse',right:'key',pose:kind});assert.ok(result.privacy&&result.skinReset);checks.push(result);
}
assert.deepEqual(errors,[]);
await fs.writeFile('qa/naiwa/interaction-checks.json',JSON.stringify({checks,errors},null,2)+'\n');
console.log(`PASS: ${checks.length} pose/layout combinations, ${checks.length*5} key contacts, concurrent mouse, privacy and skin reset`);
const out=process.env.REPLAY_OUT;if(out){
 await page.setViewportSize({width:420,height:440});
 await page.evaluate(()=>{const c=document.querySelector('#pet');document.body.replaceChildren(c);document.body.style.cssText='margin:0;background:#faf7f0';c.style.cssText='display:block;width:420px;height:440px'});
 for(const kind of ['laugh','think','kungfu','lounge']){
  await fs.mkdir(path.join(out,kind),{recursive:true});
  await page.evaluate(async kind=>{const q=window.ggQA;await q.reset('65','viewer','naiwa');while(!q.reactionReady())await new Promise(r=>setTimeout(r,10));q.engine().embedded=false;q.engine().resize();q.autoReactions(false);q.reaction(kind);},kind);
  for(let frame=0;frame<144;frame++){
   await page.evaluate(frame=>{const q=window.ggQA,keys=[65,75,83,80,68,76,32,13],i=Math.floor(frame/6)%keys.length;if(frame%6===0)q.key(keys[i]);if(frame%6===4)q.key(keys[i],false);q.step(1000/24)},frame);
   await page.screenshot({path:path.join(out,kind,String(frame).padStart(4,'0')+'.png')});
   if(frame===30){const png=await page.evaluate(()=>window.ggQA.png());await fs.writeFile(path.join(out,kind+'-transparent.png'),Buffer.from(png.split(',')[1],'base64'));}
  }
  console.log('Recorded '+kind);
 }
}
await browser.close();
