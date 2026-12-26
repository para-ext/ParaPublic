/* Planner-to-battle contract. Uses the authoritative v0.6.7 engine without modifications. */
(function(root){
'use strict';
const DATA_VERSION='Research-20261215-v1.4.1';
function fighter(db,engine,account,character,slot,warWins,displayName){
 const m=db.Monster[character.monsterId];if(!m)throw Error('Unknown character '+character.monsterId);
 const state={...character,...(character.capturedAccount||account),monsterId:character.monsterId,warWins};
 const cap=engine.NATIVE_CAPS,check=(label,v,min,max)=>{if(!Number.isInteger(Number(v))||Number(v)<min||Number(v)>max)throw Error(`${label}: ${v} outside ${min}–${max}. Repair the saved build in the planner.`)};
 check('Leader',state.leader,1,cap.leader);check('Limit Break',state.limitBreak,0,engine.maxLimitBreak(db,character.monsterId));check('Character level',state.level,1,engine.maxCharacterLevel(db,character.monsterId,state.limitBreak));
 for(const [kind,item] of [['PostCard',state.memory],['Accessory',state.main],['SubAccessory',state.subs?.[0]],['SubAccessory',state.subs?.[1]]])if(item?.id){check(kind+' level',item.trackIndex,0,engine.maxEquipTrack(db,kind,item.id,state.leader));check(kind+' rank',item.peculiarity??0,0,state.leader);check(kind+' Resolve',item.history??0,0,cap.history);check(kind+' Aura',item.arcane??0,0,cap.arcane);}
 for(const spirit of state.spirits||[])if(spirit.id){const rarity=db.Spirit[spirit.id]?.Rarity,preset=db.BattleStatPresets.SpiritItemPresets[rarity],track=db.BattleStatPresets.SpiritItemScalars[String(preset?.LevelTrack)]||{};check('Accessory level',spirit.level,1,Math.min(cap.spirit,Math.max(1,...Object.keys(track).map(Number))));}
 const r=engine.calculate(db,state,false);
 const level=r.level,aw=r.awakening;
 if(!Number.isInteger(aw)||aw<0||aw>4)throw Error('Invalid awakening for '+character.monsterId);
 const unlocked=(ids,levels)=>(ids||[]).filter(id=>level>=(levels?.[id]??0));
 const canonical=displayName||character.monsterId,nickname=String(character.nickname||'').trim(),shortName=canonical.split(' — ')[0];
 const name=nickname&&nickname!==canonical&&nickname!==shortName?`${nickname} (${canonical})`:canonical;
 return {saveId:character.saveId,monsterId:character.monsterId,name,characterName:canonical,nickname,element:m.Element,slot,level,awakening:aw,warWins,power:r.power,stats:{...r.derived},baseAttributes:Object.fromEntries(Object.entries(r.base).map(([k,v])=>[k,Math.ceil(v)])),abilities:unlocked(m.ActiveSkills,m.ActiveSkillLevels),passiveSkills:unlocked(m.PassiveSkills,m.PassiveSkillLevels),uniqueSkill:m.UniqueSkills?.[aw]??null,build:JSON.parse(JSON.stringify(character))};
}
function squad(db,engine,roster,draft,side,displayName){
 if(!roster?.account||!Array.isArray(roster.characters))throw Error('Load a roster first');
 if(!Array.isArray(draft.slots)||![6,24].includes(draft.slots.length)||draft.slots.some(x=>typeof x!=='string')||!draft.slots.some(Boolean))throw Error(`${side}: assign 1–${draft.slots?.length===24?24:6} characters`);
 if(!Number.isInteger(draft.warWins)||draft.warWins<0||draft.warWins>10000)throw Error(`${side}: invalid fatigue`);
 const characters=draft.slots.filter(Boolean).map((id,i)=>{const c=roster.characters.find(x=>x.saveId===id);if(!c)throw Error(`${side}: missing build in slot ${i+1}`);return fighter(db,engine,roster.account,c,i+1,draft.warWins,displayName(c.monsterId));});
 return {name:side,label:draft.name||side,teamSpirit:4,account:JSON.parse(JSON.stringify(roster.account)),characters};
}
function snapshot(teams,seed,battleMode){if(!Number.isInteger(seed)||seed<0||seed>2147483647)throw Error('Seed must be an integer from 0 to 2147483647');return {schemaVersion:3,plannerVersion:'0.6.7',dataVersion:DATA_VERSION,seed,teams,...(battleMode?{battleMode}:{})};}
root.ParanoizeBattleSnapshot={fighter,squad,snapshot,DATA_VERSION};
})(typeof window!=='undefined'?window:globalThis);
