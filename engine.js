/* Paranoize / any Monster — reconstruction from recovered IL2CPP functions.
 * Not an official or fully validated implementation. No network calls.
 */
const F = Math.fround;
const STAT_KEYS = ['Strength','Vitality','WillPower','Intelligence','HP','Atk','PAtk','PDef','MAtk','MDef'];
const DERIVED = STAT_KEYS.slice(4);
const BASE = STAT_KEYS.slice(0,4);
const labels = {Strength:'Strength',Vitality:'Vitality',WillPower:'Tenacity (WillPower)',Intelligence:'Intelligence',HP:'HP',Atk:'ATK',PAtk:'P ATK',PDef:'P DEF',MAtk:'S ATK (MAtk)',MDef:'S DEF (MDef)'};
const fmt = x=>Number(x).toLocaleString('en-US',{maximumFractionDigits:2});
const roundF = x => F(x);
const mul=(a,b)=>F(F(a)*F(b));
const add=(a,b)=>F(F(a)+F(b));
const sub=(a,b)=>F(F(a)-F(b));
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const num=(v,fallback=0)=>Number.isFinite(Number(v))?Number(v):fallback;
const deepClone=o=>JSON.parse(JSON.stringify(o));
// Campus report rotation: native ClientCampus.GetReportStatBonusForAllElements.
const RESEARCH_MAP={Strength:'Report3',Vitality:'Report4',WillPower:'Report5',Intelligence:'Report6',HP:'Report2',Atk:'Report1',PAtk:'Report9',PDef:'Report7',MAtk:'Report9',MDef:'Report8'};
const ELEMENT_COLOR={Water:'yellow',Fire:'purple',Earth:'green'};
const RESEARCH_COLORS=['purple','yellow','green'];
const WEAPON_ELEMENT={Gun:'Fire',Dagr:'Water',Fist:'Earth'};
const RESEARCH_MAX=840;
// Native Tables.MaxLimitBreaks, MaxCharacterLevel and equipment equipability.
const NATIVE_CAPS=Object.freeze({leader:200,history:40,arcane:40,spirit:20,rune:15,levelStep:25,level:200,equipmentMargin:10});
function maxLimitBreak(db,id){return ({R:5,SR:6,SSR:7})[db.Monster[id]?.Rarity]??5;}
function maxCharacterLevel(db,id,lb){return Math.min(NATIVE_CAPS.level,NATIVE_CAPS.levelStep*(1+clamp(Math.trunc(num(lb)),0,maxLimitBreak(db,id))));}
function equipmentLevelCap(leader){return Math.min(NATIVE_CAPS.level,clamp(Math.trunc(num(leader,1)),1,NATIVE_CAPS.leader)+NATIVE_CAPS.equipmentMargin);}
function maxEquipTrack(db,kind,id,leader){const rows=db.BattleStatPresets.EquipablePresets[db[kind]?.[id]?.PresetTrack]||[];let last=-1;rows.forEach((r,i)=>{if(r.Level<=equipmentLevelCap(leader))last=i;});return last;}

