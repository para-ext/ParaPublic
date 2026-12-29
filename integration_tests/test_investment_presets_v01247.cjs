const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),vm=require('vm');
const dir=path.resolve(process.argv[2]||path.join(__dirname,'..')),ctx={window:{},console};
for(const f of ['assets/embedded_data.js','assets/attack_roles.js','engine.js','account_workspace.js','planner_controls.js','leader_profiles.js'])vm.runInNewContext(fs.readFileSync(path.join(dir,f),'utf8'),ctx,{filename:f});
const w=ctx.window,E=w.ParanoizeEngine,P=w.ParanoizeAccounts,I=w.ParanoizeInvestmentPresets,D=w.ParanoizeEmbedded,db={...D.gameData,Peculiarity:D.peculiarity.scalar_by_rank};
let n=0;
for(const id of ['MinamiSwim','RosaSwim','ReikaUni',...Object.keys(db.Monster).filter(id=>db.Monster[id].Visible!==false).slice(0,100)])for(const leader of [1,45,100,200])for(const tier of ['utility','low','mid','high']){
 const a=P.emptyAccount(db,E,[]);a.leader=leader;const base=P.blankCharacter(id);
 for(const mode of ['damage','tank','hybrid']){
  const r=I.apply(db,E,base,a,tier,mode);const c=r.character;
  assert(c.level<=E.maxCharacterLevel(db,id,c.limitBreak));assert(c.potential<=E.maxPotential(db,leader,id));assert.equal(base.level,1);
  for(const [kind,item,slot] of P.slotsOf(c)){
   if(kind==='Spirit'){if(item.id)assert(E.equipmentAllowed(db,c,kind,item.id,Number(String(slot).replace('spirit',''))),[id,kind,item.id,slot]);continue;}if(!item.id)continue;
   assert(E.equipmentAllowed(db,c,kind,item.id,slot)||kind==='PostCard'&&db.PostCard[item.id].LinkTarget===id,id+' '+kind);
   assert(item.trackIndex<=E.maxEquipTrack(db,kind,item.id,leader));assert(item.peculiarity<=leader);
   for(let i=0;i<3;i++)assert(E.runeAllowed(db,item,item.runes[i],i,kind),[id,tier,leader,kind,item.runes]);
  }
  const linked=Object.keys(db.PostCard).some(k=>db.PostCard[k].LinkTarget===id&&E.maxEquipTrack(db,'PostCard',k,leader)>=0);
  if(tier==='utility'){assert.equal(c.level,1);assert.equal(!!c.memory.id,linked);assert.equal(c.memory.trackIndex,0);assert(c.spirits.every(x=>!x.id));assert(!c.main.id&&c.subs.every(x=>!x.id));}
  else{assert.equal(c.spirits.filter(x=>x.id).length,3);assert.equal(new Set(c.spirits.map(x=>db.Spirit[x.id].Stat)).size,3);for(const x of c.spirits){assert.equal(db.Spirit[x.id].Rarity,{low:'R5',mid:'R8',high:'R11'}[tier]);assert.equal(x.level,{low:1,mid:10,high:20}[tier]);}}
  try{E.calculate(db,{...c,...a},false)}catch(e){throw Error([id,tier,leader,mode,e.message].join(' '))}
  n++;
 }
}
const a=P.emptyAccount(db,E,[]);a.leader=200;
const low=I.apply(db,E,P.blankCharacter('MinamiSwim'),a,'low','tank').character,mid=I.apply(db,E,low,a,'mid','tank').character,high=I.apply(db,E,mid,a,'high','tank').character;
assert.equal(db.Accessory[low.main.id].Rarity,9);assert(low.subs.every(x=>db.SubAccessory[x.id].Rarity===9));assert.equal(low.level,101);assert.equal(mid.level,200);assert.equal(high.level,200);assert.equal(low.potential,0);assert.equal(mid.potential,Math.round(E.maxPotential(db,200,'MinamiSwim')*.5));assert.equal(high.potential,Math.round(E.maxPotential(db,200,'MinamiSwim')*.9));
for(const [c,target,set] of [[low,40,'Crystal'],[mid,100,'Dragon'],[high,150,'Divine']]){const row=db.BattleStatPresets.EquipablePresets[db.PostCard[c.memory.id].PresetTrack][c.memory.trackIndex];assert.equal(row.Level,target);assert.equal(row.Set,set);}
assert.deepEqual(Array.from(I.recipe(high,'tank',0)),['HP','Vitality','PDef']);assert.deepEqual(Array.from(I.recipe(high,'tank',1)),['HP','WillPower','MDef']);
assert.equal(P.makeBuild('Test',high,a,'profile','Main').leaderName,'Main');
const none=I.apply(db,E,high,a,'high','tank',null,undefined,'none').character;assert(none.spirits.every(x=>!x.id));
const forcedTank=I.apply(db,E,high,a,'mid','damage',null,undefined,'tank').character;assert.deepEqual(Array.from(forcedTank.spirits,x=>db.Spirit[x.id].Stat),['HP','PDef','MDef']);
console.log('PASS',n,'valid preset combinations, progression caps, memory evolution, tank rotation and saved account metadata',dir);
