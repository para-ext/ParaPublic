const assert=require('node:assert/strict'),path=require('node:path');
const root=path.resolve(process.argv[2]||path.join(__dirname,'..')),load=f=>require(path.join(root,f));
const api=load('upgrade_cost.js'),charts=load('upgrade_analytics.js'),db=load('assets/game_data.json'),data=load('assets/upgrade_cost_data.json');
const id='MinamiSwim',labels={C:'Potential Tonic C',B:'Potential Tonic B',A:'Potential Tonic A',S:'S-tier training'};
assert.equal(api.potentialTonic(2099,10000,'balanced'),'C');assert.equal(api.potentialTonic(2100,10000,'balanced'),'B');assert.equal(api.potentialTonic(4800,10000,'balanced'),'A');
assert.equal(api.potentialTonic(2500,10000,'secondary'),null);assert.equal(api.potentialTonic(5500,10000,'hypercarry'),'A');assert.equal(api.potentialTonic(6000,10000,'blueSaver'),'A');
let cases=0;
for(const leader of [1,60,61,95,120,200]){
 const max=api.maxPotential(db,id,leader);
 for(const [startPct,endPct] of [[0,0],[0,15],[0,25],[0,60],[0,70],[24,65],[60,70],[25,100]])for(const method of ['mixed','balanced','secondary','hypercarry','blueSaver','C','B','A','S']){
  const start=Math.round(max*startPct/100),end=Math.round(max*endPct/100),r=api.potential(db,data,id,leader,start,end,method);
  const t=charts.potentialCurves(db,api,{id,leader,start,end,method},5,25);
  assert.equal(t.attempts,r.potential.attempts);assert.equal(t.achieved,r.potential.achieved);
  const sums={};for(const b of t.policy)for(const [k,v] of Object.entries(b.values))sums[k]=(sums[k]||0)+v;
  for(const key of ['C','B','A','S'])for(const [res,quantity] of Object.entries(data.potentialTrainingCosts[key]))assert.equal((sums[labels[key]]||0)*quantity,r.totals[res]||0,method+' '+res);
  if(method==='secondary'){assert(!r.totals.PotentialDrinkA);if(startPct>=25)assert.equal(t.attempts,0);if(startPct<25&&endPct>25)assert(!r.potential.complete);}
  assert(t.cap.some(x=>x.x===60));assert.deepEqual(t.efficiency.map(x=>x.markers.length),[8,7,4]);cases++;
 }
}
console.log('PASS:',cases,'training-policy/chart reconciliations, 6 leader levels, boundaries and incomplete training.');
