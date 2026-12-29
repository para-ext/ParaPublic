const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),path=require('path');
const dir=process.argv[2]||path.join(__dirname,'..'),load=f=>require(path.resolve(dir,f)),A=load('upgrade_analytics.js'),C=load('upgrade_cost.js'),db=load('assets/game_data.json'),data=load('assets/upgrade_cost_data.json');
db.Peculiarity=load('assets/peculiarity.json').scalar_by_rank;
const ctx={window:{}};vm.createContext(ctx);for(const f of ['engine.js','assets/connection_observations.js'])vm.runInContext(fs.readFileSync(path.join(dir,f),'utf8'),ctx);const E=ctx.window.ParanoizeEngine;
const recipe=k=>/^Recipe.*\d+$/.test(k)?k.replace(/\d+$/,''):k;
const tracks=new Set();let rankChecks=0;
for(const kind of ['PostCard','Accessory','SubAccessory'])for(const [id,d] of Object.entries(db[kind])){
 const track=db.BattleStatPresets.EquipablePresets[d.PresetTrack];if(!track||track.length<2||kind!=='PostCard'&&(Number(d.Rarity)<9||track[0].Level!==100))continue;
 const key=[kind,d.PresetTrack,d.Element,d.Type].join('|');if(tracks.has(key))continue;tracks.add(key);
 for(const start of [0,Math.floor(track.length/2),track.length-1]){
  const end=track.length-1,r=C.equipment(db,kind,id,start,end,200),t=A.timeline(db,E,{kind,id,mode:'level',start,end,leader:200},r);
  const expected={};for(const [k,n] of Object.entries(r.totals))expected[recipe(k)]=(expected[recipe(k)]||0)+n;
  for(const mode of ['incremental','cumulative']){
   const groups=A.gearResources(t,mode,kind),actual={};
   for(const g of groups){for(const k of g.keys){const n=mode==='incremental'?g.points.reduce((sum,p)=>sum+(p.values[k]||0),0):g.points.at(-1)?.values[k]||0;if(n)actual[k]=n;}
    if(g.title!=='Special Resources')for(const p of g.points)if(p.label.endsWith('†'))assert(t.rows.find(row=>row.label===p.label).cost[g.title]>0);
   }
   assert.deepEqual(actual,expected);assert.equal(groups.at(-1).title,'Special Resources');
   assert.deepEqual(groups.at(-1).points.map(p=>p.label),t.rows.map(p=>p.label));
  }
 }
 for(const [start,end] of [[1,200],[7,197],[25,26],[200,200]])for(const interval of [5,10,25]){
  const r=C.enhancement(db,data,kind,id,'rank',start,end,200),t=A.timeline(db,E,{kind,id,mode:'rank',start,end,leader:200},r);
  for(const mode of ['incremental','cumulative']){
   const points=A.series(t,mode,null,interval);
   assert.deepEqual(points.map(p=>Number(p.label)),Array.from({length:end-start},(_,i)=>start+i+1).filter(n=>n%interval===0||n===end));
   for(const [k,n] of Object.entries(r.totals))assert.equal(mode==='incremental'?points.reduce((sum,p)=>sum+(p.values[k]||0),0):points.at(-1)?.values[k]||0,n);
   for(let i=0;i<t.groups.length;i++){const pts=A.series(t,mode,i,interval);assert.equal(pts.length,points.length);
    for(const k of Object.keys(t.groups[i].values)){const expected=end===start?0:(t.rows.at(-1).after[i].values[k]-t.rows[0].before[i].values[k]);const actual=mode==='incremental'?pts.reduce((sum,p)=>sum+p.values[k],0):pts.at(-1)?.values[k]||0;assert(Math.abs(actual-expected)<1e-6);}
   }
  }rankChecks++;
 }
}
const defs=ctx.window.ParanoizeConnectionObservations.definitions;
const names={Strength:'STR',Vitality:'VIT',WillPower:'TEN',Intelligence:'INT',HP:'HP',Atk:'ATK',PAtk:'P ATK',PDef:'P DEF',MAtk:'S ATK',MDef:'S DEF'};
for(const c of defs)for(const interval of [5,10,25]){
 const g=A.connectionCurves(c,interval);
 assert(g.length);for(const p of g){assert.deepEqual(p.points.map(p=>p.x),A.leaderSamples(interval));
  for(const x of p.points)for(const k of p.keys){const expected=c.rewards.filter(r=>(names[r.stat]||r.stat)===k&&(p.unit==='percentage points'?r.type==='percent':r.type!=='percent')).reduce((n,r)=>n+r.amount*(r.type==='rankScaled'?x.x:1),0);assert.equal(x.values[k],expected);}
 }
}
for(const interval of [5,10,25]){
 const id='MinamiSwim',leader=200,max=C.maxPotential(db,id,leader),p=A.potentialCurves(db,C,{id,leader,start:0,end:max},5,interval);
 assert.deepEqual(p.cap.map(x=>x.x),[...new Set([...A.leaderSamples(interval),60,95,120])].sort((a,b)=>a-b));assert.equal(p.cap.at(-1).values['Potential cap'],max);
}
console.log('PASS:',tracks.size,'memory/equipment tracks,',rankChecks,'rank interval/range cases,',defs.length,'connection reward curves and potential cap samples',dir);
