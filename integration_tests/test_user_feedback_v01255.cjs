const assert=require('node:assert/strict'),path=require('path'),fs=require('fs'),vm=require('vm');
const dir=path.resolve(process.argv[2]||path.join(__dirname,'..')),base=dir,ctx={window:{},console};
for(const [root,f] of [[base,'assets/embedded_data.js'],[base,'assets/attack_roles.js'],[base,'assets/connection_observations.js'],[base,'engine.js'],[dir,'account_workspace.js'],[dir,'planner_controls.js'],[dir,'account_tools.js']])vm.runInNewContext(fs.readFileSync(path.join(root,f),'utf8'),ctx,{filename:f});
const w=ctx.window,E=w.ParanoizeEngine,P=w.ParanoizeAccounts,I=w.ParanoizeInvestmentPresets,A=w.ParanoizeAccountTools,D=w.ParanoizeEmbedded,db={...D.gameData,Peculiarity:D.peculiarity.scalar_by_rank};
let n=0;const ids=Object.keys(db.Monster).filter(id=>db.Monster[id].Visible!==false&&db.Monster[id].Rarity==='SSR');
for(const id of ids)for(const leader of [1,45,100,150,200])for(const tier of ['utility','low','mid','high']){
 const a=P.emptyAccount(db,E,[]);a.leader=leader;const c=I.apply(db,E,P.blankCharacter(id),a,tier,'damage').character;
 for(const [kind,item] of [['PostCard',c.memory],['Accessory',c.main],...c.subs.map(x=>['SubAccessory',x])]){
 if(!item.id)continue;
 const row=db.BattleStatPresets.EquipablePresets[db[kind][item.id].PresetTrack][item.trackIndex];
 assert(item.trackIndex<=E.maxEquipTrack(db,kind,item.id,leader));
 if(['mid','high'].includes(tier)){
 if(kind==='PostCard')assert.equal(item.awakening,4);
 if(leader>=150){assert.equal(row.Level,tier==='mid'?100:150,[id,kind,item.id]);assert.equal(row.Set,tier==='mid'?'Dragon':'Divine',[id,kind,item.id]);}
 }
 }
 E.calculate(db,{...c,...a},false);n++;
}
const defs=w.ParanoizeConnectionObservations.definitions,c={definitions:defs,selected:[]};
const counts={};for(const d of defs){const group=A.group(db,d);counts[group]=(counts[group]||0)+1;}
assert.equal(Object.values(counts).reduce((x,y)=>x+y,0),defs.length);
A.bulk(db,c,'SSR',true);assert.equal(c.selected.length,counts.SSR);A.bulk(db,c,'SR',true);assert.equal(c.selected.length,counts.SSR+counts.SR);A.bulk(db,c,'SSR',false);assert.equal(c.selected.length,counts.SR);
const acct={capturedCampus:{},research:{a:{level:30,mode:'manual'},b:{level:0}}};A.research(acct,'333');assert.equal(acct.research.a.level,333);assert.equal(acct.research.b.mode,'auto');assert(!acct.capturedCampus);assert.throws(()=>A.research(acct,'841'));assert.throws(()=>A.research(acct,''));
const a={saveId:'a',buildAccount:{leader:160}},b={saveId:'b',buildAccount:{leader:161}},d={saveId:'d'};let r=A.normalize({characters:[a,b,d],activeId:'b'});r.rosterFolders.push({id:'folder-one',name:'Main'});A.move(r,'a','folder-one');A.move(r,'d','folder-one');r.rosterView='folder-one';assert.equal(A.visible(r).length,2);A.swap(r,'a','d');assert.equal(r.characters[1],b);assert.equal(r.activeId,'b');assert.equal(r.characters[2],a);r=A.normalize(JSON.parse(JSON.stringify(r)));assert.equal(A.folder(r,'a'),'folder-one');assert.equal(r.characters[2].buildAccount.leader,160);r.rosterFolders=[];A.normalize(r);assert.equal(A.folder(r,'a'),'');assert.equal(r.rosterView,'all');
console.log('PASS',n,'preset cases; connection groups',counts,'; research bounds; roster swap, folder persistence and cleanup');