function autoResearch(db,id,level){
 const d=db.Campus?.Reports?.[id]; if(!d)throw Error('Missing Campus report '+id);
 const internal=Math.min(RESEARCH_MAX,Math.max(0,Math.trunc(num(level))))-d.LevelOffset;
 if(internal<1)return {purple:0,yellow:0,green:0};
 const upgrades=internal-1,q=Math.floor(upgrades/3),r=upgrades%3;
 // Retain display percentage precision used by the two verified benchmarks.
 return Object.fromEntries(RESEARCH_COLORS.map((c,i)=>[c,Math.round(Math.min(d.BuffStatMax,d.InitialBuffStat+d.BuffStatPerLevelIncrease*(q+(r>i?1:0)))*10000)/100]));
}
function normalizeResearch(db,id,row={}){
 const d=db.Campus.Reports[id];let level=clamp(Math.trunc(num(row.level)),0,RESEARCH_MAX);
 if(level>0&&level<=d.LevelOffset)level=d.LevelOffset+1;
 const automatic=autoResearch(db,id,level);
 // Legacy saves with nonmatching percentages retain explicit overrides.
 const manual=row.mode==='manual'||(row.mode!=='auto'&&RESEARCH_COLORS.some(c=>row[c]!==undefined&&Math.abs(num(row[c])-automatic[c])>.005));
 return {level,mode:manual?'manual':'auto',...(manual?Object.fromEntries(RESEARCH_COLORS.map(c=>[c,clamp(num(row[c],automatic[c]),0,42)])):automatic)};
}
function researchPercent(db,state,stat){
 const element=db.Monster[state.monsterId||'MinamiSwim'].Element;
 const captured=state.capturedCampus?.[stat]?.[element];
 if(typeof captured==='number'&&Number.isFinite(captured))return captured*100;
 const id=RESEARCH_MAP[stat],el=ELEMENT_COLOR[element];
 return normalizeResearch(db,id,state.research?.[id])[el]||0;
}
const SPIRIT_CATEGORIES={HP:'HP — Footwear',Atk:'ATK — Watch',PAtk:'Physical Attack — Hat',PDef:'Physical Defense — Charm',MAtk:'Special Attack — Ring',MDef:'Special Defense — Necklace'};
function spiritCategoryAllowed(db,character,stat,slot){
 return Object.hasOwn(SPIRIT_CATEGORIES,stat)&&!(character.spirits||[]).some((sp,i)=>i!==Number(slot)&&db.Spirit[sp?.id]?.Stat===stat);
}
function equipmentAllowed(db,character,kind,id,slot){
 if(!id)return true; const def=db[kind]?.[id]; if(!def)return false;
 if(kind==='Accessory')return WEAPON_ELEMENT[def.Type]===db.Monster[character.monsterId||'MinamiSwim']?.Element;
 if(kind==='SubAccessory'){
  const i=slot==='sub0'?0:slot==='sub1'?1:-1;
  return i>=0&&['Armr','Shld'].includes(def.Type)&&db.SubAccessory[character.subs?.[1-i]?.id]?.Type!==def.Type;
 }
 if(kind==='Spirit'){
  const visible=def.Visible!==false||def.Rarity==='R12';
  return visible&&(slot===undefined||slot===null||spiritCategoryAllowed(db,character,def.Stat,slot));
 }
 return def.Visible!==false||(kind==='PostCard'&&(id==='PCAzukiReg'||(id==='PCZenOnsen'&&character.monsterId==='ZenOnsen')));
}
function runeStat(db,id){return db.BattleStatPresets.GemPresets[id]?.Stat;}
// Weapons, armor and shields require rarity R (9) or better AND level 100.
// Memories have their own Rune support (verified level-55 Memory benchmark).
function equipmentProgressionEligible(db,item,kind){
 if(!item?.id)return false;
 kind=kind||['PostCard','Accessory','SubAccessory'].find(k=>Object.hasOwn(db[k]||{},item.id));
 const def=db[kind]?.[item.id];if(!def)return false;
 if(kind==='PostCard')return true;
 if(!['Accessory','SubAccessory'].includes(kind))return false;
 const row=db.BattleStatPresets.EquipablePresets[def.PresetTrack]?.[num(item.trackIndex)];
 return Number(def.Rarity)>=9&&Number(row?.Level)>=100;
}
function runeEligible(db,item,kind){return equipmentProgressionEligible(db,item,kind);}
function runeAllowed(db,item,id,index,kind){
 if(!id)return true;if(!runeEligible(db,item,kind))return false;const stat=runeStat(db,id);
 return !!stat&&!(item?.runes||[]).some((other,i)=>i!==Number(index)&&runeStat(db,other)===stat);
}
function recordedUpgradeSignature(item){return JSON.stringify([item.id,item.trackIndex,item.peculiarity,item.history,item.arcane,item.awakening,item.runes]);}
function validateEquipment(db,state){
 for(const [label,item] of [['Memory',state.memory],['Weapon',state.main],['Equipment 1',state.subs?.[0]],['Equipment 2',state.subs?.[1]]]){
  if(!item?.id)continue;
  const kind=label==='Memory'?'PostCard':label==='Weapon'?'Accessory':'SubAccessory';
  const recorded=state.capturedReplay===true&&item.capturedUpgradeSignature===recordedUpgradeSignature(item);
  if(kind!=='PostCard'){
   const rows=db.BattleStatPresets.EquipablePresets[db[kind]?.[item.id]?.PresetTrack]||[];
   const index=num(item.trackIndex,0);
   if(!Number.isInteger(index)||index<0||index>=rows.length)throw Error(`${label}: invalid item level.`);
   if(!recorded&&!equipmentProgressionEligible(db,item,kind)&&(num(item.history)!==0||num(item.arcane)!==0||num(item.peculiarity)>1||index!==0))throw Error(`${label}: Resolve, Aura and equipment leveling require rarity R or higher and item level 100 or higher. Use MAX or clear locked upgrades.`);
  }
  if(!recorded&&(item.runes||[]).some(Boolean)&&!runeEligible(db,item))throw Error(`${label}: Runes require equipment rarity R or higher and item level 100 or higher. Clear the Runes or replace the item.`);
  for(const [i,id] of (item.runes||[]).entries())if(!(recorded?(!id||!!runeStat(db,id)&&!(item.runes||[]).some((other,j)=>j!==i&&runeStat(db,other)===runeStat(db,id))):runeAllowed(db,item,id,i)))throw Error(`${label}: only one Rune of each stat type is allowed. Replace or remove duplicate/unknown Runes.`);
 }
 if(!equipmentAllowed(db,state,'Accessory',state.main?.id,'main'))throw Error('Main equipment must match the character color. Select a compatible weapon or unequip.');
 for(let i=0;i<2;i++)if(!equipmentAllowed(db,state,'SubAccessory',state.subs?.[i]?.id,'sub'+i))throw Error('Only one armor and one shield can be equipped. Unequip or replace one sub-equipment item.');
 for(let i=0;i<(state.spirits||[]).length;i++)if(!equipmentAllowed(db,state,'Spirit',state.spirits[i]?.id,i))throw Error('Accessories must buff different stats. Unequip or replace a duplicate buff category.');
}
// Definitions are observed records or imported server records, never guessed.

