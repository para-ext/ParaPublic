const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),path=require('path');
const dir=process.argv[2]||path.join(__dirname,'..'),load=f=>require(path.resolve(dir,f)),A=load('upgrade_analytics.js'),C=load('upgrade_cost.js'),db=load('assets/game_data.json');
db.Peculiarity=load('assets/peculiarity.json').scalar_by_rank;
const ctx={window:{}};vm.createContext(ctx);vm.runInContext(fs.readFileSync(path.join(dir,'engine.js'),'utf8'),ctx);const E=ctx.window.ParanoizeEngine;
const key=k=>/^Recipe(?:Water|Earth|Fire)\d+$/.test(k)?k.replace(/\d+$/,''):k;
const tracks=new Set();
for(const [id,d] of Object.entries(db.PostCard)){
 const combination=d.PresetTrack+' '+d.Element;
 if(tracks.has(combination))continue;tracks.add(combination);
 const rows=db.BattleStatPresets.EquipablePresets[d.PresetTrack];
 for(const start of [0,Math.floor(rows.length/2),rows.length-1]){
  const end=rows.length-1,r=C.equipment(db,'PostCard',id,start,end,200),t=A.timeline(db,E,{kind:'PostCard',mode:'level',id,start,end,leader:200},r);
  assert.equal(t.rows.length,end-start);
  assert.deepEqual(t.rows.map(p=>p.label),rows.slice(start+1).map((row,i)=>String(row.Level)+(row.Level===rows[start+i].Level?'†':'')));
  const totals={};for(const [k,v] of Object.entries(r.totals))totals[key(k)]=(totals[key(k)]||0)+v;
  for(const mode of ['incremental','cumulative']){
   const groups=A.memoryResources(t,mode);assert.equal(groups.length,4);
   const actual={};for(const g of groups)for(const k of g.keys){const v=mode==='incremental'?g.points.reduce((n,p)=>n+(p.values[k]||0),0):g.points.at(-1)?.values[k]||0;if(v)actual[k]=v;}
   assert.deepEqual(actual,totals);
  }
  const index=t.groups.findIndex(g=>g.title==='Memory percentage buffs');assert(t.groups[index].stack);
  const points=A.series(t,'incremental',index);
  const divine=points.find(p=>p.label==='150†');if(divine){assert(Math.abs(divine.values['Link Boost']-.9)<1e-8);assert(Math.abs(divine.values['Extra HP / ATK Boost']-2)<1e-8);}
 }
}
for(const [kind,id] of [['Monster','MinamiSwim'],['PostCard','PCMinamiSwim']]){
 const t=A.timeline(db,E,{kind,id,mode:'awakening',start:1,end:4,leader:200},C.awakening(db,kind,id,1,4));
 assert.deepEqual(t.rows.map(p=>p.label),['★ 2','★ 3','★ 4']);
 for(let i=0;i<t.groups.length;i++)for(const [k,v] of Object.entries(A.series(t,'cumulative',i).at(-1).values))assert(Math.abs(v-(t.rows.at(-1).after[i].values[k]-t.rows[0].before[i].values[k]))<1e-7);
}
console.log('PASS:',tracks.size,'memory rarity/element tracks, partial and empty ranges, cumulative/incremental resource conservation, Lv150 evolution stack, cumulative awakening',dir);
