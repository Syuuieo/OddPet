import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';
const compile=name=>ts.transpileModule(fs.readFileSync(new URL('../src/'+name,import.meta.url),'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;
const url=js=>'data:text/javascript;base64,'+Buffer.from(js).toString('base64');
const motionURL=url(compile('ggbondMotion.ts'));
const {NaiwaMotion}=await import(url(compile('naiwaMotion.ts').replace("'./ggbondMotion'",JSON.stringify(motionURL))));
const {HandMotion}=await import(motionURL);

test('continuous keys and mouse activity do not restart or cancel any expression',()=>{
 for(const kind of ['laugh','think','kungfu','lounge']){
  const m=new NaiwaMotion();m.reset(0);m.request(kind,0);m.update(0,true,false);
  for(let t=16;t<=3000;t+=16){m.activity(t);const p=m.update(t,true,false);assert.equal(p.kind,kind);assert.equal(p.age,t/1000);if(t>=240)assert.equal(p.alpha,1);}
 }
});
test('combo starts during typing; rapid milestones retain only the latest pending action',()=>{
 const m=new NaiwaMotion();m.reset(0);m.milestone(10,50);assert.equal(m.update(50,true,false).kind,'laugh');
 m.milestone(30,1000);m.milestone(60,2000);assert.equal(m.snapshot().queued,'lounge');
 assert.equal(m.update(4251,true,false).kind,'lounge');assert.equal(m.snapshot().queued,null);
});
test('manual switch has a bounded fade; stopping and privacy clear queued actions',()=>{
 const m=new NaiwaMotion();m.request('laugh',0);m.update(0,false,false);m.request('think',600);
 assert.equal(m.update(660,true,false).kind,'laugh');assert.equal(m.update(721,true,false).kind,'think');
 m.request('kungfu',800);m.stop(810);assert.equal(m.update(940,true,false),null);
 m.request('lounge',950);m.update(950,true,false);assert.equal(m.update(1000,true,true),null);assert.equal(m.snapshot().queued,null);
});
test('automatic toggle blocks automatic poses, preserves manual controls and idle timing',()=>{
 const m=new NaiwaMotion();m.reset(0);m.enabled=false;m.update(10,false,false);m.milestone(10,20);assert.equal(m.update(20000,false,false),null);
 m.request('laugh',20010);assert.equal(m.update(20010,true,false).kind,'laugh');
 m.reset(21000);m.enabled=true;m.update(21000,false,false);assert.equal(m.update(28999,false,false),null);assert.equal(m.update(29000,false,false).kind,'think');
});
test('kungfu raises travel arc without compromising the key contact or retarget continuity',()=>{
 const a=new HandMotion('right',{x:100,y:300}),b=new HandMotion('right',{x:100,y:300});b.keyStyle='kungfu';
 for(const h of [a,b])h.key(80,{x:280,y:360},0);
 assert.ok(b.travel.lift>a.travel.lift);assert.equal(a.travel.duration,b.travel.duration);
 for(const h of [a,b]){h.update(.05,50,h.target,'key');const p={...h.pos};h.key(65,{x:130,y:350},50);assert.deepEqual(h.pos,p);h.update(.2,300,h.target,'key');assert.deepEqual(h.pos,{x:130,y:350});}
});