function connectionProgress(connections,id){return connections?.progress?.[id]??(connections?.owned||[]).includes(id)*1;}
function connectionTotals(db,connections){
 const out={fixed:{},rankScaled:{},percent:{},active:[],inactive:[],eligible:[],unclaimed:[]};
 const explicit=Array.isArray(connections?.selected);
 const claimed=new Set(explicit?connections.selected:connections?.claimed||[]);
 for(const d of connections?.definitions||[]){
  const ready=explicit?claimed.has(d.id):d.members.length>0&&d.members.every(id=>connectionProgress(connections,id)>=5);
  const active=ready&&claimed.has(d.id);
  if(ready)out.eligible.push(d.id);
  if(ready&&!active)out.unclaimed.push(d.id);
  (active?out.active:out.inactive).push(d.id);
  if(!active)continue;
  for(const r of d.rewards)out[r.type][r.stat]=add(out[r.type][r.stat]||0,r.amount);
 }
 return out;
}
function validateConnections(db,value){
 if(!value||!Array.isArray(value.definitions))throw Error('Expected definitions array');
 const known=id=>typeof id==='string'&&(Object.hasOwn(db.Monster,id)||Object.hasOwn(db.PostCard,id));
 const owned=value.owned||[];
 if(!Array.isArray(owned)||owned.some(id=>!known(id)))throw Error('Unknown owned character/item ID');
 const progress={};
 for(const id of owned)progress[id]=1; // legacy ownership never implies maximum awakening or claim
 if(value.progress!=null&&(typeof value.progress!=='object'||Array.isArray(value.progress)))throw Error('Progress must be an object');
 for(const [id,count] of Object.entries(value.progress||{})){
  if(!known(id)||!Number.isInteger(count)||count<0||count>5)throw Error('Invalid 0–5 progress for '+id);
  progress[id]=count;
 }
 const ids=new Set();
 for(const d of value.definitions){
  if(!d||typeof d.id!=='string'||!d.id.trim()||ids.has(d.id))throw Error('Connection IDs must be nonempty and unique'); ids.add(d.id);
  if(!Array.isArray(d.members)||!d.members.length||d.members.some(id=>!known(id))||new Set(d.members).size!==d.members.length)throw Error('Invalid or duplicate members for '+d.id);
  if(!Array.isArray(d.rewards)||d.rewards.some(r=>!r||!STAT_KEYS.includes(r.stat)||!['fixed','rankScaled','percent'].includes(r.type)||typeof r.amount!=='number'||!Number.isFinite(r.amount)||r.amount<0||(r.type!=='percent'&&!Number.isInteger(r.amount))))throw Error('Invalid rewards for '+d.id);
 }
 const claimed=value.claimed||[];
 if(!Array.isArray(claimed)||claimed.some(id=>typeof id!=='string'||!ids.has(id)))throw Error('Unknown claimed Connection ID');
 const selected=value.selected;
 if(selected!==undefined&&(!Array.isArray(selected)||selected.some(id=>typeof id!=='string'||!ids.has(id))))throw Error('Unknown selected Connection ID');
 return {progress,claimed:[...new Set(claimed)],definitions:deepClone(value.definitions),...(selected!==undefined?{selected:[...new Set(selected)]}:{})};
}
function mergeConnectionSeeds(db,value,seeds){
 const existing=value||{definitions:[]}; const byId=new Map((existing.definitions||[]).map(d=>[d.id,d]));
 for(const d of seeds||[])if(!byId.has(d.id))byId.set(d.id,d);
 return validateConnections(db,{...existing,definitions:[...byId.values()]});
}
// Offline import of the observed DTO shape. Does not contact the game or infer claims.
function importRelationshipDefinitions(db,payload,names={}){
 const list=Array.isArray(payload)?payload:payload?.Relationships;
 if(!Array.isArray(list)||!list.length)throw Error('Expected a Relationships array or a full RelationshipsResponse');
 const statKey=k=>STAT_KEYS.includes(k)?k:/^[0-9]+$/.test(k)?STAT_KEYS[Number(k)]:undefined;
 const definitions=list.map(r=>{
  const loc=String(r.LocKey||'').split(/[./:]/).pop();
  const id=String(r.Name||loc||'');
  // Use localized ID when the DTO has one, otherwise retain the exact server Name.
  const key=Object.hasOwn(names,loc)?loc:id;
  const rewards=[];
  for(const [field,type] of [['FixedBonuses','fixed'],['PercentBonuses','percent'],['RankScaleBonuses','rankScaled']]){
   const map=r.Buffs?.[field]||{};
   if(typeof map!=='object'||Array.isArray(map))throw Error('Invalid '+field+' for '+key);
   for(const [k,v] of Object.entries(map)){
    const stat=statKey(k);if(!stat||typeof v!=='number'||!Number.isFinite(v))throw Error('Unknown or invalid stat '+k+' for '+key);
    rewards.push({stat,type,amount:type==='percent'?Math.round(v*1000000)/10000:v});
   }
  }
  return {id:key,serverName:id,members:r.Mobs,rewards,package:r.Package||'',source:'Imported RelationshipsResponse'};
 });
 return validateConnections(db,{definitions}).definitions;
}
function connectionOverride(state,totals,stat,group){
 const a=state[group]?.[stat]||{};
 if(state.connectionMode!=='sets')return a;
 return {...a,fixed:totals.fixed[stat]||0,rankScaled:totals.rankScaled[stat]||0,percent:totals.percent[stat]||0};
}


