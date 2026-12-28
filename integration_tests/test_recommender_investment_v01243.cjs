const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),path=require('path');
const root=path.resolve(process.argv[2]||path.join(__dirname,'..')),E=require(path.join(root,'recommender_engine.js')),defaults=require(path.join(root,'assets/recommender_defaults.json')),ctx={window:{}};
for(const f of ['embedded_data','localization','encyclopedia_data','encyclopedia_sections'])vm.runInNewContext(fs.readFileSync(path.join(root,'assets',f+'.js'),'utf8'),ctx);
const w=ctx.window,C=E.buildCatalog(w.ParanoizeEmbedded.gameData,w.ParanoizeEncyclopediaData,w.ParanoizeEncyclopediaSections,w.ParanoizeLocalization);
const make=(squad,extra={})=>{const s={...structuredClone(defaults),squad,awakeningBudget:6,...extra};s.core=E.liveCore(s,C);return s;};
const near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' != '+b);
const first=['MinamiSwim','MeisaReg','NayuSwim','ReikaUni','RosaSwim','MinamiReg'],sleep=['YuiKendo','JiroReg','MinamiShip','YuiSwim','AliceReg','MinamiSwim'];
for(const [label,ids,former] of [['provided stun/poison lineup',first,[['MinamiReg','NayuMorning'],['MinamiReg','ReikaReg'],['RosaSwim','ErikaRegSR']]],['sleep regression',sleep,[['MinamiSwim','LionR'],['MinamiSwim','YinYangSR']]]]){
 const s=make(ids),base=E.teamScore(s,C),reference=E.swapReference(base),rank=E.rankSwaps(C,s);
 assert.equal(rank.evaluated,840);
 for(const [outgoing,incoming] of former){
  const after=E.teamScore({...s,squad:ids.map(id=>id===outgoing?incoming:id)},C,{},reference);
  assert(after.score<base.score, incoming+' should not be an improvement');
  assert.deepEqual(after.rolePressure,base.rolePressure);
  for(const row of after.coverage)if(Object.hasOwn(reference.targets,row.id))near(row.target,reference.targets[row.id]);
  for(const row of after.coverage){
   if(Object.hasOwn(reference.gates,row.id))assert.equal(row.active,reference.gates[row.id].active);
   const old=base.coverage.find(o=>o.id===row.id);
   if(old&&old.active===row.active&&Math.abs(old.amount-row.amount)<1e-9&&old.target===row.target&&old.strength===row.strength&&old.fraction===row.fraction)near(old.points,row.points);
  }
  console.log(label, outgoing,'->',incoming,(after.score-base.score).toFixed(3));
 }
 for(const row of rank.rows){
  const next=E.teamScore({...s,squad:ids.map((id,i)=>i===row.slot?row.id:id)},C,{},reference);
  near(row.delta,next.score-base.score);near(Object.values(row.components).reduce((a,b)=>a+b,0),row.delta);
  near(row.ruleChanges.reduce((n,r)=>n+r.delta,0),row.delta);
 }
 console.log(label,rank.rows.length,'improving swaps',rank.rows.slice(0,3).map(r=>[r.outgoing,r.id,r.delta.toFixed(3)]));
}
const five=make([...sleep.slice(0,5),null]),rank=E.rank(C,five);
assert(rank.slice(0,2).every(r=>r.hits.some(h=>h.ruleId==='role-sustain'&&h.weight>0)));
console.log('Five-person Sleep top three',rank.slice(0,3).map(r=>[C[r.id].name,r.score.toFixed(3)]));
// Same kit, varying rarity: raw skill evidence stays the same, damage scoring
// changes, while status and other support quality remain exactly unchanged.
const s=make(first),original=C.ReikaUni;
for(const rarity of ['SSR','SR','R']){
 const id='test'+rarity,c={...original,id,rarity};C[id]=c;
 const f=E.frameFor(s,C,[id]);const scale=rarity==='SSR'?1:rarity==='SR'?.4:.2;
 near(f.quality(id,'poison_eater'),E.capabilityAssessment(c,'poison_eater',s).quality*scale);
 near(f.quality(id,'poison'),E.capabilityAssessment(c,'poison',s).quality);
}
const hit=(ids,rule)=>E.teamScore(make(ids),C).hits.filter(h=>h.ruleId===rule).reduce((n,h)=>n+h.weight,0);
// Use real carry kits but controlled colors to verify marginal priorities.
for(const [id,color] of [['carryA','Fire'],['carryB','Water'],['carryC','Earth']])C[id]={...C.MinamiSwim,id,element:color};
for(const [id,color] of [['supportA','Fire'],['supportB','Water'],['supportC','Earth']])C[id]={...C.YuiSwim,id,element:color};
near(hit(['carryA','supportA'],'color-diversity'),0);
near(hit(['carryA','supportB'],'color-diversity'),1.05);
near(hit(['carryA','carryB'],'carry-color-diversity'),1.95);
near(hit(['carryA','carryB','carryC'],'carry-color-diversity'),2.025);
near(hit(['carryA','supportB','supportC'],'color-diversity'),1.20);
near(hit(['carryA','supportB','supportC'],'carry-color-diversity'),0);
near(hit(['supportC','supportB','carryA'],'color-diversity'),1.20);
const solo=['supportA','supportB','supportC','BearAltR'];
assert(hit(solo,'polanche-sweep')>0);
const wide=['carryA','testSSR','carryC','BearAltR'];
assert(hit(wide,'polanche-sweep')<hit(solo,'polanche-sweep'));
near(hit(['supportA','LionR'],'bomb-entry'),0);
assert(hit(['AliceReg','LionR'],'bomb-entry')>0);
assert(hit(['AliceReg','LionR','YinYangSR'],'bomb-entry')<=2);
near(hit(['AliceReg','LionR','YinYangSR'],'bomb-overlap'),-1.5);
const entry=E.teamScore(make(['AliceReg','LionR','YinYangSR']),C).entryPlan;
assert.equal(entry.capacity,2);assert.equal(entry.selected.length,1);
for(const budget of [0,2]){
 const st=make(first,{awakeningBudget:budget}),before=E.teamScore(st,C),after=E.teamScore({...st,squad:first.map((id,i)=>i===5?'NayuMorning':id)},C,{},E.swapReference(before));
 assert.equal(before.awakeningPlan.selected.length,budget);assert.equal(after.awakeningPlan.selected.length,budget);
 assert.deepEqual(before.rolePressure,after.rolePressure);
}
const worker={self:{postMessage:r=>{worker.response=r;}}};
worker.importScripts=()=>{vm.runInNewContext(fs.readFileSync(path.join(root,'recommender_engine.js'),'utf8'),worker);worker.self.ParanoizeRecommender=worker.ParanoizeRecommender;};
vm.runInNewContext(fs.readFileSync(path.join(root,'recommender_worker.js'),'utf8'),worker);
worker.self.onmessage({data:{catalog:C}});
worker.self.onmessage({data:{key:'qa',state:five,full:false,filter:{}}});
assert.equal(worker.response.key,'qa');assert.equal(worker.response.result[0].id,rank[0].id);
console.log('PASS: fixed role prices and targets, rarity, support preservation, color saturation, bomb/entry accounting, Polanche gap sensitivity',root);
