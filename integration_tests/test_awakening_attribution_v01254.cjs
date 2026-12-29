const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),path=require('path');
const root=path.resolve(process.argv[2]||path.join(__dirname,'..')),w={},ctx={window:w,console},read=f=>fs.readFileSync(path.join(root,f),'utf8');
for(const f of ['embedded_data','localization','encyclopedia_data','encyclopedia_sections','attack_roles','skill_intelligence','chest_reference'])vm.runInNewContext(read('assets/'+f+'.js'),ctx);
const E=require(path.join(root,'recommender_engine.js')),P=require(path.join(root,'recommender_preview.js')),X=require(path.join(root,'recommender_explain.js')),C=E.buildCatalog(w.ParanoizeEmbedded.gameData,w.ParanoizeEncyclopediaData,w.ParanoizeEncyclopediaSections,w.ParanoizeLocalization),D=require(path.join(root,'assets/recommender_defaults.json'));
function state(ids=[],extra={}){const s={...structuredClone(D),squad:[...ids,...Array(6-ids.length).fill(null)],...extra};s.core=E.liveCore(s,C);return s;}
const find=n=>Object.values(C).find(c=>c.name.includes(n))?.id;
const ids=['Last Words','Head in the Game','Beach Patrol','Moonlit Philosopher','Not on a date','No Filter'].map(find);console.log(ids);assert(ids.every(Boolean));
for(let budget=0;budget<=6;budget++){
 const s=state(ids,{awakeningBudget:budget}),t=E.teamScore(s,C);const a=t.awakeningPlan,i=t.investmentPlan;
 assert.equal(a.paid.length,budget);assert.equal(a.paid.filter(x=>i.high.includes(x)).length,Math.min(budget,i.high.length));console.log(budget,i.high,a.paid);
}
const s=state(ids,{awakeningBudget:3}); const t=E.teamScore(s,C); const shoko=find('Til Dinner Do Us Part'); const next=E.teamScore({...s,squad:ids.map((x,i)=>i===1?shoko:x)},C,{},E.swapReference(t));
assert(next.score<t.score);console.log('swap delta',next.score-t.score,'next awakening',next.awakeningPlan.paid);
const result={id:shoko,outgoing:ids[1],delta:next.score-t.score,awakeningPlan:next.awakeningPlan,awakeningBefore:t.awakeningPlan,investmentPlan:next.investmentPlan,investmentBefore:t.investmentPlan,...E.compareSwap(t,next,ids[1],shoko)};
const x=X.explain(result,s,C,E);console.log(x.summary,x.gains.map(g=>[g.label,g.attribution]),x.notes);assert(x.changes.some(g=>g.attribution));assert(t.awakeningPlan.paid.includes('MinamiSwim'));assert(t.awakeningPlan.paid.includes('MeisaReg'));
const synthetic={id:'incoming',outgoing:'outgoing',delta:3,ruleChanges:[{id:'coverage:cov-emergency-rescue',scope:'coverage',label:'Emergency recovery',delta:3}],explanation:{before:[{id:'cov-emergency-rescue',name:'Emergency recovery',active:true,amount:0,target:1.5,points:0,contributors:{}}],after:[{id:'cov-emergency-rescue',name:'Emergency recovery',active:true,amount:1,target:1.5,points:3,contributors:{rosa:1}}]}};
const ex=X.explain(synthetic,s,{rosa:{name:'Rosa'}});assert(ex.summary.includes('More from retained teammates: Rosa'));assert(ex.summary.includes('No net direct coverage'));console.log('PASS');
