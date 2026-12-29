const assert=require('node:assert/strict'),path=require('path'),fs=require('fs'),vm=require('vm');
const dir=path.resolve(process.argv[2]||path.join(__dirname,'..')),data=path.resolve(process.argv[3]||dir),ctx={window:{},console};
for(const [root,f] of [[data,'assets/embedded_data.js'],[data,'assets/attack_roles.js'],[data,'engine.js'],[dir,'account_workspace.js'],[dir,'planner_controls.js']])vm.runInNewContext(fs.readFileSync(path.join(root,f),'utf8'),ctx,{filename:f});
const w=ctx.window,E=w.ParanoizeEngine,P=w.ParanoizeAccounts,I=w.ParanoizeInvestmentPresets,D=w.ParanoizeEmbedded,db={...D.gameData,Peculiarity:D.peculiarity.scalar_by_rank};
const tiers=['empty','minimal','low','medium','high','max'],ids=Object.keys(db.Monster).filter(id=>db.Monster[id].Visible!==false&&['SSR','SR','R'].includes(db.Monster[id].Rarity));
const row=(k,i)=>db.BattleStatPresets.EquipablePresets[db[k][i.id].PresetTrack][i.trackIndex],pieces=c=>[['PostCard',c.memory],['Accessory',c.main],...c.subs.map(x=>['SubAccessory',x])];let n=0;
const gearRarity={minimal:9,low:10,medium:11,high:11,max:11};
for(const id of ids)for(const leader of [1,45,100,150,200])for(const tier of tiers){
 const a=P.emptyAccount(db,E,[]);a.leader=leader;
 const base=P.blankCharacter(id),{character:c,notes}=I.apply(db,E,base,a,tier,'damage',0);
 assert.equal(c.level,Math.min(tier==='empty'?1:['minimal','low'].includes(tier)?101:200,E.maxCharacterLevel(db,id,E.maxLimitBreak(db,id))));
 assert.equal(c.potential,Math.round(E.maxPotential(db,leader,id)*({empty:0,minimal:0,low:.2,medium:.5,high:.9,max:1}[tier])));
 assert.equal(c.awakening,['low','high','max'].includes(tier)?4:0);assert.equal(base.level,1);assert.equal(base.awakening,0);
 if(tier==='empty'){assert(!c.main.id&&c.subs.every(x=>!x.id)&&c.spirits.every(x=>!x.id));if(c.memory.id){assert.equal(c.memory.trackIndex,0);assert.equal(c.memory.awakening,0);}}
 for(const [kind,item] of pieces(c)){
  if(!item.id)continue;
  assert(item.trackIndex<=E.maxEquipTrack(db,kind,item.id,leader));assert(item.peculiarity<=leader);
  if(kind==='PostCard'&&['low','medium','high','max'].includes(tier))assert.equal(item.awakening,4);
  if(['empty','minimal','low'].includes(tier)){assert.equal(item.arcane,0);assert.equal(item.history,0);assert(item.runes.every(x=>!x));}
  if(leader>=100&&tier!=='empty'&&kind!=='PostCard')assert.equal(db[kind][item.id].Rarity,gearRarity[tier],[tier,kind,item.id]);
  if(tier==='low'&&E.equipmentProgressionEligible(db,item,kind))assert.equal(item.peculiarity,Math.min(40,leader,db.Peculiarity.length));
  if(tier==='max'&&E.equipmentProgressionEligible(db,item,kind)){
   assert.equal(item.trackIndex,E.maxEquipTrack(db,kind,item.id,leader));assert.equal(item.peculiarity,Math.min(leader,db.Peculiarity.length));assert.equal(item.history,E.NATIVE_CAPS.history);assert.equal(item.arcane,E.NATIVE_CAPS.arcane);
   assert(item.runes.every(x=>x&&db.Gem[x].Level===E.NATIVE_CAPS.rune));
  }
  if(leader>=150&&kind==='PostCard'&&db[kind][item.id].Rarity==='SSR'&&['low','medium','high','max'].includes(tier)){
   assert.equal(row(kind,item).Level,{low:100,medium:100,high:150,max:E.equipmentLevelCap(leader)}[tier]);assert.equal(row(kind,item).Set,['low','medium'].includes(tier)?'Dragon':'Divine');
  }
 }
 if(tier!=='empty'){assert.equal(c.spirits.filter(x=>x.id).length,3);for(const x of c.spirits){assert.equal(db.Spirit[x.id].Rarity,{minimal:'R5',low:'R5',medium:'R10',high:'R11',max:'R12'}[tier]);assert.equal(x.level,{minimal:1,low:1,medium:5,high:10,max:E.NATIVE_CAPS.spirit}[tier]);}}
 try{E.calculate(db,{...c,...a},false)}catch(e){throw Error([id,leader,tier,e.message].join(' '))}
 n++;
}
const a=P.emptyAccount(db,E,[]);a.leader=200;const base=P.blankCharacter('MinamiSwim');
const c=I.apply(db,E,base,a,'low','tank',0).character,m=I.apply(db,E,base,a,'minimal','tank').character;
assert.equal(c.memory.awakening,4);assert.equal(row('PostCard',c.memory).Set,'Dragon');assert.equal(row('PostCard',c.memory).Level,100);
assert.equal(m.memory.peculiarity,11);assert.equal(m.memory.awakening,0);assert.equal(row('PostCard',m.memory).Level,40);
for(const [kind,item] of pieces(c).slice(1)){assert.equal(row(kind,item).Level,100);assert.equal(row(kind,item).Set,'Rune');assert.equal(item.peculiarity,40);}
const max=I.apply(db,E,c,a,'max','tankMixed',0,undefined,'none').character;assert(max.spirits.every(x=>!x.id));assert.equal(db.Gem[max.main.runes[0]].Level,9);assert.equal(db.Gem[max.main.runes[1]].Level,15);
assert.equal(I.apply(db,E,base,a,'medium').character.awakening,4);assert.equal(I.apply(db,E,base,a,'medium','damage',0).character.awakening,0);
assert.deepEqual(I.apply(db,E,base,a,'utility'),I.apply(db,E,base,a,'empty'));assert.deepEqual(I.apply(db,E,base,a,'mid'),I.apply(db,E,base,a,'medium'));
assert.deepEqual(Array.from(I.markup(base).matchAll(/data-invest-preset="([^"]+)"/g),x=>x[1]),tiers);
console.log('PASS',n,'calculable six-tier builds across all available visible R/SR/SSR characters; exact low and minimal values, max caps, aliases, strategy overrides and button order.');