function getEquipRow(db, item, id) {
  if (!item || !item.id || !id) return null;
  const def = db[id]?.[item.id];
  if (!def) throw new Error(`Unknown item: ${item.id} in ${id}`);
  const rows = db.BattleStatPresets.EquipablePresets[def.PresetTrack];
  if (!rows || !rows.length) throw new Error(`No progression track for ${item.id}: ${def.PresetTrack}`);
  const index = Math.min(rows.length-1,Math.trunc(num(item.trackIndex,0)));
  if (index<0) throw new Error('Negative equipment track index');
  return {def,preset:rows[index],index,track:def.PresetTrack};
}
function gemBonus(db,item,stat) {
  return (item?.runes||[]).reduce((acc,id)=>{
    if(!id) return acc;
    const gem=db.BattleStatPresets.GemPresets[id];
    if(!gem) throw new Error(`Unknown Rune: ${id}`);
    return gem.Stat===stat?add(acc,gem.Amount):acc;
  },0);
}
function pec(db,item){
 if(!item?.id)return 1;
 const displayRank=Math.trunc(num(item.peculiarity,0));
 // In-game Upgrade Rank is displayed as 1-based, while the 281-element
 // PeculiarityScalar lookup is zero-based. Rank 81 -> index 80 (4.032),
 // independently validated by both Minami screenshots. Rank 0 is accepted
 // as a legacy/unupgraded default and uses the base index 0 multiplier.
 const i=Math.max(0,displayRank-1);
 if(displayRank<0||i>=db.Peculiarity.length)throw new Error(`Upgrade Rank ${displayRank} is outside the supported range (0–${db.Peculiarity.length})`);
 return db.Peculiarity[i];
}
function linked(memory,model,monsterId){return !!(memory?.id && model?.LinkTarget===monsterId);}
function itemBase(db,item,kind,stat,leaderRank,monsterId){
 const p=getEquipRow(db,item,kind);if(!p)return {value:0,parts:[]};
 let value=F(p.preset.BaseStat||0);
 const parts=[`BaseStat ${fmt(value)}`];
 if(kind==='PostCard' && linked(item,p.def,monsterId)){
   // Verify power helper, previously identified as Math.Pow(1.1, awakening)
   const link=F(F(p.preset.LinkBaseStat||0)*F(leaderRank)*F(Math.pow(1.1,num(item.awakening,0))));
   value=add(value,link);parts.push(`linked LinkBaseStat × Leader Level × 1.1^Awakening = +${fmt(link)}`);
 }
 const g=gemBonus(db,item,stat);if(g){value=add(value,g);parts.push(`matching runes +${fmt(g)}`)}
 return {value,parts};
}
function derivedFlat(db,slot,item,stat){
 if(!item?.id)return 0;
 const kind=slot==='memory'?'PostCard':slot==='main'?'Accessory':'SubAccessory';
 const r=getEquipRow(db,item,kind);
 let val=0;
 if(kind==='PostCard'||kind==='Accessory'){
   if(stat==='HP'||stat==='Atk') val=mul(mul(r.preset.StatOne||0,pec(db,item)),0.5);
 } else {
   const native=r.def.Type==='Armr'?['PAtk','PDef']:['MAtk','MDef'];
   if(native.includes(stat))val=mul(r.preset.StatTwo||0,pec(db,item));
 }
 return add(val,gemBonus(db,item,stat));
}
function memoryScalar(db,item,stat,monsterId){
 const r=getEquipRow(db,item,'PostCard');if(!r)return 0;
 let x=linked(item,r.def,monsterId)?mul(r.preset.LinkBoost||0,num(item.awakening,0)+1):0;
 if(stat==='HP'||stat==='Atk')x=add(x,r.preset.ExtraBoost||0);
 if(stat==='Atk') {
   x=add(x,mul(num(item.arcane,0),0.015));
   x=add(x,mul(num(item.history,0),0.0075));
 }
 return x;
}
// Memory/sub-equipment mappings confirmed by native code. Weapon HP/HP
// mapping and shared progression eligibility confirmed by user live observation.
// Native weapons still read instance fields; no new native claim is made.
const WEAPON_PROGRESSION_STATS=Object.freeze({
 Gun:Object.freeze({history:'HP',arcane:'HP'}),
 Dagr:Object.freeze({history:'HP',arcane:'HP'}),
 Fist:Object.freeze({history:'HP',arcane:'HP'})
});
function equipmentProgressionStats(db,kind,item){
 const def=db[kind]?.[item?.id];if(!def)return null;
 if(kind==='PostCard')return {history:'Atk',arcane:'Atk'};
 if(kind==='Accessory')return WEAPON_PROGRESSION_STATS[def.Type]||null;
 if(kind==='SubAccessory')return def.Type==='Armr'?{history:'PAtk',arcane:'PDef'}:def.Type==='Shld'?{history:'MAtk',arcane:'MDef'}:null;
 return null;
}
function mainScalar(db,item,stat){
 if(!item?.id)return 0;
 const assignment=equipmentProgressionStats(db,'Accessory',item);
 if(!assignment)throw new Error(`Unknown weapon progression stat mapping: ${item.id}`);
 let val=0;
 if(stat===assignment.arcane) val=add(val,mul(num(item.arcane,0),0.015));
 if(stat===assignment.history)val=add(val,mul(num(item.history,0),0.0075));
 return val;
}
function subScalar(db,item,stat){
 if(!item?.id)return 0;
 const r=getEquipRow(db,item,'SubAccessory');
 if(r.def.Type==='Armr'){
  if(stat==='PAtk')return mul(num(item.history,0),0.015);
  if(stat==='PDef')return mul(num(item.arcane,0),0.015);
 }
 if(r.def.Type==='Shld'){
  if(stat==='MAtk')return mul(num(item.history,0),0.015);
  if(stat==='MDef')return mul(num(item.arcane,0),0.015);
 }
 return 0;
}
function spiritValue(db,spirit,stat){
 if(!spirit?.id)return {flat:0,percent:0};
 const def=db.Spirit[spirit.id];if(!def)throw new Error(`Unknown Spirit ID ${spirit.id}`);
 if(def.Stat!==stat)return {flat:0,percent:0};
 const rarity=db.BattleStatPresets.SpiritItemPresets[def.Rarity];
 if(!rarity)throw new Error(`Missing Spirit rarity preset ${def.Rarity}`);
 const lv=Math.trunc(num(spirit.level,1));
 const scalar=db.BattleStatPresets.SpiritItemScalars[String(rarity.LevelTrack)]?.[String(lv)];
 if(scalar===undefined)throw new Error(`Spirit ${spirit.id}: level ${lv} missing from track ${rarity.LevelTrack}`);
 return {flat:mul(rarity.BaseStatAmount,scalar),percent:F(rarity.PercentStatAmount)};
}
function getSets(db,state){
 const setCounts={};
 for(const [kind,item] of [['PostCard',state.memory],['Accessory',state.main],['SubAccessory',state.subs[0]],['SubAccessory',state.subs[1]]]){
  const e=getEquipRow(db,item,kind);
  if(e?.preset.Set)setCounts[e.preset.Set]=(setCounts[e.preset.Set]||0)+1;
 }
 return setCounts;
}
function setBonus(db,setCounts,stat){
 let x=0;
 const detail=[];
 for(const [set,count] of Object.entries(setCounts)){
  const thresholds=db.BattleStatPresets.EquipableSetScalars[set]||{};
  for(let i=1;i<=count;i++){
   const p=thresholds[String(i)];if(p?.Stat===stat){ x=add(x,p.Scalar);detail.push(`${set} ${i}-piece: +${fmt(p.Scalar*100)}%`); }
  }
 }
 return {value:x,detail};
}
function maxPotential(db,leaderRank,monsterId='MinamiSwim'){
 const monster=db.Monster[monsterId];
 if(!monster) throw new Error('Unknown character '+monsterId);
 const sum=BASE.reduce((n,s)=>n+num(monster[s]),0);
 const over=Math.max(0,leaderRank-60);
 return Math.trunc(add(mul(sum,30),mul(mul(sum,over),1.3)));
}
function core(db,state,options={}) {
 const monsterId=state.monsterId||'MinamiSwim';
 const monster=db.Monster[monsterId];
 if(!monster)throw new Error('Missing character '+monsterId+' in Monster.json');
 validateEquipment(db,state);
 const connections=connectionTotals(db,state.connectionMode==='sets'?state.connections:null);
 const leaderRank=Math.trunc(num(state.leader,81)), level=Math.trunc(num(state.level,125));
 if(leaderRank<1||leaderRank>200)throw new Error('Leader Level must be between 1 and 200');
 if(level<1||level>200)throw new Error('Character level must be between 1 and 200');
 const aw=Math.trunc(num(state.awakening,0)), limitBreak=Math.trunc(num(state.limitBreak,0));
 const currentPot=num(state.potential,0), pMax=maxPotential(db,leaderRank,monsterId);
 if(currentPot<0)throw new Error('Potential cannot be negative');
 const pRatio= Math.min(1, currentPot / Math.max(1,pMax));
 const noWarWins=Math.max(0,Math.trunc(num(state.warWins,0)));
 const fatigue=sub(1,Math.min(0.99999,mul(0.0125,noWarWins)));
 const base={},baseSteps={}, derived={},statSteps={};
 const sets=getSets(db,state);
 for(const stat of BASE){
  const B=num(monster[stat]);
  const intrinsic=add(add(mul(B,add(1,mul(.04,level))),mul(mul(18,leaderRank),limitBreak)),
    mul(mul(mul(pRatio,level)/200,B),add(30,mul(Math.max(0,leaderRank-60),1.3))));
  let itemBaseTotal=0;
  const itemParts={};
  for(const [slot,kind,item] of [['Memory','PostCard',state.memory],['Main','Accessory',state.main],['Sub 1','SubAccessory',state.subs[0]],['Sub 2','SubAccessory',state.subs[1]]]){
    const contribution=itemBase(db,item,kind,stat,leaderRank,monsterId);
    itemBaseTotal=add(itemBaseTotal,contribution.value);
    if(item?.id)itemParts[slot]={value:contribution.value,parts:contribution.parts};
  }
  let combined=add(intrinsic,itemBaseTotal);
  const a=connectionOverride(state,connections,stat,'baseOverrides');
  combined=add(combined,num(a.fixed,0));
  combined=add(combined,mul(num(a.rankScaled,0),leaderRank));
  combined=mul(combined,add(1,num(a.percent,0)/100));
  const researchPct=researchPercent(db,state,stat)/100;
  combined=mul(combined,add(1,researchPct));
  combined=mul(combined,num(state.finalBaseScalar,1));
  base[stat]=combined;
  baseSteps[stat]={raw:B,intrinsic,levelPart:mul(B,add(1,mul(.04,level))),limitBreakPart:mul(mul(18,leaderRank),limitBreak),potentialPart:mul(mul(mul(pRatio,level)/200,B),add(30,mul(Math.max(0,leaderRank-60),1.3))),itemBaseTotal,itemParts,researchPct,relationshipFixed:num(a.fixed,0),relationshipRankScaled:mul(num(a.rankScaled,0),leaderRank),relationshipPct:num(a.percent,0)/100,final:combined};
 }
 for(const stat of DERIVED){
  const combo=stat==='HP'?mul(add(base.Vitality,base.WillPower),.5):stat==='Atk'?mul(add(base.Strength,base.Intelligence),.5):stat==='PAtk'?base.Strength:stat==='PDef'?base.Vitality:stat==='MAtk'?base.Intelligence:base.WillPower;
  let flat=0,percentEquip=1;
  const components={};
  for(const [slot,item] of [['Memory',state.memory],['Main',state.main],['Sub 1',state.subs[0]],['Sub 2',state.subs[1]]]){
   const d=derivedFlat(db,slot==='Memory'?'memory':slot==='Main'?'main':'sub',item,stat);
   flat=add(flat,d);if(item?.id)components[slot]={flat:d,scalar:slot==='Memory'?memoryScalar(db,item,stat,monsterId):slot==='Main'?mainScalar(db,item,stat):subScalar(db,item,stat)};
  }
  let spiritFlat=0,spiritPercent=0;
  for(let i=0;i<state.spirits.length;i++){
   const spirit=state.spirits[i];const v=spiritValue(db,spirit,stat);
   spiritFlat=add(spiritFlat,v.flat);spiritPercent=add(spiritPercent,v.percent);
   if(spirit?.id)components[`Spirit ${i+1}`]={flat:v.flat,scalar:v.percent};
  }
  flat=add(flat,spiritFlat);
  percentEquip=add(percentEquip,memoryScalar(db,state.memory,stat,monsterId));
  percentEquip=add(percentEquip,mainScalar(db,state.main,stat));
  for(const sub of state.subs)percentEquip=add(percentEquip,subScalar(db,sub,stat));
  percentEquip=add(percentEquip,spiritPercent);
  const set=Object.fromEntries(Object.entries(sets).filter(([id])=>!options.excludeAllSets&&id!==options.excludeSet)),setCalc=setBonus(db,set,stat);
  percentEquip=add(percentEquip,setCalc.value);
  const afterEquip=mul(add(combo,flat),percentEquip);
  const a=connectionOverride(state,connections,stat,'derivedOverrides');
  const afterFixed=add(add(afterEquip,num(a.fixed,0)),mul(num(a.rankScaled,0),leaderRank));
  const rare=monster.Rarity==='SSR';
  const baseAw=rare?mul(.5,aw+1):mul(.1,aw);
  const charScalar=add(add(add(1,mul(.005,level)),mul(.16,limitBreak)),baseAw);
  const relationshipPct=num(a.percent,0)/100;
  const campusPct=num(a.campus,0)/100;
  const researchPct=researchPercent(db,state,stat)/100;
  const lastScalar=add(add(add(charScalar,relationshipPct),campusPct),researchPct);
  const preFatigue=mul(afterFixed,lastScalar);
  const preInt=sub(preFatigue,mul(preFatigue,Math.min(F(.99999),mul(.0125,noWarWins))));
  // Benchmark calibration: the in-game displayed battle stats match
  // rounding upward from the float32 final stat, for both independently
  // captured Minami states (559,279 and 559,507). This behavior has NOT
  // been tested on negative stats or other characters.
  const integer=Math.ceil(preInt);
  if(!Number.isSafeInteger(integer))throw new Error(`Invalid stat result: ${stat}`);
  derived[stat]=integer;
  statSteps[stat]={combo,flat,percentEquip,setCalc,afterEquip,afterFixed,charScalar,relationshipPct,campusPct,researchPct,lastScalar,fatigue,preInt,final:integer,components};
 }
 const power=DERIVED.reduce((s,stat)=>s+derived[stat],0);
 const effectiveResearch=Object.fromEntries(STAT_KEYS.map(s=>[s,researchPercent(db,state,s)]));
 return {leaderRank,level,awakening:aw,limitBreak,pMax,pRatio,base,baseSteps,derived,statSteps,sets,power,fatigue,effectiveResearch,connections};
}
function calculate(db,state,withAttribution=true){
 const main=core(db,state);
 if(!withAttribution)return main;
 const without=deepClone(state);
 without.memory.id='';without.main.id='';without.subs.forEach(s=>s.id='');without.spirits.forEach(s=>s.id='');
 const baseline=core(db,without);
 const noResearch=deepClone(state);noResearch.research={};
 const unresearched=core(db,noResearch);
 // Exact counterfactuals: remove just this building, preserving all other bonuses.
 const statDifference=other=>Object.fromEntries(STAT_KEYS.map(k=>[k,k in main.base?Math.ceil(main.base[k])-Math.ceil(other.base[k]):main.derived[k]-other.derived[k]]));
 const researchImpact={delta:main.power-unresearched.power,withoutPower:unresearched.power,stats:statDifference(unresearched)};
 const researchImpacts=Object.keys(db.Campus.Reports).map(id=>{
  const row=normalizeResearch(db,id,state.research?.[id]);
  const directStats=STAT_KEYS.filter(k=>RESEARCH_MAP[k]===id);
  const percent=main.effectiveResearch[directStats[0]]||0;
  const no=percent?core(db,{...state,research:{...state.research,[id]:{level:0,mode:'auto'}}}):main;
  return {id,level:row.level,mode:row.mode,directStats,percent,delta:main.power-no.power,stats:statDifference(no)};
 });
 const attribution=[{label:'Character + progression / connections / research',category:'Core',power:baseline.power,delta:baseline.power}];
 const delta=(label, category, mutated)=>{
  const calc=core(db,mutated);
  const stats=Object.fromEntries(DERIVED.map(x=>[x,main.derived[x]-calc.derived[x]]));
  attribution.push({label,category,power:main.power,delta:main.power-calc.power,stats});
 };
 for(const [label,path] of [['Memory','memory'],['Main equipment','main'],['Sub-equipment 1','subs.0'],['Sub-equipment 2','subs.1'],['Spirit 1','spirits.0'],['Spirit 2','spirits.1'],['Spirit 3','spirits.2']]){
   const x=deepClone(state);const item=path.includes('.')?path.split('.').reduce((acc,k)=>acc[k],x):x[path];
   if(item?.id){const name=item.id;item.id='';delta(`${label} · ${name}`,label.startsWith('Spirit')?'Spirit':'Equipment',x)}
 }
 for(const [label,path] of [['Memory runes','memory'],['Main runes','main'],['Sub 1 runes','subs.0'],['Sub 2 runes','subs.1']]){
  const item=path.includes('.')?path.split('.').reduce((acc,k)=>acc[k],state):state[path];if(!item?.id)continue;
  (item.runes||[]).forEach((id,i)=>{
    if(!id)return;
    const x=deepClone(state),target=path.includes('.')?path.split('.').reduce((acc,k)=>acc[k],x):x[path];
    target.runes[i]='';delta(`${label} #${i+1} · ${id}`,'Rune',x);
  });
 }
 const progression=[];
 const compare=(label,key,min,max)=>{
   const current=num(state[key]),step=current<max?1:0;
   const next=step?core(db,{...state,[key]:current+step}):null;
   const low=core(db,{...state,[key]:min});
   progression.push({label,key,current,next:step?current+step:null,delta:next?next.power-main.power:null,fromMinimum:main.power-low.power,minimum:min,potentialCapDelta:next?next.pMax-main.pMax:null});
 };
 compare('Leader Level','leader',1,200);compare('Character Level','level',1,maxCharacterLevel(db,state.monsterId||'MinamiSwim',state.limitBreak));compare('Limit Break','limitBreak',0,maxLimitBreak(db,state.monsterId||'MinamiSwim'));compare('Awakening','awakening',0,4);
 const noPotential=core(db,{...state,potential:0});
 const potStep=Math.min(1000,Math.max(0,main.pMax-num(state.potential)));
 const nextPot=core(db,{...state,potential:num(state.potential)+potStep});
 progression.push({label:'Potential',key:'potential',current:num(state.potential),next:potStep?num(state.potential)+potStep:null,delta:potStep?nextPot.power-main.power:null,fromMinimum:main.power-noPotential.power,minimum:0});
 const noFatigue=core(db,{...state,warWins:0});
 const nextFatigue=core(db,{...state,warWins:num(state.warWins)+1});
 progression.push({label:'Fatigue (Yakuza Royale)',key:'warWins',current:num(state.warWins),next:num(state.warWins)+1,delta:nextFatigue.power-main.power,fromMinimum:main.power-noFatigue.power,minimum:0});
 const researchUpgrades=Object.keys(db.Campus.Reports).map(id=>{
   const row=normalizeResearch(db,id,state.research?.[id]);const d=db.Campus.Reports[id];
   if(row.mode==='manual'||row.level>=RESEARCH_MAX)return {id,level:row.level,next:null,delta:null,cycleDelta:null,cycleLevel:null};
   const next=row.level===0?d.LevelOffset+1:row.level+1;
   const c=core(db,{...state,research:{...state.research,[id]:{mode:'auto',level:next}}});
   const cycleLevel=Math.min(RESEARCH_MAX,row.level===0?d.LevelOffset+3:row.level+3);
   const cycle=core(db,{...state,research:{...state.research,[id]:{mode:'auto',level:cycleLevel}}});
   return {id,level:row.level,next,delta:c.power-main.power,cycleLevel,cycleDelta:cycle.power-main.power};
 });
 const withoutConnections=core(db,{...state,connectionMode:'sets',connections:{owned:[],definitions:[]}});
 const connectionImpacts=main.connections.active.map(id=>{
  const no=core(db,{...state,connections:{...state.connections,selected:main.connections.active.filter(x=>x!==id)}});
  return {id,delta:main.power-no.power,stats:Object.fromEntries(STAT_KEYS.map(k=>[k,k in main.base?Math.ceil(main.base[k])-Math.ceil(no.base[k]):main.derived[k]-no.derived[k]]))};
 });
 const withoutSets=core(db,state,{excludeAllSets:true});
 const setImpacts=Object.entries(main.sets).filter(([id])=>db.BattleStatPresets.EquipableSetScalars[id]).map(([id,count])=>{
  const no=core(db,state,{excludeSet:id});
  return {id,count,thresholds:Object.entries(db.BattleStatPresets.EquipableSetScalars[id]).map(([pieces,t])=>({pieces:Number(pieces),stat:t.Stat,percent:t.Scalar*100,active:Number(pieces)<=count})),delta:main.power-no.power,stats:Object.fromEntries(DERIVED.map(k=>[k,main.derived[k]-no.derived[k]]))};
 });
 return {...main,baseline,attribution,researchImpact,researchImpacts,progression,researchUpgrades,connectionImpact:main.power-withoutConnections.power,connectionImpacts,setImpacts,setImpact:main.power-withoutSets.power};
}
window.ParanoizeEngine={NATIVE_CAPS,maxLimitBreak,maxCharacterLevel,equipmentLevelCap,maxEquipTrack,calculate,core,labels,STAT_KEYS,DERIVED,BASE,fmt,maxPotential,autoResearch,normalizeResearch,equipmentAllowed,validateEquipment,WEAPON_ELEMENT,connectionTotals,validateConnections,connectionProgress,mergeConnectionSeeds,importRelationshipDefinitions,SPIRIT_CATEGORIES,spiritCategoryAllowed,runeEligible,runeAllowed,runeStat,equipmentProgressionStats,equipmentProgressionEligible};
