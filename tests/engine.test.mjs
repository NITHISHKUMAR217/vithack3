import test from 'node:test';
import assert from 'node:assert/strict';
import {orchestrate,armyCheck,planUpgrades,validateObjects,readiness} from '../shared/engine.js';
import {buildPlaybook} from '../shared/playbooks.js';
const now=Date.parse('2026-12-04T12:00:00Z');
const iso=h=>new Date(now+h*3600000).toISOString();
const army={capacity:240,spellCapacity:10,confirmed:true,units:[{name:'Dragon',count:10,housing:20,unlocked:true},{name:'Balloon',count:8,housing:5,unlocked:true}],spells:[{name:'Rage',count:3,housing:2,unlocked:true},{name:'Freeze',count:4,housing:1,unlocked:true}]};
const objects=[['Town Hall',.5,.4],['Air Defense',.3,.2],['Inferno Tower',.7,.4]].map(([label,x,y],i)=>({id:String(i),label,x,y,status:'manual',confidence:1}));
const village={builders:1,resources:{gold:10_000_000,dark:300000,elixir:8_000_000},storage:{gold:12000000,dark:400000,elixir:12000000},wars:[{name:'CWL',start:iso(24),end:iso(72)}],upgrades:[]};
test('over-capacity and locked troops block both plans and all overlays',()=>{
  const bad=structuredClone(army);bad.units[0].count=20;bad.units[1].unlocked=false;
  const result=orchestrate({objects,army:bad,village});assert.equal(result.blocked,true);assert(result.plans.every(p=>p.markers.length===0));assert(result.events.some(e=>e.agent==='critic'&&e.status==='rejected'));assert.match(result.warnings.join(' '),/exceeds capacity/);
});
test('vision suggestions alone cannot satisfy the evidence gate',()=>{
  const result=orchestrate({objects:objects.map(o=>({...o,status:'vision',confidence:.99})),army,village});assert.equal(result.blocked,true);
});
test('sample coordinates cannot be reused on a real screenshot',()=>{
  assert.throws(()=>orchestrate({source:'image',objects:objects.map(o=>({...o,status:'sample'})),army,village}),/Sample annotations/);
});
test('review produces two conditional plans with markers inside the frame',()=>{
  const result=orchestrate({source:'image',objects,army,village,style:'air'});assert.equal(result.blocked,false);assert.equal(result.plans.length,2);
  for(const p of result.plans)for(const m of p.markers){assert(m.x>=0&&m.x<=1);assert(m.y>=0&&m.y<=1);}assert.equal(new Set(result.plans.map(p=>p.entry)).size,2);assert(!JSON.stringify(result).includes('winProbability'));
});
test('hero upgrade is deferred after CWL and non-hero work fills the gap',()=>{
  const v=structuredClone(village);v.upgrades=[{name:'Queen',kind:'hero',hours:168,cost:150000,resource:'dark',priority:10},{name:'Air Defense',kind:'building',hours:12,cost:5000000,resource:'gold',priority:8}];
  const result=planUpgrades(v,now);assert.equal(result.schedule[0].start,iso(72));assert.equal(result.schedule[1].start,iso(0));assert.equal(result.remaining.dark,150000);assert(result.warnings.some(w=>w.includes('deferred')));
});
test('overlapping war windows and builder reservations cannot overlap hero downtime',()=>{
  const v=structuredClone(village);v.wars.push({name:'War 2',start:iso(60),end:iso(100)});v.upgrades=[{name:'Queen',kind:'hero',hours:168,cost:100000,resource:'dark',priority:10},{name:'King',kind:'hero',hours:48,cost:100000,resource:'dark',priority:9}];
  const s=planUpgrades(v,now).schedule;assert.equal(s[0].start,iso(100));assert.equal(s[1].start,iso(268));
});
test('laboratory runs independently while busy builder waits',()=>{
  const v=structuredClone(village);v.builderAvailable=[iso(3)];v.upgrades=[{name:'Research',kind:'lab',hours:24,cost:4000000,resource:'elixir',priority:10},{name:'Defense',kind:'building',hours:24,cost:2000000,resource:'gold',priority:8}];
  const s=planUpgrades(v,now).schedule;assert.equal(s[0].start,iso(0));assert.equal(s[0].builder,'Laboratory');assert.equal(s[1].start,iso(3));
});
test('unknown resources, insufficient balance and storage caps prevent scheduling',()=>{
  const v=structuredClone(village);v.storage.gold=100;v.upgrades=[{name:'Defense',kind:'building',hours:10,cost:1000,resource:'gold',priority:9},{name:'Queen',kind:'hero',hours:10,cost:999999,resource:'dark',priority:8}];
  const r=planUpgrades(v,now);assert.equal(r.schedule.length,0);assert(r.warnings.some(w=>w.includes('storage')));assert(r.warnings.some(w=>w.includes('insufficient')));
});
test('invalid timing, coordinates and fractional troop counts are rejected',()=>{
  assert.throws(()=>planUpgrades({...village,wars:[{start:iso(5),end:iso(2)}]},now),/War dates/);
  assert.throws(()=>validateObjects([{label:'Town Hall',x:2,y:.5}]),/coordinates/);
  assert.throws(()=>armyCheck({...army,units:[{name:'Dragon',count:1.5,housing:20,unlocked:true}]}),/whole numbers/);
});
test('empty editable unit gives a validation issue without crashing the form',()=>{
  const r=armyCheck({...army,units:[{name:'',count:1,housing:1,unlocked:false}]});assert.equal(r.valid,false);assert(r.issues.some(x=>x.includes('Name every')));
});
test('readiness is transparent and cannot award unconfirmed army points',()=>{
  const v={heroesReady:true,spellsReady:true,castleReady:true,labReviewed:true,defenseReviewed:true};assert.equal(readiness(v,army).score,100);assert.equal(readiness(v,{...army,confirmed:false}).score,75);
});
test('playbook follows supplied troops and does not invent spells or heroes',()=>{
  const r=buildPlaybook(army,{},'air');assert.match(r.family,/Dragon/);assert.match(r.steps[1].text,/BOTH/);assert.match(r.steps[2].text,/Balloons target defenses/);assert.match(r.steps[3].text,/Rage/);assert.equal(r.hasHeroes,false);
  const noSpell=buildPlaybook({...army,spells:[]},{},'air');assert.equal(noSpell.hasSpell,false);assert(!noSpell.steps[3].text.includes('Freeze:'));
});
test('Lava and Balloon practice tactics address a marked enemy Queen',()=>{
  const a={...army,units:[{name:'Lava Hound',count:2,housing:30,level:2,unlocked:true},{name:'Balloon',count:26,housing:5,level:6,unlocked:true}],spells:[{name:'Haste',count:4,housing:1,unlocked:true}]};
  const r=buildPlaybook(a,{},'air','South',[{label:'Enemy Archer Queen'}]);
  assert.match(r.family,/Lava Hound/);assert.match(r.steps[2].text,/enemy Queen/);assert.match(r.steps[3].text,/Haste/);assert(r.risks.some(r=>r.includes('Enemy Archer Queen')));
});
