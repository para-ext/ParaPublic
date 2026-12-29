const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),path=require('path');
const root=path.resolve(process.argv[2]||path.join(__dirname,'..')),load=f=>require(path.join(root,f)),E=load('recommender_engine.js'),X=load('recommender_explain.js'),defaults=load('assets/recommender_defaults.json'),ctx={window:{}};
for(const f of ['embedded_data','localization','encyclopedia_data','encyclopedia_sections'])vm.runInNewContext(fs.readFileSync(path.join(root,'assets',f+'.js'),'utf8'),ctx);
const w=ctx.window,C=E.buildCatalog(w.ParanoizeEmbedded.gameData,w.ParanoizeEncyclopediaData,w.ParanoizeEncyclopediaSections,w.ParanoizeLocalization);
const make=(squad,extras={})=>{const s={...structuredClone(defaults),squad,awakeningBudget:6,includeUnique:true,...extras};s.core=E.liveCore(s,C);return s;};
const near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' != '+b);
const old=process.argv[3]?require(path.resolve(process.argv[3])):null;
const ids=['YuiKendo','JiroReg','MinamiShip','YuiSwim','AliceReg'],first=['MinamiSwim','MeisaReg','NayuSwim','ReikaUni','RosaSwim','MinamiReg'];
let candidates=0,swaps=0,losses=0;
const check=(r,s,full)=>{
 const x=X.explain(r,s,C,E);assert(x.summary&&x.classification);
 near(x.drivers.reduce((n,d)=>n+d.score,0),full?r.delta:r.score);
 for(const g of [...x.gains,...x.losses]){assert(Number.isFinite(g.before)&&Number.isFinite(g.after));assert(g.kind==='gain'?g.delta>0:g.delta<0);}
 for(const d of x.drivers){near(d.score,d.positive+d.negative);}
 if(r.incompatible)assert(x.summary.startsWith('Research-only'));
 assert(!x.summary.includes('undefined')&&!x.summary.includes('NaN'));
 if(full){swaps++;if(x.losses.length)losses++;}else candidates++;
 return x;
};
for(const [squad,budget] of [[[],6],[ids.slice(0,3),2],[ids,6],[first.slice(0,5),6]]){
 const s=make([...squad,...Array(6-squad.length).fill(null)],{awakeningBudget:budget});
 const rows=E.rank(C,s,{includeConflicts:true});
 if(old){const prev=old.rank(C,s,{includeConflicts:true});assert.deepEqual(rows.map(r=>[r.id,r.score]),prev.map(r=>[r.id,r.score]));}
 for(const r of rows){check(r,s,false);assert(r.explanation.before.length===s.objectives.length);}
 if(squad===ids){const r=rows.find(r=>r.id==='MinamiReg'),x=X.explain(r,s,C,E);assert(x.summary.includes('status removal'));assert(x.gains.some(g=>g.label==='Repeatable ally healing'));console.log('Sample sixth pick:',x.summary);}
 const a=X.assessment(E.teamScore(s,C),s);assert(a.needs.every(n=>n.active&&n.priority>0));assert(a.covered.every(n=>n.status==='Covered'||n.status==='Within limit'));
}
for(const squad of [[...ids,'MinamiSwim'],first]){
 const s=make(squad);s.core.mode='pivot';
 const res=E.rankSwaps(C,s,{includeConflicts:true});
 if(old){const prev=old.rankSwaps(C,s,{includeConflicts:true});assert.deepEqual(res.rows.map(r=>[r.id,r.outgoing,r.delta]),prev.rows.map(r=>[r.id,r.outgoing,r.delta]));}
 let shown=false;
 for(const r of res.rows){const x=check(r,s,true);if(!shown){console.log('Sample swap:',C[r.outgoing].name,'→',C[r.id].name,x.summary);shown=true;}}
}
const preserved=make([...ids,'MinamiSwim']),preservedRows=E.rankSwaps(C,preserved).rows;
if(old)assert.deepEqual(preservedRows.map(r=>[r.id,r.outgoing,r.delta]),old.rankSwaps(C,preserved).rows.map(r=>[r.id,r.outgoing,r.delta]));
for(const r of preservedRows)check(r,preserved,true);
assert(candidates>300&&swaps>0&&losses>0);
// Unscored losses, activation-only changes, and a reduction of a negative rule.
const s=make(ids),goal=s.objectives.find(o=>o.id==='role-sustain'),row={id:goal.id,name:goal.name,amount:2,target:1,active:false,policy:'',points:0};
const fake={id:'MinamiReg',outgoing:'NayuSwim',delta:5,ruleChanges:[{id:'individual:sleep-mass-damage',scope:'individual',label:'Sleep avoids unavoidable all-enemy damage',delta:5}],explanation:{before:[row],after:[{...row,amount:1}],beforeAxis:{sleep:1},afterAxis:{sleep:1}}};
const translated=X.explain(fake,s,C);assert(translated.losses.some(g=>g.label==='Repeatable ally healing'&&!g.active));assert(translated.summary.includes('reduced risk'));assert(translated.summary.includes('not currently prioritized'));
const zero={...fake,ruleChanges:[{id:'coverage:role-sustain',scope:'coverage',label:goal.name,delta:5}],explanation:{before:[row],after:[{...row,active:true,points:5}]}};
assert(!X.explain(zero,s,C).gains.length);assert(X.explain(zero,s,C).summary.includes('rather than a clear improvement'));
const custom={...s,rules:[{id:'starter-1',name:'My custom preference',scope:'ally',a:'endure',b:'self_heal',weight:5}]};
const customized=X.explain({id:'MinamiReg',score:5,hits:[{ruleId:'starter-1',scope:'ally',label:'My custom preference',weight:5}]},custom,C);
assert(customized.summary.includes('my custom preference')||customized.summary.includes('My custom preference'));assert(!customized.summary.includes('Time Strike'));
// Evaluate the real UI markup functions with a small fake DOM. No ranking or state writes during view change.
const html=fs.readFileSync(path.join(root,'recommender.html'),'utf8'),ui=fs.readFileSync(path.join(root,'recommender_ui.js'),'utf8');
assert(html.includes('id="recExplanationView"')&&html.includes('id="recStrategicAssessment"'));
assert(html.indexOf('src="recommender_explain.js')<html.indexOf('src="recommender_ui.js'));
const dom={recExplanationView:{value:'strategy'},recRank:{dataset:{},querySelectorAll:()=>[detail]},recStrategicAssessment:{innerHTML:''}},detail={open:false};
const env={window:{...w,ParanoizeRecommender:E,ParanoizeRecommenderExplain:X,ParanoizeRecommenderPreview:{encyclopediaUrl:id=>'index.html#encyclopedia'}},document:{getElementById:id=>dom[id]},console};
const cut=ui.indexOf('const legacyArchetypeScopes=');assert(cut>0);
vm.runInNewContext(ui.slice(0,cut)+';window.qa={setState:s=>state=s,explanationHTML,plainAssessment,setExplanationView,swapCard};})();',env);
const qa=env.window.qa;qa.setState(s);qa.plainAssessment(E.teamScore(s,C));assert(dom.recStrategicAssessment.innerHTML.includes('Current scoring priorities'));
const pick=E.scoreCandidate('MinamiReg',s,C),markup=qa.explanationHTML(pick);assert(markup.includes('recStrategyNarrative')&&markup.includes('recExplainCapabilities')&&markup.includes('Measured squad coverage'));
qa.setExplanationView('debug');assert.equal(dom.recRank.dataset.explanationView,'debug');assert(detail.open);qa.setExplanationView('strategy');assert(!detail.open);
if(preservedRows.length){qa.setState(preserved);const card=qa.swapCard(preservedRows[0],new Set());assert(card.includes('recStrategyNarrative')&&card.includes('Removed teammate links')&&card.includes('Debug ·'));console.log('Preserve-core example:',X.explain(preservedRows[0],preserved,C,E).summary);}
assert(ui.includes('recTechnicalExplanation')&&ui.includes('Net preference and coverage changes'));
console.log('PASS:',candidates,'candidate explanations;',swaps,'swap explanations;',losses,'swaps with measured trade-offs;',old?'exact ranking parity against previous engine;':'','markup, modes, custom rules and zero-score losses',root);
