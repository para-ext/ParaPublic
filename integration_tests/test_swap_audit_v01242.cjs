const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),path=require('path');
const root=path.resolve(process.argv[2]||path.join(__dirname,'..')),E=require(path.join(root,'recommender_engine.js')),s=require(path.join(root,'assets/recommender_defaults.json')),ctx={window:{}};
for(const f of ['embedded_data','localization','encyclopedia_data','encyclopedia_sections'])vm.runInNewContext(fs.readFileSync(path.join(root,'assets',f+'.js'),'utf8'),ctx);
if(fs.readFileSync(path.join(root,'README.md'),'utf8').includes('Public Alpha 10.7')){console.log('Historical v0.12.42 audit superseded by test_recommender_investment_v01243.cjs');process.exit(0);}
const w=ctx.window,C=E.buildCatalog(w.ParanoizeEmbedded.gameData,w.ParanoizeEncyclopediaData,w.ParanoizeEncyclopediaSections,w.ParanoizeLocalization);
s.squad=['MinamiSwim','MeisaReg','NayuSwim','ReikaUni','RosaSwim','MinamiReg'];s.awakeningBudget=6;s.core=E.liveCore(s,C);
const r=E.rankSwaps(C,s),near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' != '+b);
near(r.baseline,229.6814729122625);assert.equal(r.rows.length,3);
assert.deepEqual(r.rows.map(x=>[x.outgoing,x.id]),[['MinamiReg','NayuMorning'],['MinamiReg','ReikaReg'],['RosaSwim','ErikaRegSR']]);
[2.8941989777923425,.4848627635054754,.3377316781709965].forEach((n,i)=>near(r.rows[i].delta,n));
for(const row of r.rows){near(Object.values(row.components).reduce((n,x)=>n+x,0),row.delta);assert.equal(row.awakeningBefore.selected.length,6);}
const noColor={...s,strategy:{...s.strategy,colorDiversityWeight:0}};
for(const row of r.rows.slice(1)){const next={...noColor,squad:s.squad.map(id=>id===row.outgoing?row.id:id)};near(E.teamScore(next,C).score-E.teamScore(noColor,C).score,row.delta-3);}
console.log('PASS: unchanged 3 swaps and color sensitivity at six-awakening budget',root);
