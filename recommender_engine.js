/* Capability-based team recommendation model. No battle simulation or game calls. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.ParanoizeRecommender=api;})(typeof window!=='undefined'?window:globalThis,()=>{
'use strict';
const selfHeal=/^(DesperateBite|FastDesperateBite|DoubleHPOnce|DreamDrain|PoisonDrain|SecondWind|TimeDrain|PurifyHealAllyAndSelf)/;
const externalHeal=/^(HealAlly50Percent|HealBombSingle|PurifyHealAllyAndSelf|HealLowestHP|HealEntry|HealPurifyLowestHPRevenge)/;
const cleanse=/^(PurifyAlly|PurifyHealAllyAndSelf|PurifyRandomRevenge|HealPurifyLowestHPRevenge)/;
const antidote=/^(AntidoteAlly|AntidoteAllEntry|PoisonSiphonBoss)/;
const giveTurn=/^(GiveTurn|TurnRevenge$|TimeSiphonBoss$)/;
const roleMap={carry:['poison_eater','time_strike','dream_hunt','survivor_fury','killing_spree'],support:['poison','sleep','tu_increase','external_heal','purify','antidote','give_turn','guard']};
// Investment tags describe stat/gear cost, carry payoff and unique awakening
// dependency independently. They are curated research judgments, not inferred
// from rarity, mechanics or the includeUnique toggle.
const investmentGroups=[
 {label:'Value at low stat / gear investment',ids:['investment_utility_low','investment_utility_high']},
 {label:'Payoff from carry investment',ids:['investment_carry_high','investment_carry_low']},
 {label:'Unique skill awakening dependency',ids:['investment_awakening_full','investment_awakening_partial','investment_awakening_none']}
];
const investmentIds=investmentGroups.flatMap(g=>g.ids);
// Extract magnitude only from explicit localized text or unambiguous DmgNNN
// cached configuration components. Unavailable magnitudes remain null.
function skillMagnitude(desc,data,components=[]){
 const damages=[...desc.matchAll(/(\d+(?:\.\d+)?)\s*x\s*damage/gi)].map(m=>Number(m[1]));
 const dmgComponent=components.map(v=>String(v).match(/^Dmg(\d+)$/)).find(Boolean);
 const damageMultiplier=damages[0]??(dmgComponent?Number(dmgComponent[1])/100:null);
 const healMatch=desc.match(/heal(?:s|ing)?\b[^.!\n]*?(\d+(?:\.\d+)?)%\s*(?:of\s+(?:their|his|her|the user's|its)?\s*)?(?:max\s*HP|HP)/i);
 const healPercent=healMatch?Number(healMatch[1]):/fully heals|heals[^.!\n]*?100%/i.test(desc)?100:null;
 const stunMatch=desc.match(/stun(?:s|ned)?\b[^.!\n]*?\bfor\s+(\d+)\s*TU/i);
 const unlock=String(data.UseCondition||'').match(/^TimeInCombat(\d+)$/);
 return {damageMultiplier,damageMultiplierHigh:desc.match(/damage increases to\s*(\d+(?:\.\d+)?)x/i)?Number(desc.match(/damage increases to\s*(\d+(?:\.\d+)?)x/i)[1]):damages.length>1?Math.max(...damages):null,damageMagnitudeSource:damages.length?'localized text':dmgComponent?'cached damage component':'unknown',
  healPercent,stunTU:stunMatch?Number(stunMatch[1]):null,unlockTU:unlock?Number(unlock[1]):0,sacrifice:components.includes('UserDies')||/sacrifices themselves/i.test(desc)};
}
function buildCatalog(db,ref,sections,loc){
 const out={};
 for(const [id,d] of Object.entries(db.Monster||{})){
  const evidence={},skillRecords=[];const skills=ref.characterAbilities?.[id]||{};
  const put=(tag,f)=>{(evidence[tag]??=[]).push(f);(f.tags??=[]).push(tag);};
  const seen=new Set();
  for(const type of ['Active','Passive','Unique'])for(const raw of skills[type]||[]){
   const key=type==='Unique'?raw.replace(/Lv\d+$/,''):raw;
   if(seen.has(key))continue;seen.add(key);
   const f=ref.abilityFamilies?.[key];if(!f)continue;
   const members=(skills[type]||[]).filter(k=>(type==='Unique'?k.replace(/Lv\d+$/,''):k)===key);
   const rawId=type==='Unique'?members.sort((a,b)=>(ref.abilities?.[b]?.awakeningVersion||0)-(ref.abilities?.[a]?.awakeningVersion||0))[0]:raw;
   const actual=ref.abilities?.[rawId]||{},data=actual.data||{};
   const info={id:key,name:f.name?.trim()||key,type,description:f.description||'',triggers:f.triggers||[],
    level:type==='Active'?(d.ActiveSkillLevels?.[raw]||1):type==='Passive'?(d.PassiveSkillLevels?.[raw]||1):null};
   const effects=f.effects||[];
   if(effects.includes('vs_poison'))put('poison_eater',info);
   if(effects.includes('vs_sleep'))put('dream_hunt',info);
   if(effects.includes('vs_tu'))put('time_strike',info);
   if(/Survivor/.test(key))put('survivor_fury',info);
   if(/^Bloodfury|^FastBloodfury/.test(key))put('killing_spree',info);
   if(key==='HoldGround')put('endure',info);
   if(selfHeal.test(key)||key==='LifeFlipSelf')put('self_heal',info);
   if(externalHeal.test(key)||key==='LifeFlipAllAlliesOnce')put('external_heal',info);
   if(cleanse.test(key))put('purify',info);
   if(antidote.test(key))put('antidote',info);
   if(giveTurn.test(key))put('give_turn',info);
   if(/^Counter(?:Once|Stance)$/.test(key))put('self_turn',info);
   if(effects.includes('protect'))put('guard',info);
   if(effects.includes('poison'))put('poison',info);
   if(effects.includes('sleep')&&!/^SleepRecover|^SleepHealBoss/.test(key))put('sleep',info);
   if(effects.includes('stun'))put('tu_increase',info);
   const desc=actual.description||info.description,rawTargets=data.Targeting||'';
   const magnitude=skillMagnitude(desc,data,actual.configComponents||[]);
   const targets=key==='HoldGround'||/^AutoGuard/.test(key)||/^Counter(?:Once|Stance)$/.test(key)?1:targetInfo(rawTargets,desc),damageKind=['Physical','Magical'].includes(data.DamageType)?'damage':data.DamageType==='NoDamage'?'no_damage':'unknown';
   const targetMode=/^AllEnem/i.test(rawTargets)?'all_enemies':/^\d+Enemy$/i.test(rawTargets)?'selective':/Enemy/i.test(rawTargets)?'forced':rawTargets?'non_enemy':'unknown';
   const chance=Number(desc.match(/(\d+(?:\.\d+)?)%\s*(?:success rate|chance|probability)/i)?.[1]??desc.match(/(?:chance|probability|success rate)\s*(?:of|:)?\s*(\d+(?:\.\d+)?)%/i)?.[1]??rawTargets.match(/(\d+)PercentEach/)?.[1]??100);
   const proc=type!=='Active'&&(info.tags||[]).some(t=>['sleep','poison','tu_increase','self_turn'].includes(t))&&/When attack(?:ing|ed)/i.test(desc);
   const trigger=type==='Active'?'active':proc?(/When attacking/i.test(desc)?'attack':'attacked'):(actual.triggerTags||info.triggers||[]).includes('entry')?'entry':(actual.triggerTags||info.triggers||[]).includes('death')?'death':'passive';
   const baseId=type==='Unique'?members.at(-1):null,base=ref.abilities?.[baseId];
   const baseDesc=base?.description||desc;
   const zeroVariant=base?{rawId:baseId,description:baseDesc,chance:statusChance(baseDesc,base.data?.Targeting||''),...skillMagnitude(baseDesc,base.data||{},base.configComponents||[])}:null;
   skillRecords.push({...info,zeroVariant,rawId,description:desc,targets,damageKind,targetMode,rawTargeting:rawTargets,rawDamageType:data.DamageType||'',tu:type==='Active'?(data.TUCost??null):null,spirit:type==='Active'?(data.SpiritCost??0):0,
    aiPriority:Number.isFinite(data.AIPriority)?data.AIPriority:null,useLimit:type==='Active'?(data.UseLimit??(/once per battle/i.test(desc)?1:0)):proc&&!/first time|once per battle/i.test(desc)?0:1,chance,qualityPercent:100,conditional:!!data.UseCondition||type!=='Active',condition:data.UseCondition||'',trigger,...magnitude,tags:info.tags||[]});

  }
  const l=loc.characters?.[id]||{};
  out[id]={id,name:l.displayName||id,rarity:d.Rarity,element:d.Element,boss:Object.prototype.hasOwnProperty.call(sections.bossPortraits||{},id),visible:d.Visible!==false,evidence,skillRecords};
 }
 return out;
}
const capabilityIds=['main_attack','basic_attack','special_ability','enablement_skill','mass_attack_opener','poison_active','poison_mass','poison_multi','poison_repeatable','poison_entry','poison_revenge','poison_eater_repeatable','poison_eater_limited','sleep_active','sleep_multi','sleep_repeatable','stun_active','stun_multi','tu_exposure_130','tu_exposure_200','poison_burst','sleep_burst','stun_burst','stun_repeatable','dream_hunt_burst','dream_hunt_repeatable','time_strike_burst','time_strike_repeatable','all_enemy_damage','sleep_disruption_mass','sleep_disruption_forced','sleep_disruption_optional_mass','selective_damage','selective_multi_damage','poison_selective_single','poison_disruptive','poison_single_only','endure_counter','endure_counter_sleep','endure_followup','protect_carry','protect_burst','critical_rescue','heal_repeatable','self_turn','sacrifice_damage','sacrifice_status','reserve_move','low_investment_utility','opener_utility'];
const reservedIds=[...investmentIds,...capabilityIds];
function targetInfo(raw,desc=''){
 if(/^All/.test(raw))return 'all';
 if(raw){const fixed=raw.match(/^(\d+)/);return fixed?Number(fixed[1]):1;}
 if(/all (?:active )?(?:enemies|teammates|allies)/i.test(desc))return 'all';
 if(/(?:killer|attacker) and another random enemy/i.test(desc))return 2;
 if(/teammate with the lowest HP/i.test(desc))return 1;
 const fixed=desc.match(/\b(\d+) (?:random |active )?(?:enemies|teammates|allies|targets)/i);
 if(fixed)return Number(fixed[1]);
 if(raw||/\b(?:an enemy|a teammate|random teammate|the attacker|the killer|one enemy|the user|this character)\b/i.test(desc))return 1;
 return null;
}
const defaultsStrategy={selfTurnCarryPercent:15,allyTurnCarryPenaltyPercent:15,archetype:'balanced',blendMode:'auto',blendThreshold:65,blendWeights:{balanced:100,stun:0,poison:0,sleep:0},attackProcPercent:75,colorDiversityWeight:0,sleepConflictThresholdPercent:150,sleepConflictPenalty:30,entryPercent:35,stageScaling:false,synergyStage:[100,100,100,100,100,100,100],coverageStage:[100,100,100,100,100,100,100],horizon:600,spirit:6,activeSlots:4,conditionalPercent:50,triggerPercent:35,criticalTargetPercent:30,tuRisk130Percent:10,tuRisk200Percent:20,independentCarryWeight:12,selfEnablingPercent:100,poisonRefreshPercent:35,stunConversionPercent:50,soloConditionPercent:20,balancedStatusCapPercent:25,balancedStunCapPercent:65,coreFitRetentionPercent:75,roleBalance:true,archetypeMin:2,mainBudget:2};
const strategyOf=state=>({...defaultsStrategy,...state.strategy});
const awakeningBudget=state=>state.includeUnique===false?0:Math.max(0,Math.min(6,Math.floor(Number(state.awakeningBudget??6)||0)));
const uniqueEnabled=(state,id,rarity)=>state.includeUnique!==false&&(['R','SR'].includes(rarity)||(state._awakened?.[id]??(awakeningBudget(state)>0)));
const withAwakening=(state,selected,ids)=>({...state,_awakened:Object.fromEntries(ids.map(id=>[id,selected.includes(id)]))});

function skillsFor(c,state){
 if(!c)return [];
 const overrides=state.skillOverrides?.[c.id]||{};
 const entryUses=state._entryUses?.[c.id];
 const rows=(c.skillRecords||[]).filter(s=>(s.type!=='Unique'||state.includeUnique!==false&&(uniqueEnabled(state,c.id,c.rarity)||s.zeroVariant))&&(s.trigger!=='entry'||entryUses!==0)).map(s=>s.type==='Unique'&&!uniqueEnabled(state,c.id,c.rarity)?{...s,...s.zeroVariant}:s).map(s=>({...s,...(overrides[s.id]||{}),original:s,overridden:!!overrides[s.id],...(s.trigger==='entry'&&entryUses!==undefined?{entryUses}:{})}));
 for(const s of rows){s.nominalTags=s.tags.slice();s.tags=s.tags.filter(t=>!applicationTags.includes(t)||(s.chance??100)>=50||t==='tu_increase'&&(s.chance??100)>0);s.classification=classifySkill(s);}
 const selective=rows.some(s=>s.type==='Active'&&s.targetMode==='selective'&&s.tags.includes('dream_hunt'));
 return rows.map(s=>{
  if(s.trigger==='attack')s.procSources=rows.filter(a=>a.type==='Active'&&a.damageKind==='damage'&&a.tu>0&&(!s.tags.includes('sleep')||a.targetMode==='selective'||a.tags.includes('dream_hunt')));
  // An optional mass attack is a smaller risk when the kit includes an
  // independently usable selective Dream Hunt. Not an AI-use guarantee.
  if(selective&&s.type==='Active'&&s.targetMode==='all_enemies'&&s.damageKind==='damage'&&!s.tags.includes('dream_hunt'))s.optionalMass=true;
  if(s.tags.includes('killing_spree'))s.killReadiness=killReadiness(rows,s,strategyOf(state));
  if(s.tags.includes('external_heal')&&s.targets===1&&rows.some(a=>a.tags.includes('endure'))&&/or the user|or themselves|and the user|and themselves/i.test(s.description))s.allyHealFactor=/or the user|or themselves/i.test(s.description)?.35:.85;
  return s;
 });
}
const carryDamageTags=['poison_eater','time_strike','dream_hunt','survivor_fury','killing_spree'];
const applicationTags=['poison','sleep','tu_increase'];
function classifySkill(s){
 if(s.type!=='Active')return 'triggered';
 if(s.damageKind!=='damage'&&s.tags.some(t=>['self_heal','self_turn','give_turn','guard','purify','antidote'].includes(t))&&!s.sacrifice)return 'enablement_skill';
 if(s.sacrifice||s.useLimit>0||s.spirit>0)return 'special_ability';
 if(s.damageKind!=='damage')return 'enablement_skill';
 return (s.damageMultiplier??0)>=3&&s.tu>0?'main_attack':'basic_attack';
}
function statusChance(desc,raw='',fallback=100){
 return Number(desc.match(/(\d+(?:\.\d+)?)%\s*(?:success rate|chance|probability)/i)?.[1]??desc.match(/(?:chance|probability|success rate)\s*(?:of|:)?\s*(\d+(?:\.\d+)?)%/i)?.[1]??raw.match(/(\d+)PercentEach/)?.[1]??fallback);
}
function conditionalPayoff(s){return s.tags.some(t=>['poison_eater','dream_hunt','time_strike','killing_spree','survivor_fury'].includes(t));}
function earlyAttack(s){return s.type==='Active'&&s.damageKind==='damage'&&!s.sacrifice&&!s.unlockTU&&!s.conditional&&!conditionalPayoff(s);}
function planFor(c,state){return state._planning?.[c?.id]||{};}
function roleName(c,state){const role=planFor(c,state).role;return ['carry','assassin','secondary','support'].includes(role)?role:'auto';}

const protectDamage=s=>s.tags.some(t=>t==='survivor_fury'||t==='killing_spree');
const sustainableProtect=s=>s.type==='Active'&&s.damageKind==='damage'&&protectDamage(s)&&s.useLimit===0&&s.spirit===0&&s.tu>0&&!s.sacrifice;
function mainCarrySkill(s,p){return classifySkill(s)==='main_attack'&&p.horizon>(s.unlockTU||0);}
function skillCapabilities(s){
 const out=new Set(),active=s.type==='Active',multi=s.targets==='all'||s.targets>1,free=s.useLimit===0&&s.spirit===0&&!s.sacrifice;if(active)out.add(classifySkill(s));
 // Burst here means bounded/paid multi-target application or an event
 // trigger; sustained means free, uncapped active. Conditions are retained
 // in the quality model; a tag is not a guarantee of AI use.
 for(const [tag,prefix] of [['poison','poison'],['sleep','sleep'],['tu_increase','stun']]){
  if(!s.tags.includes(tag))continue;
  if(active){out.add(prefix+'_active');if(multi)out.add(prefix+'_multi');if(free)out.add(prefix+'_repeatable');}
  if((active&&(multi||s.sacrifice)&&!free)||s.trigger==='entry'||s.trigger==='death'||s.trigger==='attack'&&s.useLimit>0)out.add(prefix+'_burst');
  if(['attack','attacked'].includes(s.trigger)&&s.useLimit===0&& (s.trigger!=='attack'||(s.procSources||[]).some(a=>a.spirit<=0&&a.useLimit===0&&!a.sacrifice)))out.add(prefix+'_repeatable');
 }
 if(s.tags.includes('poison')){
  out.add('endure_counter');
  if(active&&s.targetMode==='selective'&&s.targets===1)out.add('poison_selective_single');
  else out.add('poison_disruptive');
  if(active&&s.targets==='all')out.add('poison_mass');
  if(s.trigger==='entry')out.add('poison_entry');if(s.trigger==='death')out.add('poison_revenge');
 }
 for(const tag of ['poison_eater','dream_hunt','time_strike'])if(s.tags.includes(tag)&&active)out.add(free?tag+'_repeatable':tag==='poison_eater'?'poison_eater_limited':tag+'_burst');
 // User-confirmed AI prefers awake targets for ordinary selected attacks.
 // Target count is not a proxy for damage: mass Sleep and ally-wide utilities
 // are not damaging mass attacks. Dream Hunt deliberately exploits Sleep.
 const dream=s.tags.includes('dream_hunt');
 if(s.damageKind==='damage'){
  if(s.targetMode==='all_enemies'){
   out.add('all_enemy_damage');if(earlyAttack(s)){out.add('mass_attack_opener');out.add('endure_counter');}if(!dream)out.add(s.optionalMass||s.sacrifice?'sleep_disruption_optional_mass':'sleep_disruption_mass');
  }else if(s.targetMode==='forced'&&!dream)out.add('sleep_disruption_forced');
  else if(active&&s.targetMode==='selective'&&Number.isInteger(s.targets)){
   out.add('selective_damage');if(s.targets>1)out.add('selective_multi_damage');
   // Follow-up damage can finish an ordinary Endure survivor at 1 HP;
   // it does not ignore Endure. Dream Hunt and poison are handled separately.
   if(earlyAttack(s)){out.add('endure_followup');if(s.targets>1)out.add('endure_counter');}
  }
 }
 if(s.tags.includes('self_turn'))out.add('self_turn');
 if(s.sacrifice&&s.damageKind==='damage')out.add('sacrifice_damage');
 if(s.sacrifice&&s.tags.some(t=>['sleep','poison','tu_increase'].includes(t)))out.add('sacrifice_status');
 if(active&&/\b(?:retreat|swap)\b/i.test(s.name)&&s.damageKind!=='damage')out.add('reserve_move');
 if(s.sacrifice||out.has('reserve_move')||active&&s.useLimit===1&&s.tags.includes('give_turn'))out.add('opener_utility');
 if(s.sacrifice||out.has('reserve_move')||s.tags.some(t=>['give_turn','purify','antidote','sleep','poison','tu_increase','guard'].includes(t)))out.add('low_investment_utility');
 if(active&&!s.sacrifice&&s.useLimit!==1&&s.tags.includes('external_heal'))out.add('heal_repeatable');
 if(s.id==='LifeFlipAllAlliesOnce'||s.trigger==='death'&&s.tags.includes('external_heal')&&(s.healPercent??0)>=75)out.add('critical_rescue');
 if(protectDamage(s)&&active)out.add(sustainableProtect(s)?'protect_carry':'protect_burst');
 if(active&&!s.sacrifice&&s.useLimit!==1&&s.tu>=130)out.add('tu_exposure_130');if(active&&!s.sacrifice&&s.useLimit!==1&&s.tu>=200)out.add('tu_exposure_200');
 return out;
}
function derivedCapabilities(c,state){
 const out=new Set();for(const s of skillsFor(c,state))for(const t of skillCapabilities(s))out.add(t);
 return out;
}
function capabilityTargets(s,settings,tag){
 if(['self_heal','endure','guard'].includes(tag))return 1;
 if(['critical_rescue','external_heal'].includes(tag)&&s.id==='LifeFlipAllAlliesOnce')return Math.max(0,settings.activeSlots-1);
 return s.targets==='all'?settings.activeSlots:s.targets;
}
function resourceLimit(s,p){
 if(s.type!=='Active')return s.trigger==='entry'?(s.entryUses??1):s.useLimit||Infinity;
 return Math.min(s.useLimit||Infinity,s.sacrifice?1:Infinity,s.spirit>0?Math.floor(p.spirit/s.spirit):Infinity);
}
function castLimit(s,p){
 if(s.type!=='Active')return s.trigger==='entry'?(s.entryUses??1):1;
 const wait=s.unlockTU||0,available=Math.max(0,p.horizon-wait);
 if(!available)return 0;
 if(s.sacrifice||s.useLimit===1||skillCapabilities(s).has('reserve_move'))return 1;
 if(!(s.tu>0))return 0;
 // A gated active can start when its prerequisite time is reached.
 // Other skills retain the established complete-TU-cycle estimate.
 return wait?Math.ceil(available/s.tu):Math.floor(available/s.tu);
}
function impactFor(s,tag){
 const damageTags=[...carryDamageTags,'carry','protect_carry','protect_burst','poison_eater_repeatable','poison_eater_limited','dream_hunt_burst','dream_hunt_repeatable','time_strike_burst','time_strike_repeatable','selective_damage','selective_multi_damage','all_enemy_damage'];
 if(damageTags.includes(tag))return s.damageMultiplier==null?1:s.damageMultiplier/4;
 if(tag==='critical_rescue')return s.id==='LifeFlipAllAlliesOnce'?1.2:(s.healPercent??0)/50;
 if(tag==='sacrifice_damage')return s.damageMultiplier==null?1:s.damageMultiplier/4;
 if(['external_heal','self_heal','heal_repeatable'].includes(tag)&&/^LifeFlip/.test(s.id))return 1.2;
 if(['external_heal','self_heal','heal_repeatable'].includes(tag))return (s.healPercent==null?1:s.healPercent/50)*(tag==='self_heal'?1:s.allyHealFactor??1);
 if(tag==='tu_increase'||tag.startsWith('stun_'))return s.stunTU==null?1:s.stunTU/100;
 // Applying poison or sleep does not become stronger merely because the
 // attack that applies it has a higher damage multiplier.
 return 1;
}
function exposureFactor(s,p){
 if(s.type!=='Active'||s.useLimit===1||s.sacrifice)return 1;
 return 1-(s.tu>=200?p.tuRisk200Percent:s.tu>=130?p.tuRisk130Percent:0)/100;
}
function conditionFactor(s,p){
 if(/^LifeFlip/.test(s.id))return p.criticalTargetPercent/100;
 if(s.tags?.includes('killing_spree')&&s.killReadiness!=null)return s.killReadiness;
 return s.conditional?p.conditionalPercent/100:1;
}
function assessment(s,p,tag=s.tags?.[0]||''){
 const targets=capabilityTargets(s,p,tag),magnitude=impactFor(s,tag),manual=(s.qualityPercent??100)/100,risk=exposureFactor(s,p);
 if(s.trigger==='attack'||s.trigger==='attacked'){
  const reliability=(s.chance??100)/100*(s.trigger==='attack'?p.attackProcPercent:p.triggerPercent)/100;
  let best={opportunities:0,casts:0,targetsResolved:null};
  if(s.trigger==='attack'){
   for(const a of s.procSources||[]){
    const n=s.targets!=null?targets:a.targets==='all'?p.activeSlots:a.targets;
    if(n==null||!(a.tu>0))continue;
    const casts=Math.min(s.useLimit||Infinity,resourceLimit(a,p),castLimit(a,p));
    const ops=casts*n*reliability*conditionFactor(a,p)*exposureFactor(a,p);
    if(ops>best.opportunities||best.targetsResolved==null)best={opportunities:ops,casts,targetsResolved:n};
   }
   if((tag==='tu_increase'||tag.startsWith('stun_'))&&s.useLimit===0){
    const free=(s.procSources||[]).filter(a=>a.spirit<=0&&a.useLimit===0&&!a.sacrifice);
    const delayed=free.filter(a=>a.unlockTU>0&&a.unlockTU<p.horizon&&mainCarrySkill(a,p)).sort((a,b)=>a.unlockTU-b.unlockTU||a.aiPriority-b.aiPriority)[0];
    const base=free.filter(earlyAttack).sort((a,b)=>((b.targets==='all'?p.activeSlots:b.targets||1)/b.tu)-((a.targets==='all'?p.activeSlots:a.targets||1)/a.tu))[0];
    if(base){
     const start=delayed?delayed.unlockTU:p.horizon,targetsOf=a=>a.targets==='all'?p.activeSlots:a.targets||1;
     const opening=start/base.tu,late=delayed?(p.horizon-start)/delayed.tu:0;
     // Mix opening basic attacks and the unlocked primary attack. Fractional casts
     // are expected opportunities, not additional discrete legal casts.
     const opportunities=(opening*targetsOf(base)*exposureFactor(base,p)+late*(delayed?targetsOf(delayed)*exposureFactor(delayed,p):0))*reliability;
     best={opportunities,casts:opening+late,targetsResolved:targetsOf(base),procPhases:delayed?[{name:base.name,tu:start},{name:delayed.name,tu:p.horizon-start}]:[{name:base.name,tu:p.horizon}]};
    }
   }
  }else if(targets!=null){
   const casts=Math.min(s.useLimit||Infinity,Math.floor(p.horizon/160));
   best={opportunities:casts*targets*reliability,casts,targetsResolved:targets};
  }
  return {...s,...best,resourceCasts:s.useLimit||Infinity,probability:reliability,impactFactor:magnitude,qualityOpportunities:best.opportunities*magnitude*manual,tuRisk:'',procEstimate:true};
 }
 const resourceCasts=s.type==='Active'||s.trigger==='entry'?resourceLimit(s,p):1,timeCasts=castLimit(s,p);
 const casts=Math.min(resourceCasts,timeCasts);
 const persistent=s.type!=='Active'&&['guard','endure'].includes(tag);
 // Delayed Sleep application cannot supply the opening Dream Hunt cycle. A
 // selected reinforcement is credible but still discounted for late entry.
 const statusTiming=tag==='sleep'||tag.startsWith('sleep_')?s.unlockTU?Math.max(0,1-s.unlockTU/p.horizon):1:1;
 const entryReliability=tag==='sleep'||tag.startsWith('sleep_')?Math.min(1,p.entryPercent/100*10/7):p.entryPercent/100;
 const probability=(s.chance??100)/100*(persistent?1:s.type==='Active'?(conditionFactor(s,p)*statusTiming):s.trigger==='entry'?entryReliability:p.triggerPercent/100);
 return {...s,targetsResolved:targets,resourceCasts,casts,probability,opportunities:targets==null?null:casts*targets*probability,impactFactor:magnitude,
  qualityOpportunities:targets==null?null:casts*targets*probability*magnitude*manual*risk,persistent,exposureFactor:risk,
  tuRisk:risk<1?'Repeatable TU exposure ×'+risk.toFixed(2):''};
}
function sustainedProtectQuality(s,p){
 if(!sustainableProtect(s))return 0;
 const available=Math.max(0,p.horizon-(s.unlockTU||0))/p.horizon;
 const targets=capabilityTargets(s,p,'protect_carry');
 if(targets==null)return 0;
 // Normalized against 0.5 reference damage-opportunities per 160TU.
 // Unlike a bounded nuke, sustainable rate remains available after startup.
 return targets*impactFor(s,'protect_carry')*160/s.tu*available*(s.chance??100)/100*conditionFactor(s,p)*exposureFactor(s,p)*(s.qualityPercent??100)/100/.5;
}
// Finite planning horizon and common TU/spirit budget per capability. Each
// gated ability also has its own post-unlock cast ceiling. This is a
// conditional opportunity envelope, not a simulated turn sequence.
// Self-enabled damage uses a shared action/MP budget. Supply comes only from
// this character; no other teammate's status application is credited.
const independentPairs=[['poison_eater','poison'],['dream_hunt','sleep'],['time_strike','tu_increase']];
const clamp01=x=>Math.min(1,Math.max(0,x));
// Relative AI priority is evidence of competing actions, not a targeting
// simulation. A limited opener cannot suppress a main attack for a full fight.
function aiOpportunityFactor(skill,rows,p,stage='sustained',context={}){
 if(skill.type!=='Active'||!Number.isFinite(skill.aiPriority))return 1;
 let pressure=0;
 for(const other of rows){
  if(other.id===skill.id||other.type!=='Active'||!Number.isFinite(other.aiPriority)||other.aiPriority>=skill.aiPriority||!resourceLimit(other,p))continue;
  if(other.unlockTU&&(stage==='opening'||other.unlockTU>=(p.horizon||600)))continue;
  const limited=other.useLimit>0||other.spirit>0;
  
  let availability=other.conditional?.30:.85;
  if(conditionalPayoff(other))availability=other.tags.includes('killing_spree')?0:other.tags.includes('survivor_fury')?(stage==='opening'?0:.30):.45;
  if(other.damageKind!=='damage')availability*=.55;
  if(other.sacrifice&&stage==='opening')availability=1;
  if(limited)availability*=stage==='opening'?Math.min(1,resourceLimit(other,p)/2):Math.min(.55,resourceLimit(other,p)*Math.max(0,other.tu||0)/Math.max(1,p.horizon));
  // Different higher-priority actions compete for the same turns; bounded aggregate.
  pressure=1-(1-pressure)*(1-Math.min(.9,availability));
 }
 return Math.max(.65,1-.35*pressure);
}
// Opening damage is a heuristic of opportunities to finish two enemies, not a predicted kill probability.
// Early kill activation: bounded action sequence, shared TU/MP and use limits.
// Relative finish opportunities, NOT a simulated probability of securing kills.
function killReadiness(rows,main,p,contextSupply={}){
 const openingWindow=Math.min(330,p.horizon*.55),need=Number(main.condition?.match(/Has(\d+)Kills/)?.[1]||2),enemy=contextSupply._enemy||{},investment=contextSupply._investment??1;
 const candidates=rows.filter(s=>s.type==='Active'&&s.damageKind==='damage'&&!s.sacrifice&&!s.unlockTU&&!s.tags.includes('killing_spree')&&s.damageMultiplier!=null&&s.tu>0&&resourceLimit(s,p)>0);
 const usable=candidates.filter(s=>!s.conditional||s.tags.some(t=>['poison_eater','dream_hunt','time_strike'].includes(t)));
 let progress=0;
 function walk(time,mp,uses,value,broad,setup,depth){
  progress=Math.max(progress,value);if(depth>=4||time>=openingWindow||value>=need*1.35)return;
  for(let i=0;i<usable.length;i++){
   const s=usable[i];if(uses[i]>=(s.useLimit||Infinity)||s.spirit>mp)continue;
   const payoff=s.tags.find(t=>['poison_eater','dream_hunt','time_strike'].includes(t)),app={poison_eater:'poison',dream_hunt:'sleep',time_strike:'tu_increase'}[payoff];
   const n=s.targets==='all'?p.activeSlots:(s.targets||1);
   const passive=app?rows.filter(q=>q.type!=='Active'&&q.tags.includes(app)&&!q.unlockTU).reduce((v,q)=>Math.max(v,(q.chance??100)/100*(q.trigger==='entry'?.42:.18)),0):0;
   const ready=(app?Math.min(.9,(contextSupply[app]||0)+passive+(setup[app]||0)):1)*(s.conditional&&!/^Has[0-9]+Kills$/.test(s.condition)?p.conditionalPercent/100:1);
   const strength=Math.min(1,s.damageMultiplier/3)**1.45;
   const guard=enemy.guard&&s.targetMode!=='all_enemies'?(n>1?.76:.60):1;
   const finish=enemy.endure?(broad>.6?.86:s.damageMultiplier>=3?.62:.48):1;
   const reach=n===1?.73+.17*Math.min(1,broad+(contextSupply._clear||0)):n>=2?1:1;
   const timing=1-.45*time/openingWindow,heal=enemy.heal?.87:1;
   const gain=strength*n*reach*ready*(s.chance??100)/100*exposureFactor(s,p)*aiOpportunityFactor(s,rows,p,'opening')*guard*finish*heal*investment*timing;
   const next={...setup};for(const t of applicationTags)if(s.tags.includes(t))next[t]=Math.min(.85,(next[t]||0)+.26*n*(s.chance??100)/100);
   if(app==='sleep')next.sleep=Math.max(0,(next.sleep||0)-.4*n);
   const u=uses.slice();u[i]++;
   walk(time+s.tu,Math.min(p.spirit,mp-(s.spirit||0)),u,value+gain,broad+(n>1?strength:0),next,depth+1);
  }
 }
 walk(0,p.spirit,usable.map(()=>0),0,0,{},0);
 return Math.min(.95,.10+.78*Math.min(1,progress/need));
}
function carryProfile(c,state,contextSupply={}){
 const p=strategyOf(state),rows=skillsFor(c,state),active=rows.filter(s=>s.type==='Active');
 const main=active.filter(s=>mainCarrySkill(s,p)),special=active.filter(s=>classifySkill(s)==='special_ability'&&s.damageKind==='damage'&&!s.sacrifice&&(s.damageMultiplier??0)>=2.5);
 const endure=rows.some(s=>s.tags.includes('endure')),heal=rows.some(s=>s.tags.includes('self_heal')),turn=rows.some(s=>s.tags.includes('self_turn'));
 const n=s=>s.targets==='all'?p.activeSlots:(s.targets||1);
 const survival=Math.min(1.15,.68+(endure?.22:0)+(heal?.15:0)+(turn?.08:0));
 const statusSupply=tag=>Math.max(0,...rows.filter(s=>s.tags.includes(tag)&&!s.unlockTU).map(s=>{const a=assessment(s,p,tag);const cap=s.trigger==='active'?(s.spirit>0||s.useLimit>0?(s.targets==='all'||s.targets>1?.48:.22):(s.targets==='all'||s.targets>1?.75:.55)):s.trigger==='attack'?.88:s.trigger==='entry'?.50:.30;return Math.min(cap,(a.qualityOpportunities||0)/(tag==='sleep'?5:tag==='poison'?3:5));}));
 const readiness=(s,withAllies)=> {
  if(s.tags.includes('killing_spree')){const plan=planFor(c,state),invest=plan.tier==='low'?.7:plan.tier==='mid'?.9:1;return killReadiness(rows,s,p,{...(withAllies?contextSupply:{}),_investment:invest});}
  if(s.unlockTU)return Math.max(0,1-s.unlockTU/p.horizon+.08)*survival;
  const needed=s.tags.find(t=>['poison_eater','dream_hunt','time_strike'].includes(t));
  if(needed){const supply={poison_eater:'poison',dream_hunt:'sleep',time_strike:'tu_increase'}[needed];const own=statusSupply(supply);return Math.min(1,.10+own+(withAllies?contextSupply[supply]||0:0));}
  return s.conditional?.35:1;
 };
 const ownClear=Math.max(0,...active.filter(earlyAttack).filter(s=>n(s)>1).map(s=>Math.min(1,n(s)*(s.damageMultiplier||0)/3*100/s.tu)));
 const records=main.map(s=>{const aiFactor=aiOpportunityFactor(s,rows,p),base=n(s)*(s.damageMultiplier||0)/4*160/s.tu*exposureFactor(s,p)*(s.chance??100)/100*(s.qualityPercent??100)/100*aiFactor;
  const efficiency=clear=>n(s)===1?.64+.16*Math.min(1,clear):n(s)===2?1.10:1.13;
  const rate=base*efficiency(ownClear+(contextSupply._clear||0)),soloRate=base*efficiency(ownClear);
  return {id:s.id,name:s.name,condition:s.condition||'',requirement:s.tags.find(t=>carryDamageTags.includes(t))||'none',unlockTU:s.unlockTU||0,targets:n(s),targetFactor:efficiency(ownClear+(contextSupply._clear||0)),readiness:readiness(s,true),soloReadiness:readiness(s,false),rate,aiFactor,quality:rate*readiness(s,true)*survival,solo:soloRate*readiness(s,false)*survival};});
 const sustained=Math.min(2,Math.max(0,...records.map(r=>r.quality))),independent=Math.min(1.6,Math.max(0,...records.map(r=>r.solo)));
 const specialDetails=special.map(s=>{
  const a=assessment(s,p,'carry'),payoff=s.tags.find(t=>['poison_eater','dream_hunt','time_strike'].includes(t)),supply={poison_eater:'poison',dream_hunt:'sleep',time_strike:'tu_increase'}[payoff];
  const soloAvailability=payoff?Math.min(1,.10+statusSupply(supply)):1;
  const availability=payoff?Math.min(1,soloAvailability+(contextSupply[supply]||0)):1;
  const raw=(a.qualityOpportunities||0)/(p.horizon/160)*aiOpportunityFactor(s,rows,p,'opening');
  return {name:s.name,availability,soloAvailability,quality:raw*availability,solo:raw*soloAvailability};
 });
 const burst=Math.min(1.6,Math.max(0,...specialDetails.map(r=>r.quality))),burstIndependent=Math.min(1.6,Math.max(0,...specialDetails.map(r=>r.solo)));
 const manual=roleName(c,state);
 return {role:manual!=='auto'?manual:main.length?(sustained>=.30?'carry':Math.max(...records.map(r=>r.rate))>=.70?'conditional carry':'secondary'):burst>=.35?'assassin':'support',sustained,independent,burst,burstIndependent,specialDetails,main:records,special:special.map(s=>s.name),endure,heal};
}
function independentCarryAssessment(c,state){
 const empty={quality:0,unconditional:0,selfEnabled:0,situational:0,route:'none',routes:[]};
 if(!c)return empty;
 const p=strategyOf(state),rows=skillsFor(c,state),tags=tagsFor(c,state);
 const active=rows.filter(s=>s.type==='Active'&&!s.sacrifice&&s.tu>0);
 const enemyTargets=s=>Math.min(p.activeSlots,capabilityTargets(s,p,'carry')||0);
 const reliable=s=>clamp01((s.chance??100)/100)*Math.max(0,(s.qualityPercent??100)/100);
 const isPayoff=s=>independentPairs.some(([t])=>s.tags.includes(t));
 const damage=s=>s.damageKind==='damage'&&s.damageMultiplier!=null?enemyTargets(s)*impactFor(s,'carry')*exposureFactor(s,p)*reliable(s):0;
 const all=active.filter(s=>s.damageKind==='damage'&&s.damageMultiplier!=null&&!isPayoff(s));
 const rate=s=>Math.min(1,resourceLimit(s,p)/Math.max(1,p.horizon/s.tu))*damage(s)*160/s.tu;
 const fallback=Math.max(0,...all.filter(s=>!s.unlockTU&&!s.tags.includes('killing_spree')&&!s.conditional).map(rate));
 // Only truly free fallback attacks can fill the remaining budget of a
 // setup/payoff plan, because that plan may already have used all MP.
 const freeFallback=Math.max(0,...all.filter(s=>!s.unlockTU&&!s.tags.includes('killing_spree')&&!s.conditional&&s.useLimit===0&&s.spirit<=0).map(s=>damage(s)*160/s.tu));
 const unconditionalRaw=Math.max(fallback,...all.filter(s=>s.useLimit===0&&resourceLimit(s,p)>=2&&s.condition!=='IsAlone').map(s=>{
  const available=Math.max(0,p.horizon-(s.unlockTU||0))/p.horizon;
  const condition=s.tags.includes('killing_spree')?(s.killReadiness??.25):s.unlockTU?1:conditionFactor(s,p);
  return rate(s)*available*condition+fallback*(1-available);
 }));
 // Limited or situational alternatives can help, but cannot be treated as
 // unlimited carry attacks. Alone-only skills get a separate endgame window.
 let situationalRaw=0,situationalSkill=null;
 for(const a of all){
  if(a.unlockTU||a.tags.includes('killing_spree')||!a.conditional&&a.useLimit===0&&a.spirit<=0)continue;
  if(resourceLimit(a,p)<2||castLimit(a,p)<2)continue;
  const availability=a.condition==='IsAlone'?p.soloConditionPercent/100:conditionFactor(a,p);
  const casts=Math.min(resourceLimit(a,p),castLimit(a,p),p.horizon*availability/a.tu);
  const v=casts*damage(a)*160/p.horizon+freeFallback*Math.max(0,1-casts*a.tu/p.horizon);
  if(v>situationalRaw){situationalRaw=v;situationalSkill={name:a.name,casts,possibleCasts:Math.min(resourceLimit(a,p),castLimit(a,p)),availablePercent:availability*100};}
 }
 const routes=[];
 for(const [payoffTag,supplyTag] of independentPairs){
  if(!tags.has(payoffTag)||!tags.has(supplyTag))continue;
  const payoffs=active.filter(a=>a.tags.includes(payoffTag)&&a.damageMultiplier!=null&&!a.unlockTU);
  const conversion=s=>supplyTag==='tu_increase'?clamp01((s.stunTU??100)/130)*p.stunConversionPercent/100:1;
  // Entry can enable the character itself; death/revenge cannot.
  const entries=rows.filter(a=>a.tags.includes(supplyTag)&&a.trigger==='entry').map(a=>({name:a.name,supply:enemyTargets(a)*reliable(a)*p.entryPercent/100*conversion(a)*(a.entryUses??1)}));
  const attacked=rows.filter(a=>a.tags.includes(supplyTag)&&a.trigger==='attacked').map(a=>({name:a.name,supply:Math.max(0,assessment(a,p,supplyTag).opportunities||0)*Math.max(0,(a.qualityPercent??100)/100)*conversion(a)}));
  const attackProc=rows.filter(a=>a.tags.includes(supplyTag)&&a.trigger==='attack');
  const passiveSupply=entries.concat(attacked).reduce((n,a)=>n+a.supply,0);
  const setup=active.filter(a=>!a.unlockTU&&!isPayoff(a)).map(a=>{
   const direct=a.tags.includes(supplyTag)?enemyTargets(a)*reliable(a)*conditionFactor(a,p)*conversion(a):0;
   // An actual ordinary attack can trigger an application, not an imagined
   // separate free attack. Do not credit future payoffs as their own setup.
   const proc=a.damageKind==='damage'?attackProc.reduce((n,q)=>n+Math.min(enemyTargets(a),q.targets==null?enemyTargets(a):enemyTargets(q))*reliable(q)*p.attackProcPercent/100*conditionFactor(a,p)*conversion(q)/Math.max(1,q.useLimit?Math.floor(p.horizon/a.tu)/q.useLimit:1),0):0;
   const supply=Math.min(p.activeSlots,direct+proc);
   return {skill:a,supply,damage:damage(a)*conditionFactor(a,p),repeatable:a.useLimit===0&&a.spirit<=0};
  }).filter(x=>x.supply>0);
  const loss=supplyTag==='poison'?clamp01(p.poisonRefreshPercent/100):1;
  // Expected available applications are stock, not total hit count. Poison
  // may persist across several hits; sleep is consumed by every damaging hit.
  // Stun uses a conservative single-payoff window and conversion assumption.
  function fundedHits(casts,targets,supply){
   let stock=0,pool=Math.max(0,supply),hits=0;
   for(let i=0;i<casts;i++){
    const refill=Math.min(pool,Math.max(0,Math.min(p.activeSlots,targets)-stock));
    stock+=refill;pool-=refill;
    const hit=Math.min(targets,stock);hits+=hit;stock=Math.max(0,stock-hit*loss);
   }return hits;
  }
  for(const a of payoffs){
   const targets=enemyTargets(a);if(!targets)continue;
   const max=Math.min(resourceLimit(a,p),castLimit(a,p),Math.floor(p.horizon/a.tu));
   let best=null;
   for(let casts=1;casts<=max;casts++){
    const demand=casts*targets,needed=Math.min(targets,demand)+(casts-1)*targets*loss;
    function plan(i,time,mp,supply,setupDamage,uses){
     if(i===setup.length){
      const hit=fundedHits(casts,targets,supply);
      if(hit<=0)return;
      const payoffDamage=hit*impactFor(a,'carry')*exposureFactor(a,p)*reliable(a)*conditionFactor(a,p);
      // Time unused may support an ordinary free fallback attack, but no
      // double counting of a setup attack or payoff's TU/MP.
      // Unfunded conditional casts are deliberately not treated as free nukes.
      const raw=(setupDamage+payoffDamage)*160/p.horizon+freeFallback*time/p.horizon;
      // Prefer route showing real funded damage when equal, then lower MP.
      if(!best||raw>best.raw+1e-9||Math.abs(raw-best.raw)<1e-9&&hit>best.fundedHits)
       best={payoff:a.name,payoffTag,supplyTag,casts,possibleCasts:Math.min(resourceLimit(a,p),castLimit(a,p)),potentialHits:demand,fundedHits:hit,supply,setupDamage,payoffDamage,raw,tu:p.horizon-time,mp:p.spirit-mp,setup:uses.slice(),passives:entries.concat(attacked),repeatableSupply:setup.some(x=>x.repeatable),sources:setup.map(x=>({name:x.skill.name,supply:x.supply,repeatable:x.repeatable}))};
      return;
     }
     const x=setup[i],q=x.skill;
     // Past supply saturation, further casts cannot enable extra payoffs.
     // At most one extra cast can be useful for its own normal damage.
     const useful=Math.max(0,Math.ceil(Math.max(0,needed-supply)/x.supply)+1);
     const cap=Math.min(resourceLimit(q,p),castLimit(q,p),Math.floor(time/q.tu),q.spirit>0?Math.floor(mp/q.spirit):Infinity,useful);
     for(let n=0;n<=cap;n++)plan(i+1,time-n*q.tu,mp-n*q.spirit,supply+n*x.supply,setupDamage+n*x.damage,n?[...uses,{name:q.name,casts:n,supply:n*x.supply}]:uses);
    }
    plan(0,p.horizon-casts*a.tu,p.spirit-casts*a.spirit,passiveSupply,0,[]);
   }
   if(best)routes.push(best);
  }
 }
 const best=routes.sort((a,b)=>b.raw-a.raw)[0]||null;
 const recovery=tags.has('self_heal')?.15:0,endure=tags.has('endure')?.15:0;
 const multiplier=turnCarryFactor(c,state)*(1+recovery+endure);
 const normalized=raw=>Math.min(1.6,Math.max(0,raw-.30)*multiplier);
 const unconditional=normalized(unconditionalRaw),situational=normalized(situationalRaw);
 const base=Math.max(unconditional,situational);
 // Alternatives compete for the same actions. Never add two independent
 // damage scores as if both could use the same TU or MP simultaneously.
 const selfEnabled=best?normalized(best.raw):0;
 const adjusted=base+Math.max(0,selfEnabled-base)*clamp01(p.selfEnablingPercent/100);
 const quality=Math.max(base,adjusted);
 return {quality,unconditional,situational,selfEnabled,route:adjusted>base+1e-9?'self-enabled':situational>unconditional?'situational':'unconditional',routes,best,situationalSkill,multiplier};
}
function independentCarryQuality(c,state){return carryProfile(c,state).independent;}
function turnCarryFactor(c,state){
 const skills=skillsFor(c,state),o=state.overrides?.[c?.id]||{};
 const strength=t=>o.remove?.includes(t)&&!o.add?.includes(t)?0:Math.max(o.add?.includes(t)?1:0,...skills.filter(s=>s.tags.includes(t)).map(s=>Math.min(1,(s.chance??100)/100*(s.qualityPercent??100)/100)));
 const p=strategyOf(state);return Math.max(0,1+(p.selfTurnCarryPercent*strength('self_turn')-p.allyTurnCarryPenaltyPercent*strength('give_turn'))/100);
}
function antiEndureAssessment(c,state,enemyGuard=false){
 const p=strategyOf(state),rows=skillsFor(c,state),endure=rows.some(s=>s.tags.includes('endure')),tier=planFor(c,state).tier;
 const invested=tier==='high'||tier==='mid'||(!tier||tier==='auto')&&c?.rarity==='SSR';
 const damageReadiness=invested?1:endure?.75:.35;
 let poison=0,wide=0,dual=0;
 for(const s of rows){
  const count=s.targets==='all'?p.activeSlots:(s.targets||1),chance=(s.chance??100)/100;
  if(s.tags.includes('poison')){
   const a=assessment(s,p,'poison');
   const value=s.trigger==='active'?(s.targets==='all'?1.20:s.targets>1?.90:.18)*(s.spirit>0?.65:1)*chance:s.trigger==='entry'?(count>=2?.85:.20)*chance*(s.entryUses??1):s.trigger==='attack'?(a.qualityOpportunities||0)/(p.horizon/160)*.48:.18*chance;
   poison=Math.max(poison,value*(enemyGuard&&s.targetMode==='selective'&&count===1?.45:1));
  }
  if(earlyAttack(s)){
   if(s.targetMode==='all_enemies')wide=Math.max(wide,1.20*damageReadiness*(s.spirit>0?.70:1)*(s.tu>=200?.8:1)*aiOpportunityFactor(s,rows,p,'opening'));
   else if(s.targetMode==='selective'&&count>1)dual=Math.max(dual,.62*damageReadiness*(enemyGuard?.74:1)*(s.tu>=200?.70:1)*aiOpportunityFactor(s,rows,p,'opening'));
  }
 }
 return {quality:Math.min(2,Math.max(poison,wide,dual)+.40*Math.min(poison,wide)),poison,wide,dual};
}
function capabilityAssessment(c,tag,state){
 const p=strategyOf(state),all=skillsFor(c,state),rows=all.filter(s=>tag==='carry'?mainCarrySkill(s,p):s.tags.includes(tag)||skillCapabilities(s).has(tag)).map(s=>{
  const a=assessment(s,p,tag),competing=s.type==='Active'?aiOpportunityFactor(s,all,p,s.spirit>0||s.useLimit>0?'opening':'sustained'):1;
  const targetFactor=mainCarrySkill(s,p)&&carryDamageTags.some(t=>tag===t||tag.startsWith(t+'_'))?(s.targets===1?.72:1.10):1;
  return {...a,aiFactor:competing,targetFactor,qualityOpportunities:a.qualityOpportunities==null?null:a.qualityOpportunities*competing*targetFactor};
 });
 if(tag==='endure_counter'){const a=antiEndureAssessment(c,state);return {tag,rows,opportunities:a.quality,weightedOpportunities:a.quality,quality:a.quality};}
 if(tag==='carry'&&c?.skillRecords?.length){const q=carryProfile(c,state).sustained;return {tag,rows,opportunities:q*p.horizon/160,weightedOpportunities:q*p.horizon/160,quality:q};}
 if(['guard','endure'].includes(tag)&&rows.some(s=>s.persistent)){
  const value=Math.max(0,...rows.filter(s=>s.persistent).map(s=>s.qualityOpportunities||0));
  return {tag,rows,opportunities:Math.max(0,...rows.map(s=>s.opportunities||0)),weightedOpportunities:value,quality:Math.min(4,value)};
 }
 if(tag==='stun_repeatable'&&rows.length&&rows.every(s=>s.type!=='Active'&&(s.chance??100)<50))return {tag,rows,opportunities:rows.reduce((v,s)=>v+(s.opportunities||0),0),weightedOpportunities:rows.reduce((v,s)=>v+(s.qualityOpportunities||0),0),quality:Math.min(.85,rows.reduce((v,s)=>v+(s.qualityOpportunities||0),0)/(p.horizon/160))};
 if(tag==='heal_repeatable'&&!rows.some(s=>s.casts>=2))return {tag,rows,opportunities:0,weightedOpportunities:0,quality:0};
 const active=rows.filter(s=>s.type==='Active'&&(s.tu>0||s.tu===0&&(s.sacrifice||skillCapabilities(s).has('reserve_move')))&&s.targetsResolved!=null),triggered=rows.filter(s=>s.type!=='Active'&&s.targetsResolved!=null);
 const memo=new Map();
 function best(i,time,spirit,weighted,sacrificed=false){
  if(i===active.length)return 0;
  const key=i+':'+time+':'+spirit+':'+weighted+':'+sacrificed;if(memo.has(key))return memo.get(key);
  const s=active[i],max=Math.min(s.sacrifice&&sacrificed?0:Infinity,resourceLimit(s,p),castLimit(s,p),s.tu>0?(s.useLimit===1&&time>0?Math.max(1,Math.floor(time/s.tu)):Math.floor(time/s.tu)):1,s.spirit>0?Math.floor(spirit/s.spirit):Infinity);
  let value=0;for(let n=0;n<=max;n++)value=Math.max(value,n*s.targetsResolved*s.probability*(weighted?s.impactFactor*(s.qualityPercent??100)/100*(s.exposureFactor??1)*(s.aiFactor??1)*(s.targetFactor??1):1)+best(i+1,Math.max(0,time-n*s.tu),spirit-n*s.spirit,weighted,sacrificed||s.sacrifice&&n>0));
  memo.set(key,value);return value;
 }
 const opportunities=best(0,p.horizon,p.spirit,false)+triggered.reduce((v,s)=>v+(s.opportunities||0),0);
 const weightedOpportunities=best(0,p.horizon,p.spirit,true)+triggered.reduce((v,s)=>v+(s.qualityOpportunities||0),0);
 if(['critical_rescue','give_turn','self_turn','opener_utility'].includes(tag))return {tag,rows,opportunities,weightedOpportunities,quality:rows.some(s=>s.targetsResolved!=null)?Math.min(2,weightedOpportunities):null};
 if(tag==='protect_carry'){
  const strength=Math.max(0,...rows.map(s=>sustainedProtectQuality(s,p)*(s.tags.includes('killing_spree')?(s.killReadiness??.25):1)*(s.targets===1?.72:1)));
  return {tag,rows,opportunities,weightedOpportunities,quality:rows.length?Math.min(4,strength*turnCarryFactor(c,state)):null,sustained:true};
 }
 return {tag,rows,opportunities,weightedOpportunities,quality:rows.some(s=>s.targetsResolved!=null&&(s.type!=='Active'||s.tu>0||s.sacrifice||skillCapabilities(s).has('reserve_move')))?Math.min(4,weightedOpportunities/(p.horizon/160)*(tag==='carry'?turnCarryFactor(c,state):1)):null};
}
function autoTags(character,includeUnique=true){
 const raw=Object.entries(character.evidence).filter(([,items])=>items.some(x=>includeUnique||x.type!=='Unique')).map(([tag])=>tag);
 for(const [role,tags] of Object.entries(roleMap))if(tags.some(t=>raw.includes(t))&&(role!=='carry'||!character.skillRecords?.length||character.skillRecords.some(s=>(includeUnique||s.type!=='Unique')&&mainCarrySkill(s,defaultsStrategy))))raw.push(role);
 return raw;
}
function tagsFor(character,state){
 if(!character)return new Set();
 const allowed=new Set(state.tags.map(t=>t.id)),original=autoTags(character,uniqueEnabled(state,character.id,character.rarity)||state.includeUnique!==false&&character.skillRecords?.some(s=>s.zeroVariant)),o=Object.prototype.hasOwnProperty.call(state.overrides,character.id)?state.overrides[character.id]:{};
 const effectiveOriginal=state._entryUses?.[character.id]===0&&character.skillRecords?.length?original.filter(t=>!character.skillRecords.some(s=>s.trigger==='entry'&&s.tags.includes(t))||skillsFor(character,state).some(s=>s.tags.includes(t))):original;
 const effectiveSkills=skillsFor(character,state);
 const result=new Set([...effectiveOriginal.filter(t=>!applicationTags.includes(t)||!character.skillRecords?.length||effectiveSkills.some(s=>s.tags.includes(t))),...derivedCapabilities(character,state)].filter(t=>allowed.has(t)));
 if(allowed.has('assassin')&&!effectiveSkills.some(s=>mainCarrySkill(s,strategyOf(state)))&&effectiveSkills.some(s=>classifySkill(s)==='special_ability'&&s.damageKind==='damage'&&!s.sacrifice&&(s.damageMultiplier??0)>=2.5))result.add('assassin');
 for(const t of o.remove||[])result.delete(t);
 // Suppressing a broad mechanic suppresses its derived sub-capabilities;
 // a researcher can still explicitly add an individual sub-capability.
 for(const [parent,prefix] of [['poison','poison_'],['sleep','sleep_'],['tu_increase','stun_'],['poison_eater','poison_eater_'],['dream_hunt','dream_hunt_'],['time_strike','time_strike_']])if((o.remove||[]).includes(parent))for(const t of capabilityIds)if(t.startsWith(prefix)&&(parent!=='poison'||!t.startsWith('poison_eater_')))result.delete(t);
 if((o.remove||[]).includes('poison')&&!effectiveSkills.some(s=>earlyAttack(s)&&(s.targets==='all'||s.targets>1)))result.delete('endure_counter');
 if(o.remove?.includes('external_heal'))result.delete('heal_repeatable');
 const effectiveCarryTags=carryDamageTags.filter(t=>result.has(t)||(o.add||[]).includes(t));
 const skills=skillsFor(character,state),settings=strategyOf(state);
 for(const t of ['protect_carry','protect_burst'])result.delete(t);
 for(const skill of skills)if(skill.tags.some(t=>effectiveCarryTags.includes(t)&&(t==='survivor_fury'||t==='killing_spree'))&&protectDamage(skill)&&skill.type==='Active'){
  const t=sustainableProtect(skill)?'protect_carry':'protect_burst';
  if(allowed.has(t)&&!(o.remove||[]).includes(t))result.add(t);
 }
 // Explicit mechanical tags on research-only fixtures without skill data
 // retain legacy semantic meaning; real characters use actual skills.
 if(!character.skillRecords?.length&&effectiveCarryTags.some(t=>t==='survivor_fury'||t==='killing_spree')&&allowed.has('protect_carry')&&!(o.remove||[]).includes('protect_carry'))result.add('protect_carry');
 // Sleeping teams should distinguish a kit with only selectable single poison
 // from any kit that can apply multi-target, forced or unknown poison.
 if((result.has('poison')||(o.add||[]).includes('poison'))&&!(o.remove||[]).includes('poison')){
  const broader=result.has('poison_disruptive')||(o.add||[]).includes('poison_disruptive');
  const single=result.has('poison_selective_single')||(o.add||[]).includes('poison_selective_single');
  if(allowed.has('endure_counter')&&!(o.remove||[]).includes('endure_counter'))result.add('endure_counter');
  const risk=broader||!single?'poison_disruptive':'poison_single_only';
  if(allowed.has(risk)&&!(o.remove||[]).includes(risk))result.add(risk);
 }
 // Role tags follow the effective mechanical tags unless explicitly overridden.
 for(const [role,tags] of Object.entries(roleMap)){
  result.delete(role);
  if(allowed.has(role)&&!(o.remove||[]).includes(role)&&(role==='carry'?(character.skillRecords?.length?skills.some(s=>mainCarrySkill(s,settings)&&(!s.tags.some(t=>carryDamageTags.includes(t))||s.tags.some(t=>effectiveCarryTags.includes(t)))):effectiveCarryTags.length>0):tags.some(t=>result.has(t)||(o.add||[]).includes(t))))result.add(role);
 }
 for(const t of o.add||[])if(allowed.has(t))result.add(t);
 if(['support','assassin'].includes(roleName(character,state))){result.delete('carry');result.delete('protect_carry');}
 return result;
}
const archetypes=['poison','stun','sleep','balanced','stun_poison','stun_sleep'];
// Flat presence uses an ordinary unconditional individual rule. A matching
// candidate gets the exact signed weight once, independent of other matches.
function isFlatPresenceRule(r){
 const c=r.condition;
 return r.scope==='individual'&&r.a===r.b&&(r.repeatMode||'off')==='off'&&(r.qualityMode||'off')==='off'&&!r.stopWhenCovered&&
  (!c||((c.min??0)===0&&(c.max??6)===6&&!c.archetypes?.length&&!c.clauses?.length&&(!c.statusPolicy||c.statusPolicy==='any')));
}
function makeFlatPresenceRule(id,tag,weight){
 return {id,name:('Skill present — '+tag.name).slice(0,150),a:tag.id,b:tag.id,scope:'individual',weight,enabled:true,repeatMode:'off',repeatPercent:100,qualityMode:'off',
  condition:{min:0,max:6,archetypes:[],clauses:[],mode:'all'}};
}
function normalizeRules(rules){return rules.map(r=>({repeatMode:'off',repeatPercent:50,qualityMode:'off',...r}));}
function liveCore(state,catalog,ids=state.squad.filter(Boolean)){
 const old=state.core||{}, anchor=ids.length>=3?ids.slice(0,3):[];
 const same=Array.isArray(old.anchor)&&anchor.length===old.anchor.length&&anchor.every((id,i)=>id===old.anchor[i]);
 const origin=anchor.length&&same&&Array.isArray(old.origin)&&old.origin.length===3&&old.origin.every(id=>catalog[id])?old.origin.slice():anchor.slice();
 return {mode:['preserve','flexible','pivot'].includes(old.mode)?old.mode:'preserve',anchor,origin,locked:(old.locked||[]).filter(id=>ids.includes(id))};
}
const entryVariant=(state,id)=>id+'|plan:'+JSON.stringify(state._planning?.[id]||{})+'|invest:'+(state._investment?.[id]??'base')+'|awake:'+Number(uniqueEnabled(state,id))+'|entry:'+ (state._entryUses?.[id]??'intrinsic');
function frameFor(state,catalog,ids,cache=new Map(),qualityCache=new Map(),naturalOnly=false){
 const opponentState={...state,_investment:undefined,_planning:undefined,_entryUses:undefined,_awakened:undefined,awakeningBudget:6};
 const getWith=(id,st)=>{const k=entryVariant(st,id);if(!cache.has(k))cache.set(k,tagsFor(catalog[id],st));return cache.get(k);};
 const get=id=>getWith(id,state),getOpponent=id=>getWith(id,opponentState);
 const count=(tag,side='lineup')=>(side==='opponent'?state.opponents.filter(Boolean):ids).filter(id=>(side==='opponent'?getOpponent(id):get(id)).has(tag)).length;
 const strategy=strategyOf(state);
 const qualityWith=(id,tag,st)=>{const k=entryVariant(st,id)+'|'+tag;if(!qualityCache.has(k)){
  const q=tag==='endure_counter'?antiEndureAssessment(catalog[id],st,state.opponents.filter(Boolean).some(x=>getOpponent(x).has('guard'))).quality:capabilityAssessment(catalog[id],tag,st).quality;qualityCache.set(k,(q==null?1:q)*(combatTag(tag)?damageInvestment(catalog[id],tag,st,qualityCache):1));
 }return qualityCache.get(k);};
 const contextCarry=new Map(),supportCache=new Map();
 const supplyFor=id=>{
  if(!supportCache.has(id)){
   const supply=Object.fromEntries(applicationTags.map(t=>[t,Math.min(.9,ids.filter(x=>x!==id&&get(x).has(t)).reduce((n,x)=>n+qualityWith(x,t,state),0)*.45)]));
   supply._clear=Math.min(1,ids.filter(x=>x!==id).reduce((v,x)=>v+Math.max(get(x).has('mass_attack_opener')?qualityWith(x,'mass_attack_opener',state):0,get(x).has('selective_multi_damage')?.5*qualityWith(x,'selective_multi_damage',state):0),0));
   supply._enemy={guard:state.opponents.some(x=>x&&getOpponent(x).has('guard')),endure:state.opponents.some(x=>x&&getOpponent(x).has('endure')),heal:state.opponents.some(x=>x&&getOpponent(x).has('external_heal'))};
   if(supply._enemy.guard)supply.sleep*=Math.min(1,.35+supply.sleep);
   supportCache.set(id,supply);
  }return supportCache.get(id);
 };
 const kitFor=id=>{if(!contextCarry.has(id))contextCarry.set(id,carryProfile(catalog[id],state,supplyFor(id)));return contextCarry.get(id);};
 const quality=(id,tag)=>{
  if(!catalog[id]?.skillRecords?.length)return qualityWith(id,tag,state);
  if(tag==='carry')return kitFor(id).sustained*damageInvestment(catalog[id],tag,state,qualityCache);
  const payoff=['dream_hunt','poison_eater','time_strike'].find(t=>tag===t||tag.startsWith(t+'_'));
  if(payoff){
   const kit=kitFor(id),rows=skillsFor(catalog[id],state),matching=kit.main.filter(r=>r.requirement===payoff).map(r=>r.readiness);
   matching.push(...kit.specialDetails.filter(r=>rows.some(q=>q.name===r.name&&q.tags.includes(payoff))).map(r=>r.availability));
   const own=matching.length?Math.max(...matching):.1;
   return qualityWith(id,tag,state)*(.15+.85*own);
  }
  return qualityWith(id,tag,state);
 },qualityOpponent=(id,tag)=>qualityWith(id,tag,opponentState);
 const profiles=['balanced','stun','poison','sleep'];
 const evidenceQuality=(id,t)=>carryDamageTags.includes(t)?qualityWith(id,t,state):quality(id,t);
 const amount=(tag,reference=.5)=>ids.reduce((n,id)=>n+(get(id).has(tag)?Math.min(1,evidenceQuality(id,tag)/reference):0),0);
 const usable=(id,tag)=>get(id).has(tag)&&evidenceQuality(id,tag)>=.12;
 const link=(a,b)=>ids.some(x=>usable(x,a)&&ids.some(y=>y!==x&&usable(y,b)));
 const status=(application,payoff,broad)=>{
  const a=count(application),p=count(payoff),providers=ids.filter(id=>usable(id,broad)||usable(id,payoff)).length;
  const supply=amount(application),pay=amount(payoff);
  const dedicated=pay>=.35&&(link(application,payoff)||link(broad,payoff)||ids.filter(id=>usable(id,application)).length>=2);
  const seed=ids.some(id=>usable(id,application)&&usable(id,payoff));
  return {dedicated,seed,providers,a,p,supply,pay,fit:Math.min(100,25*Math.min(2,supply)+20*Math.min(2,pay)+15*(dedicated?1:0)+5*Math.min(2,Math.max(0,providers-2)))};
 };
 const poison=status('poison_active','poison_eater','poison'),sleep=status('sleep_active','dream_hunt','sleep');
 const poisonPressure=ids.reduce((n,id)=>n+(get(id).has('poison_disruptive')?quality(id,'poison_disruptive'):0),0);
 const poisonConflict=strategy.sleepConflictThresholdPercent>0&&poisonPressure+1e-9>=strategy.sleepConflictThresholdPercent/100;
 const stunProviders=count('tu_increase'),timePayoff=count('time_strike');
 const stunStrength=amount('tu_increase',.45),timeStrength=amount('time_strike',.75);
 const stun=link('tu_increase','time_strike')||stunStrength>=1.5;
 const carryRows=ids.filter(id=>get(id).has('protect_carry')).map(id=>({id,quality:quality(id,'protect_carry')})).filter(x=>x.quality>0).sort((a,b)=>b.quality-a.quality);
 const survivors=carryRows.length,burst=count('protect_burst'),strongest=Math.min(1,carryRows[0]?.quality||0),second=Math.min(1,carryRows[1]?.quality||0);
 const endure=count('endure'),guard=count('guard'),heal=count('external_heal'),cleanse=count('purify');
 const survivorCore=survivors>=2||link('guard','protect_carry');
 const protect=survivors>=1&&strongest>=.55&&(guard>=1||heal>=1||cleanse>=1||count('give_turn')>=1||survivors>=2);
 // Support is evidence, not a substitute for the actual president.
 const support=Math.min(1,(Math.min(1,amount('give_turn',.5))+Math.min(1,amount('guard',1))+Math.min(1,amount('external_heal',.6))+Math.min(1,amount('purify',.6)))/4);
 const fit={
  balanced:Math.min(100,60*strongest+15*second+15*support*strongest),
  stun:Math.min(100,30*Math.min(2,stunStrength)+25*Math.min(1,timeStrength)+10*Math.max(0,Math.min(1,stunStrength-2))),
  poison:poison.fit,sleep:sleep.fit
 };
 const otherCore=stun||protect||survivorCore;
 const eligible={balanced:protect||!stun&&!poison.dedicated&&!sleep.dedicated,stun,
  poison:poison.dedicated||poison.seed&&!otherCore&&!sleep.dedicated,
  sleep:!poisonConflict&&(sleep.dedicated||sleep.seed&&!otherCore&&!poison.dedicated)};
 const automatic=strategy.archetype==='auto', ready=ids.length>=(strategy.archetypeMin===3?3:2);
 let archetype=strategy.archetype,axis={balanced:0,stun:0,poison:0,sleep:0},suppressed=null;
 const primaryStatus=()=>axis.sleep>0&&axis.poison>0?(axis.sleep>=axis.poison?'sleep':'poison'):axis.sleep>0?'sleep':axis.poison>0?'poison':'none';
 if(automatic&&strategy.blendMode==='manual'){
  for(const p of profiles)axis[p]=Math.max(0,Math.min(1,(strategy.blendWeights?.[p]||0)/100));
 }else if(automatic){
  const lead=Math.max(0,...profiles.filter(p=>eligible[p]).map(p=>fit[p]));
  if(lead>0){
   for(const p of profiles)if(eligible[p]&&fit[p]>=lead*strategy.blendThreshold/100)axis[p]=fit[p]/lead;
  }
  if(!Object.values(axis).some(Boolean))axis.balanced=1;
  if(axis.sleep||axis.poison)axis.balanced=Math.min(axis.balanced,strategy.balancedStatusCapPercent/100);
  else if(axis.stun)axis.balanced=Math.min(axis.balanced,strategy.balancedStunCapPercent/100);
 }else{
  if(archetype==='stun_poison'){axis.stun=axis.poison=1;}
  else if(archetype==='stun_sleep'){axis.stun=axis.sleep=1;}
  else axis[archetype]=1;
 }
 if(poisonConflict&&axis.sleep){axis.sleep=0;suppressed='sleep';if(!Object.values(axis).some(Boolean))axis.balanced=1;if(!automatic)archetype=axis.stun?'stun':axis.poison?'poison':'balanced';}
 const policy=primaryStatus();
 if(policy==='sleep'&&axis.poison){axis.poison=0;suppressed='poison';}
 if(policy==='poison'&&axis.sleep){axis.sleep=0;suppressed='sleep';}
 if(automatic&&!Object.values(axis).some(Boolean))axis.balanced=1;
 if(automatic){
  archetype=axis.sleep?(axis.stun?'stun_sleep':'sleep'):axis.poison?(axis.stun?'stun_poison':'poison'):axis.stun?'stun':'balanced';
  // Optional single-strategy mode retains the inferred primary, no
  // supplemental compatibility weights. Hybrid selector counts as one plan.
  if(strategy.blendMode==='single'){
   axis={balanced:0,stun:0,poison:0,sleep:0};
   if(archetype==='stun_poison')axis.stun=axis.poison=1;
   else if(archetype==='stun_sleep')axis.stun=axis.sleep=1;
   else axis[archetype]=1;
  }
 }
 if(!ready){axis={balanced:0,stun:0,poison:0,sleep:0};archetype='uncommitted';suppressed=null;}
 const statusPolicy=axis.sleep?'sleep':axis.poison?'poison':'none';
 const scopeWeights={...axis,stun_poison:Math.min(axis.stun,axis.poison),stun_sleep:Math.min(axis.stun,axis.sleep)};
 // Explicit selectors preserve prior rule scoping (e.g. a custom pure-Stun
 // rule does not automatically match explicit Stun Poison).
 if(ready&&(!automatic||strategy.blendMode==='single')){for(const k of Object.keys(scopeWeights))scopeWeights[k]=k===archetype?1:0;}
 const profileRows=[
  {id:'stun',fit:fit.stun,weight:axis.stun,eligible:stun,evidence:stunProviders+' TU providers ('+stunStrength.toFixed(2)+' effective) · '+timePayoff+' Time Strike'},
  {id:'balanced',fit:fit.balanced,weight:axis.balanced,eligible:protect,evidence:survivors+' sustained carry · '+burst+' burst-only · '+carryRows.map(x=>catalog[x.id]?.name+' '+x.quality.toFixed(2)).join(', ')+' · '+endure+' Endure · '+guard+' Guard'},
  {id:'poison',fit:fit.poison,weight:axis.poison,eligible:eligible.poison,evidence:poison.a+' active Poison · '+poison.p+' Poison Eater'},
  {id:'sleep',fit:fit.sleep,weight:axis.sleep,eligible:eligible.sleep,evidence:(poisonConflict?'Blocked by widespread Poison · ':'')+sleep.a+' active Sleep · '+sleep.p+' Dream Hunt'},
  {id:'stun_poison',fit:Math.min(fit.stun,poison.fit),weight:Math.min(axis.stun,axis.poison),eligible:stun&&poison.dedicated,evidence:poison.dedicated?'Independent Poison contributors':'Needs independent Poison support/payoff'},
  {id:'stun_sleep',fit:Math.min(fit.stun,sleep.fit),weight:Math.min(axis.stun,axis.sleep),eligible:stun&&sleep.dedicated&&!poisonConflict,evidence:poisonConflict?'Blocked by widespread Poison':sleep.dedicated?'Independent Sleep contributors':'Needs independent Sleep support/payoff'}
 ];
 const autoContext=automatic?{stun,survivorCore,sleepDedicated:sleep.dedicated,poisonDedicated:poison.dedicated,
  poisonUtility:count('poison')>0&&!axis.poison,sleepUtility:count('sleep')>0&&!axis.sleep}:null;
 const i=Math.min(6,ids.length),synergy=strategy.stageScaling?(strategy.synergyStage[i]??100)/100:1,coverage=strategy.stageScaling?(strategy.coverageStage[i]??100)/100:1;
 const frame={get,getOpponent,count,quality,qualityOpponent,ids,catalog,state,qualityCache,kitFor,supplyFor,archetype,strategy,synergy,coverage,autoContext,axis,scopeWeights,statusPolicy,profileRows,suppressed,poisonPressure,poisonConflict,carryRows};
 const core=state.core?liveCore(state,catalog,ids):null,anchor=core?.anchor||[];
 if(!naturalOnly&&ids.length>=3&&anchor.length>=3&&core.mode!=='pivot'&&automatic&&strategy.blendMode!=='manual'){
  const fixed=frameFor(state,catalog,anchor,cache,qualityCache,true);
  // A generic, evidence-free opening is not a real strategy lock.
  if(fixed.profileRows.some(r=>r.eligible&&r.fit>=35&&r.weight>0)&&!(poisonConflict&&fixed.axis.sleep)){
   Object.assign(frame,{axis:fixed.axis,scopeWeights:fixed.scopeWeights,statusPolicy:fixed.statusPolicy,archetype:fixed.archetype,anchored:true,anchorFit:fixed.profileRows});
   frame.profileRows=profileRows.map(r=>({...r,weight:fixed.profileRows.find(x=>x.id===r.id)?.weight||0}));
   if(frame.autoContext)frame.autoContext={...frame.autoContext,poisonUtility:count('poison')>0&&!fixed.axis.poison,sleepUtility:count('sleep')>0&&!fixed.axis.sleep};
  }
 }
 return frame;
}
function conditionStrength(c,frame){
 if(!c)return 1;
 if(frame.ids.length<(c.min??0)||frame.ids.length>(c.max??6))return 0;
 const policy=c.statusPolicy||'any',status=frame.statusPolicy||'none';
 if(policy==='non_sleep'&&status==='sleep'||policy==='sleep'&&status!=='sleep'||policy==='utility_poison'&&status!=='none'||policy==='sleep_or_none'&&(status==='poison'||frame.poisonConflict))return 0;
 const strength=c.archetypes?.length?Math.max(0,...c.archetypes.map(a=>frame.scopeWeights?.[a]??(frame.archetype===a?1:0))):1;
 const checks=(c.clauses||[]).map(x=>x.op==='lte'?frame.count(x.tag,x.side)<=x.count:frame.count(x.tag,x.side)>=x.count);
 return checks.length===0||(c.mode==='any'?checks.some(Boolean):checks.every(Boolean))?strength:0;
}
function conditionMatches(c,frame){return conditionStrength(c,frame)>0;}
function coverageFraction(amount,target,tail=0){
 const x=Math.max(0,amount/target),extra=Math.max(0,x-1),whole=Math.floor(extra),part=extra-whole,r=tail/100;
 return Math.min(1,x)+(r===1?extra:r===0?0:r*(1-Math.pow(r,whole))/(1-r)+part*Math.pow(r,whole+1));
}
function objectiveAmount(o,ids,frame){
 return ids.reduce((n,id)=>{
  const matched=o.tags.filter(t=>frame.get(id).has(t));
  if(!matched.length||(o.match==='all'&&matched.length!==o.tags.length))return n;
  if(o.metric==='count')return n+1;
  const values=matched.map(t=>frame.quality(id,t));return n+(o.match==='all'?Math.min(...values):Math.max(...values));
 },0);
}
// Archetype-specific coverage measures. All use the same skill evidence,
 // chance, resource and TU assumptions as the existing capability assessment.
function policyMeasure(o,ids,frame){
 const p=frame.strategy, has=(id,t)=>frame.get(id).has(t);
 const total=t=>ids.reduce((n,id)=>n+(has(id,t)?frame.quality(id,t):0),0);
 const count=t=>ids.filter(id=>has(id,t)&&frame.quality(id,t)>0).length;
 const memo=(id,k,fn)=>{const key=entryVariant(frame.state,id)+'|policy:'+k;if(!frame.qualityCache.has(key))frame.qualityCache.set(key,fn());return frame.qualityCache.get(key);};
 let amount,target=o.target, fraction,unit='quality';
 if(o.id==='cov-opener'){
  amount=Math.min(target,Math.max(0,...ids.map(id=>objectiveAmount(o,[id],frame))));
 }else if(o.policy==='sleep_supply'){
  amount=objectiveAmount(o,ids,frame);
  target=frame.comparison?.targets[o.id]??Math.max(target,Math.min(2,count('dream_hunt'))*(o.demandFactor??2));
 }else if(o.policy==='sleep_opener'){
  unit='expected targets';
  amount=ids.reduce((n,id)=>n+(has(id,'sleep')?memo(id,'sleep_opener',()=>Math.max(0,...skillsFor(frame.catalog[id],frame.state).filter(s=>s.tags.includes('sleep')&&s.type==='Active'&&s.damageKind!=='damage'&&resourceLimit(s,p)>0&&castLimit(s,p)>0).map(s=>(capabilityTargets(s,p,'sleep')||0)*(s.chance??100)/100*conditionFactor(s,p)*(s.qualityPercent??100)/100))):0),0);
 }else if(o.policy==='sleep_nuke'){
  unit='nuke quality';
  const guardBlocked=frame.state.opponents.filter(Boolean).some(id=>frame.getOpponent(id).has('guard'));const guardAccess=guardBlocked?Math.min(1,.25+total('sleep')/.9):1;
  const scores=ids.filter(id=>has(id,'dream_hunt')).map(id=>investmentFactor(frame.catalog[id],frame.state,frame.qualityCache)*memo(id,'sleep_nuke',()=>Math.max(0,...skillsFor(frame.catalog[id],frame.state).filter(s=>s.tags.includes('dream_hunt')&&s.type==='Active'&&s.damageKind==='damage').map(s=>{const a=assessment(s,p,'dream_hunt');return a.casts>0?impactFor(s,'dream_hunt')*(s.chance??100)/100*(s.qualityPercent??100)/100*exposureFactor(s,p)*Math.min(1,a.casts/2)*Math.pow(Math.max(1,a.targetsResolved||1),.25):0;})))).sort((a,b)=>b-a);
  amount=((scores[0]||0)+(scores[1]||0)*(o.tailPercent??35)/100)*guardAccess;
  fraction=amount/target; // preserve the multiplier advantage even beyond target
 }else if(!o.tags.length||o.policy==='sleep_limit'){
  unit='Dream Hunt users';amount=count('dream_hunt');fraction=-Math.max(0,amount-target);
 }else if(o.policy==='poison_targets'){
  unit='expected applications';amount=total('poison')*p.horizon/160;
 }else if(o.policy==='stun_payoff'){
  unit='investment-adjusted Time Strike users';amount=ids.filter(id=>has(id,'time_strike')&&frame.quality(id,'time_strike')>0).reduce((n,id)=>n+investmentFactor(frame.catalog[id],frame.state,frame.qualityCache)*(frame.catalog[id]?.skillRecords?.length?Math.min(1,frame.kitFor(id).main.filter(r=>r.requirement==='time_strike').reduce((v,r)=>Math.max(v,r.readiness),0)+.15):1),0);
  const pressure=total('stun_repeatable'),second=Math.min(1,Math.max(0,pressure-1.2)/.6);
  fraction=Math.min(1,amount/target)+Math.min(1,Math.max(0,amount-target))*second*(o.tailPercent??20)/100;
 }
 if(amount===undefined)return null;
 return {amount,target,unit,fraction:fraction??coverageFraction(amount,target,o.tailPercent||0)};
}
function coverageRows(state,catalog,frame=frameFor(state,catalog,state.squad.filter(Boolean))){
 const rows=(state.objectives||[]).map(o=>{
  const freezeDemand=!!(o.demandTag||o.untilCovered||o.condition?.statusPolicy==='sleep'||o.condition?.clauses?.some(c=>c.side!=='opponent'));
  const strength=frame.comparison?.gates?.[o.id]?.strength??(o.enabled?conditionStrength(o.condition,frame):0),active=strength>0,amount=objectiveAmount(o,frame.ids,frame);
  const demand=['role-sustain','cov-endure-heal'].includes(o.id)?(frame.rolePressure||=rolePressure(frame)).healDemand:o.demandTag?frame.ids.reduce((n,id)=>n+(frame.get(id).has(o.demandTag)?((o.demandMetric||'quality')==='count'?1:frame.quality(id,o.demandTag)):0),0):0;
  const target=frame.comparison?.targets[o.id]??Math.max(o.target,demand*(o.demandFactor??1)),special=policyMeasure(o,frame.ids,frame);
  return {id:o.id,name:o.name,active,freezeDemand,amount,target,...special,policy:o.policy||'',demandTag:o.demandTag||'',demand,demandFactor:o.demandFactor??1,demandMetric:o.demandMetric||'quality',tailPercent:o.tailPercent||0,strength,weight:o.weight*(o.id==='cov-opener'?.30:o.id==='role-sustain'?(frame.axis.stun&&frame.statusPolicy==='none'?.95:1.20):1),metric:o.metric,contributors:!special?Object.fromEntries(frame.ids.map(id=>[id,objectiveAmount(o,[id],frame)]).filter(([,v])=>v>1e-9)):undefined,untilCovered:o.untilCovered||'',points:0};
 });
 // One-level dependency: a helper objective only operates while its linked
 // primary goal is active and below the effective quality/count target.
 // Candidate evaluation uses this same snapshot, not a different strategy
 // for each candidate.
 const byId=new Map(rows.map(r=>[r.id,r]));
 for(const row of rows){
  if(frame.comparison?.gates?.[row.id]){
   row.active=frame.comparison.gates[row.id].active;
  }else if(row.active&&row.untilCovered){
   const goal=byId.get(row.untilCovered);
   if(!goal?.active||goal.untilCovered||goal.amount+1e-9>=goal.target){
    row.active=false;row.inactiveReason=goal?.active&&!goal.untilCovered?'Linked goal already covered':'Linked goal inactive';
   }
  }
  row.roleFactor=objectiveRoleFactor((state.objectives||[]).find(o=>o.id===row.id),frame);
  row.points=row.active?(row.fraction??coverageFraction(row.amount,row.target,row.tailPercent))*row.weight*frame.coverage*row.strength*row.roleFactor:0;
 }
 return rows;
}
function objectiveHits(id,state,frame,rows){
 return (state.objectives||[]).flatMap((o,i)=>{
  const row=rows[i];if(!row.active)return [];
  const special=policyMeasure(o,[...frame.ids,id],frame),added=special?special.amount-row.amount:objectiveAmount(o,[id],frame),after=(special?.fraction??coverageFraction(row.amount+added,row.target,row.tailPercent))*row.weight*frame.coverage*row.strength*row.roleFactor,weight=after-row.points;
  return Math.abs(weight)>1e-9?[{ruleId:o.id,label:o.name,direction:'coverage',scope:'coverage',other:id,a:o.tags.join(' / '),b:'',weight,baseWeight:row.weight,repeatMode:'off',before:row.amount,after:row.amount+added,target:row.target,metric:o.metric,unit:row.unit,roleFactor:row.roleFactor,archetypeFactor:row.strength,tailPercent:row.tailPercent}]:[];
 });
}
// Role demand is based on actual delivered capability, not the number of tags.
const supportFamilies={turn:['give_turn'],guard:['guard'],heal:['external_heal','heal_repeatable','critical_rescue'],cleanse:['purify','antidote'],poison:['poison'],sleep:['sleep'],stun:['tu_increase']};
function roleForTag(t){
 if(t==='carry'||t==='protect_carry'||t==='protect_burst'||carryDamageTags.some(x=>t===x||t.startsWith(x+'_')))return 'carry';
 for(const [family,tags] of Object.entries(supportFamilies))if(tags.some(x=>t===x||t.startsWith(x+'_'))||family==='stun'&&t.startsWith('stun_'))return family;
 return null;
}
// Damage investment is independent of the value of applying statuses, healing,
// protection, or other reliable low-stat utility.
function combatTag(t){return ['carry','protect_carry','protect_burst','all_enemy_damage','selective_damage','selective_multi_damage','sacrifice_damage'].includes(t)||carryDamageTags.some(x=>t===x||t.startsWith(x+'_'));}
function investmentFactor(c,state,cache=new Map()){
 if(!c)return 1;
 if(Number.isFinite(state._investment?.[c.id]))return state._investment[c.id];
 const key=entryVariant(state,c.id)+'|investment';
 if(cache.has(key))return cache.get(key);
 let factor=1;
 if(c.rarity==='R')factor=.20;
 else if(c.rarity==='SR')factor=.40;
 else if(c.rarity==='SSR'&&c.skillRecords?.length){
  const tags=tagsFor(c,state);
  const kit=carryProfile(c,state),raw=kit.independent,ceiling=Math.max(0,...kit.main.map(r=>r.rate));
  // Conditional specialists also qualify; they need not be solo carries.
  factor=tags.has('investment_carry_high')?1:tags.has('investment_carry_low')?.55:raw>=.65||ceiling>=1.15&&kit.main.some(r=>r.targets>1)?1:ceiling>=.75||kit.burst>=.70?.75:.40;
 }
 const plan=planFor(c,state);if(plan.tier==='low')factor=Math.min(factor,.30);if(plan.tier==='mid')factor=Math.min(factor,.75);if(plan.tier==='high'&&c.rarity==='SSR')factor=1; if(plan.role==='assassin')factor=Math.min(factor,.85);if(plan.role==='support')factor=Math.min(factor,.35);if(plan.role==='secondary')factor=Math.min(factor,.65);
 cache.set(key,factor);return factor;
}
function investmentPlan(state,catalog,ids,cache={}){
 const budget=Math.max(0,Math.min(6,Math.floor(Number(strategyOf(state).mainBudget)||0))),base={...state,_investment:undefined,_entryUses:undefined},memo=cache.investmentEvidence??=new Map();
 const meta=id=>{
  const key=entryVariant(base,id);if(memo.has(key))return memo.get(key);
  const c=catalog[id],kit=carryProfile(c,base),rows=skillsFor(c,base),tags=tagsFor(c,base),plan=planFor(c,base);
  const support=Object.fromEntries(applicationTags.map(t=>[t,tags.has(t)?capabilityAssessment(c,t,base).quality||0:0]));
  const item={id,c,kit,rows,tags,plan,support,guard:tags.has('guard'),endure:kit.endure};
  memo.set(key,item);return item;
 };
 const members=ids.map(meta);
 const ranked=members.map(x=>{
  const supply=Object.fromEntries(applicationTags.map(t=>[t,Math.min(.9,members.filter(y=>y!==x).reduce((n,y)=>n+y.support[t],0)*.45)]));
  const context=carryProfile(x.c,base,supply),guard=x.guard?(x.endure?.40:.26)+(x.kit.heal?.08:0):0;
  const competingGuard=x.kit.main.some(r=>r.requirement==='time_strike'&&r.targets===1)&&!x.guard&&members.some(y=>y!==x&&y.guard&&y.kit.main.some(r=>r.requirement==='time_strike'));
  const score=(1.4*x.kit.independent+.55*Math.max(0,context.sustained-x.kit.independent)+.55*context.burst+guard)*(competingGuard?.60:1);
  const eligible=x.c?.rarity==='SSR'&&!['low','mid'].includes(x.plan.tier)&&!['support','secondary'].includes(x.plan.role)&&!x.tags.has('investment_carry_low')&&(score>=.45||x.plan.role==='carry'||x.tags.has('investment_carry_high'));
  return {...x,score:score+(x.plan.role==='carry'?.3:0),eligible,explicit:x.c?.rarity==='SSR'&&x.plan.tier==='high'};
 }).sort((a,b)=>Number(b.explicit)-Number(a.explicit)||b.score-a.score||ids.indexOf(a.id)-ids.indexOf(b.id));
 const high=ranked.filter(x=>x.explicit).map(x=>x.id);
 for(const x of ranked)if(high.length<budget&&x.eligible&&!high.includes(x.id))high.push(x.id);
 const factors=Object.fromEntries(ranked.map(x=>{
  let v=investmentFactor(x.c,base);
  if(high.includes(x.id))v=1;
  else if(x.c?.rarity==='SSR'&&(!x.plan.tier||x.plan.tier==='auto'))v=x.tags.has('investment_carry_low')?.55:x.score>=.65?.75:.40;
  if(!high.includes(x.id)&&x.plan.role==='support')v=Math.min(v,.35);
  if(!high.includes(x.id)&&x.plan.role==='secondary')v=Math.min(v,.65);
  return [x.id,v];
 }));
 return {budget,high,priority:ranked.filter(x=>x.c?.rarity==='SSR').map(x=>({id:x.id,score:x.score,factor:factors[x.id],reason:x.guard?'Guard durability / damage':'Sustained or burst damage'})),factors,overBudget:high.length>budget};
}
function damageInvestment(c,tag,state,cache){
 // The sole exception is the playable Polanche's actual Big Bomb, not a
 // blanket R carry exemption or a boss with a similar localized name.
 if(c?.id==='BearAltR'&&['all_enemy_damage','sacrifice_damage'].includes(tag)&&skillsFor(c,state).some(s=>s.sacrifice&&s.damageMultiplier>=10&&s.targets==='all'))return 1;
 return investmentFactor(c,state,cache);
}
// Display recovered skill resource requirements without implying MP-funded
// skills are infinitely usable, or confusing a triggered passive with an active cast.
function skillResourceSummary(type,data,description=''){
 const d=data||{},once=/once per battle/i.test(description),first=/first time/i.test(description);
 if(type==='Active'){
  if(!data)return 'MP / use limit not recovered';
  const mp=d.SpiritCost??0,limit=d.UseLimit??(once?1:0);
  return mp+' MP · '+(limit>0?limit+' use'+(limit===1?'':'s')+' / battle':'No fixed use limit');
 }
 return 'No MP cost'+(d.UseLimit>0?' · '+d.UseLimit+' trigger'+(d.UseLimit===1?'':'s')+' / battle':once?' · Once per battle':first?' · First qualifying trigger':' · Passive / triggered');
}
const skillClassLabels={main_attack:'Main Attack',basic_attack:'Basic Attack',special_ability:'Special Ability',enablement_skill:'Enablement Skill',triggered:'Triggered Effect'};
function referenceState(){
 const ids=[...new Set([...capabilityIds,...investmentIds,...applicationTags,...carryDamageTags,'carry','support','assassin','guard','endure','self_heal','self_turn','external_heal','purify','antidote','give_turn'])];
 return {tags:ids.map(id=>({id,name:id})),overrides:{},skillOverrides:{},strategy:{},includeUnique:true,awakeningBudget:6,squad:[],opponents:[]};
}
function presentation(c,state=referenceState()){
 if(!c)return {roles:[],investment:null};
 const kit=carryProfile(c,state),rows=skillsFor(c,state),tags=tagsFor(c,state),plan=planFor(c,state),factor=investmentFactor(c,state);
 const roles=[];
 const add=(id,label)=>roles.push({id,label});
 if(plan.role==='carry')add('carry',kit.main.length?'Carry (assigned)':'Carry assigned · no main attack');
 else if(plan.role==='assassin')add('assassin','Assassin (assigned)');
 else if(plan.role==='support')add('support','Support (assigned)');
 else if(plan.role==='secondary')add('secondary','Secondary (assigned)');
 else if(kit.main.length&&tags.has('carry')){
  const best=kit.main.slice().sort((a,b)=>b.solo-a.solo)[0],selfSurvival=best?.requirement==='survivor_fury'&&kit.endure&&best.solo>=.32;
  if(kit.role==='secondary'||kit.independent<.30&&Math.max(...kit.main.map(r=>r.rate))<.85||tags.has('investment_carry_low')&&kit.independent<.35)add('secondary','Secondary damage');else add('carry',kit.independent>=.65||selfSurvival?'Independent carry':'Conditional carry');
 }
 else if(tags.has('assassin')&&kit.special.length)add('assassin','Assassin');
 const support=[['poison','Poison support'],['sleep','Sleep support'],['tu_increase','TU control'],['guard','Guard'],['heal_repeatable','Healer'],['external_heal','Burst healer'],['give_turn','Turn support'],['purify','Cleanse'],['antidote','Antidote']];
 if(rows.some(x=>x.sacrifice))add('bomb','Sacrificial utility');
 const ranked=support.filter(([t])=>tags.has(t)&&!(t==='external_heal'&&tags.has('heal_repeatable'))).map(([t,label])=>({t,label,q:capabilityAssessment(c,t,state).quality??0})).sort((a,b)=>b.q-a.q);
 for(const x of ranked.slice(0,Math.max(1,4-roles.length))){const partial=x.t==='tu_increase'&&rows.some(s=>s.tags.includes('tu_increase')&&s.trigger==='attack'&&s.chance<50);add(x.t,x.label+(partial?' · partial proc':''));}
 if(!roles.length)add('support','Utility / basic damage');
 const tier=factor<=.55?'Low':factor<=.85?'Mid':'High';
 return {roles,reason:carryReason(c,state,kit,roles),investment:{tier,factor,requested:plan.tier||'auto',role:plan.role||'auto',bombException:c.id==='BearAltR'&&rows.some(s=>s.sacrifice&&s.damageMultiplier>=10)},kit};
}
function carryReason(c,state,kit,roles){
 const main=kit.main.slice().sort((a,b)=>b.solo-a.solo)[0],role=roles[0]?.label||'Utility';
 if(role.includes('assigned'))return role+' by your manual role setting; '+(main?main.name+' is its repeatable main attack.':'No qualifying repeatable main attack.');
 if(!main)return kit.special.length?role+': '+kit.special.join(' / ')+' provide strong finite damage, but cannot sustain it indefinitely.':'Support: no repeatable high-multiplier primary attack; value is in utility and/or basic attacks.';
 const requirement={dream_hunt:'needs sleeping targets',poison_eater:'needs poisoned targets',time_strike:'needs enemies delayed in the TU order',killing_spree:'must secure its own kills early',survivor_fury:'must survive '+main.unlockTU+' TU'}[main.requirement]||'does not require teammate status setup';
 const survival=kit.endure?' Endure helps it stay alive.':' No Endure in its credited kit.';
 return role+': '+main.name+' ('+main.targets+' target'+(main.targets===1?'':'s')+') '+requirement+'.'+survival+(kit.heal?' It also has self-recovery.':'')+' Estimated independent damage '+kit.independent.toFixed(2)+'; '+(role==='Conditional carry'?'the condition or startup limits independent damage.':role==='Secondary damage'?'its sustained damage is limited relative to its support value.':'its kit can contribute without dedicated status support.');
}
function filterRanked(rows,catalog,search=''){const q=search.trim().toLowerCase();return q?rows.filter(r=>[catalog[r.id]?.name,r.id].some(v=>String(v||'').toLowerCase().includes(q))):rows;}
function independentFor(id,frame){
 const k=entryVariant(frame.state,id)+'|independent',cache=frame.independentCache??=new Map();
 if(['support','assassin'].includes(roleName(frame.catalog[id],frame.state)))return 0;
 if(!cache.has(k))cache.set(k,independentCarryQuality(frame.catalog[id],frame.state)*investmentFactor(frame.catalog[id],frame.state,frame.qualityCache));
 return cache.get(k);
}
function rolePressure(frame,ids=frame.ids){
 const totals=Object.fromEntries(Object.keys(supportFamilies).map(k=>[k,0]));
 let carry=0,guardDemand=0,healDemand=0;
 for(const id of ids){
  const tags=frame.get(id);
  const q=t=>tags.has(t)?frame.quality(id,t):0;
  const strength=Math.min(1,Math.max(q('carry')/.65,independentFor(id,frame)/.65));
  carry+=strength;const endure=tags.has('endure');
  guardDemand+=strength*(endure?.65:1.25);healDemand+=strength*(endure?1.25:.55);
  for(const [family,choices] of Object.entries(supportFamilies)){
   // Burst heals do not fill the repeatable healing demand.
   const quality=family==='heal'?Math.max(q('heal_repeatable'),.35*q('external_heal'),.2*q('critical_rescue')):Math.max(...choices.map(q));
   totals[family]+=Math.min(1,quality/.65);
  }
 }
 const support=Object.values(totals).reduce((n,v)=>n+Math.min(2,v),0);
 const carryFactor=.17+1.43/(1+.72*carry**1.65);
 const supportFactor=(1+.85*Math.min(1,carry/2.5))/(1+.075*support);
 return {carry,support,totals,carryFactor,supportFactor,guardDemand,healDemand};
}
function roleMultiplier(tag,frame,pressure){
 if(!frame.strategy.roleBalance)return 1;
 const role=roleForTag(tag);if(!role)return 1;
 const p=pressure||frame.rolePressure||(frame.rolePressure=rolePressure(frame));
 if(role==='carry')return p.carryFactor;
 // Saturation within a family matters more than unrelated support.
 const demand=role==='guard'?1+.55*Math.min(1.5,p.guardDemand||0):role==='heal'?1+.45*Math.min(1.5,p.healDemand||0):1;
 return Math.max(.4,p.supportFactor*demand/(1+.35*p.totals[role]));
}
function ruleRoleFactor(r,frame,direction,context){
 if(r.weight<=0||isFlatPresenceRule(r)||!frame.strategy.roleBalance)return 1;
 // For a new pick, only its own contribution changes priority. A hybrid
 // receives distinct factors on its damage and utility, never a card penalty.
 if(r.scope!=='ally'||!context)return roleMultiplier(direction==='ally_to_candidate'?r.b:r.a,frame);
 return (roleMultiplier(r.a,frame)+roleMultiplier(r.b,frame))/2;
}
function objectiveRoleFactor(o,frame){
 // Archetype supply/payoff and anti-Endure priorities keep their explicit
 // coverage policy. Only generic and non-status utility goals get role demand.
 if(!o.tags.length||o.policy==='sleep_limit'||o.policy==='stun_payoff'||o.weight<=0||o.tags.some(t=>t.startsWith('endure_')))return 1;
 const factor=Math.max(...o.tags.map(t=>roleMultiplier(t,frame)));
 return o.policy==='sleep_supply'||o.policy==='poison_targets'||o.tags.includes('stun_repeatable')?Math.max(.85,factor):factor;
}
function guardMarginal(id,frame,ids=frame.ids){
 const others=[...new Set([...ids,id])].filter(x=>x!==id&&frame.get(x).has('guard'));
 const own=investmentFactor(frame.catalog[id],frame.state,frame.qualityCache)*frame.quality(id,'guard');
 const stronger=others.some(x=>frame.quality(x,'guard')>=.8&&investmentFactor(frame.catalog[x],frame.state,frame.qualityCache)*frame.quality(x,'guard')>own+1e-9);
 return stronger?.35:1;
}
function rawHits(id,state,catalog,allies,frame,context=false){
 const c=frame.get(id),hits=[];
 for(const r of state.rules){
  const archetypeFactor=conditionStrength(r.condition,frame);
  if(!r.enabled||r.weight===0||!archetypeFactor)continue;
  if(r.id==='starter-4'&&frame.axis.stun&&frame.statusPolicy==='none'&&!frame.ids.some(x=>frame.get(x).has('dream_hunt')))continue;
  if(r.stopWhenCovered){
   const goal=(frame.ruleCoverageRows??=coverageRows(state,catalog,frame)).find(o=>o.id===r.stopWhenCovered);
   if(frame.comparison?.covered?.[r.stopWhenCovered]??(goal?.active&&goal.amount+1e-9>=goal.target))continue;
  }
  const add=(direction,other,reversed=false)=>{
   const mode=r.repeatMode||'off',recipient=direction==='ally_to_candidate'||direction==='individual'?id:other,source=reversed?other:id;
   const group=mode==='recipient'&&direction!=='shared'?JSON.stringify([r.id,recipient]):r.id;
   const qm=r.qualityMode||'off';let factor=1;
   if(qm==='source')factor=frame.quality(source,r.a);
   if(r.id==='presence-endure'&&r.weight===5)factor*=1/(1+.20*frame.ids.filter(x=>x!==id&&frame.get(x).has('endure')).length);
   const recipientQuality=qm==='recipient'||qm==='both'?(r.scope==='enemy'?frame.qualityOpponent(recipient,r.b):frame.quality(recipient,r.b)):1;
   if(qm==='recipient')factor=recipientQuality;
   if(qm==='both')factor=Math.sqrt(frame.quality(source,r.a)*recipientQuality);
   // Same-tag symmetric matches have no source; average directions.
   if(direction==='shared'&&qm!=='off')factor=Math.sqrt(frame.quality(id,r.a)*frame.quality(other,r.a));
   if(r.id==='sleep-optional-mass'&&r.weight<0){
    const guards=state.opponents.filter(Boolean).some(x=>frame.getOpponent(x).has('guard'));
    if(!guards||skillsFor(catalog[id],state).some(s=>s.sacrifice)&&!skillsFor(catalog[id],state).some(s=>!s.sacrifice&&s.targetMode==='all_enemies'&&s.damageKind==='damage'))return;const sleepSupply=frame.ids.reduce((n,x)=>n+(frame.get(x).has('sleep')?frame.quality(x,'sleep'):0),0);factor*=Math.max(.15,1-Math.min(1,sleepSupply/2));
   }
   if(r.a==='guard'&&r.scope==='ally'&&r.weight>0&&['carry','protect_carry'].includes(r.b))factor*=(frame.get(recipient).has('endure')?1:1.6)*guardMarginal(source,frame,[...frame.ids,id]);
   if(r.a==='external_heal'&&r.b==='endure'&&r.scope==='ally'&&r.weight>0)factor*=.6+.9*Math.min(1,frame.quality(recipient,'carry')/.65);
   if(r.weight>0&&!isFlatPresenceRule(r)){
    if(combatTag(r.a)&&!['source','both'].includes(qm))factor*=damageInvestment(catalog[source],r.a,state,frame.qualityCache);
    if(r.scope==='ally'&&combatTag(r.b)&&!['recipient','both'].includes(qm))factor*=damageInvestment(catalog[recipient],r.b,state,frame.qualityCache);
   }
   factor=Math.min(2,factor);const stage=r.scope==='ally'&&r.weight>0?frame.synergy:1,roleFactor=ruleRoleFactor(r,frame,direction,context),base=r.weight*factor*stage*archetypeFactor*roleFactor;
   hits.push({ruleId:r.id,label:r.name,scope:r.scope,other,weight:base,baseWeight:base,ruleWeight:r.weight,qualityFactor:factor,stageFactor:stage,roleFactor,archetypeFactor,a:r.a,b:r.b,reversed,direction,
    repeatMode:mode,repeatPercent:((r.a==='tu_increase'&&r.b==='time_strike'&&mode==='payoff')? (r.repeatPercent??50)*Math.min(1,Math.max(0,frame.ids.reduce((n,x)=>n+(frame.get(x).has('stun_repeatable')?frame.quality(x,'stun_repeatable'):0),0)-1.2)/.6):r.repeatPercent??50),repeatKey:group,recipient,source});
  };
  if(r.scope==='individual'){if(c.has(r.a))add('individual',id);continue;}
  for(const other of (r.scope==='ally'?allies:state.opponents.filter(Boolean))){
   const o=r.scope==='enemy'?frame.getOpponent(other):frame.get(other),forward=c.has(r.a)&&o.has(r.b);
   if(r.scope==='enemy'){if(forward)add('candidate_to_enemy',other);continue;}
   if(r.a===r.b){if(forward)add('shared',other);}
   else{const mode=context?'both':r.directionMode||'both';if(forward&&mode!=='candidate_recipient')add('candidate_to_ally',other);if(c.has(r.b)&&o.has(r.a)&&mode!=='candidate_source')add('ally_to_candidate',other,true);}
  }
 }
 return hits;
}
function contextHits(state,catalog,ids,frame){
 const seen=[],hits=[];
 for(const id of ids){hits.push(...rawHits(id,state,catalog,seen,frame,true).map(h=>({...h,candidate:id})));seen.push(id);}
 return hits;
}
function groups(hits){const m=new Map();for(const h of hits)if(h.repeatMode!=='off'){if(!m.has(h.repeatKey))m.set(h.repeatKey,[]);m.get(h.repeatKey).push(h);}return m;}
function groupTotal(rows,retention){
 if(rows[0]?.repeatMode==='payoff'){const values=new Map();for(const h of rows)values.set(h.recipient,(values.get(h.recipient)||0)+h.baseWeight);return [...values.values()].sort((a,b)=>Math.abs(b)-Math.abs(a)).reduce((n,v,i)=>n+v*retention**i,0);}
 return [...rows].sort((a,b)=>Math.abs(b.baseWeight)-Math.abs(a.baseWeight)).reduce((n,h,i)=>n+h.baseWeight*Math.pow(retention,i),0);}
function applyRepeats(hits,previous=[]){
 const old=groups(previous);
 for(const [key,rows] of groups(hits)){
  const before=old.get(key)||[],p=rows[0].repeatPercent/100;
  const marginal=groupTotal([...before,...rows],p)-groupTotal(before,p);
  if(rows[0].repeatMode==='payoff'&&!before.length){
   const totals=new Map();for(const h of rows)totals.set(h.recipient,(totals.get(h.recipient)||0)+h.baseWeight);
   const sorted=[...totals.entries()].sort((a,b)=>Math.abs(b[1])-Math.abs(a[1])),factors=new Map();
   for(let i=0;i<sorted.length;){let j=i+1;while(j<sorted.length&&Math.abs(sorted[j][1]-sorted[i][1])<1e-9)j++;let f=0;for(let k=i;k<j;k++)f+=p**k;f/=j-i;for(let k=i;k<j;k++)factors.set(sorted[k][0],f);i=j;}
   for(const h of rows){h.repeatBefore=0;h.repeatCount=totals.size;h.repeatFactor=factors.get(h.recipient);h.weight=h.baseWeight*h.repeatFactor;}continue;
  }
  const sum=rows.reduce((n,h)=>n+h.baseWeight,0),factor=sum?marginal/sum:0;
  for(const h of rows){h.weight=h.baseWeight*factor;h.repeatBefore=before.length;h.repeatCount=rows.length;h.repeatFactor=factor;}
 }
 return hits;
}
const knownColor=c=>['Water','Fire','Earth'].includes(c?.element)?c.element:null;
function diversityValues(ids,catalog,frame){
 const colorCount=xs=>new Set(xs.map(id=>knownColor(catalog[id])).filter(Boolean)).size;
 const carries=ids.filter(id=>catalog[id]?.rarity==='SSR'&&investmentFactor(catalog[id],frame.state,frame.qualityCache)===1&&
  Math.max(independentFor(id,frame),frame.get(id).has('carry')?frame.quality(id,'carry'):0,frame.get(id).has('protect_carry')?frame.quality(id,'protect_carry'):0)>=.65);
 const n=colorCount(ids),m=colorCount(carries),weight=frame.strategy.colorDiversityWeight||0;
 // A second color helps; the third is only a small tie-breaker. Carry
 // diversity is worth more than general color diversity.
 return [weight*(n>=2?.35:0)+weight*(n>=3?.05:0),weight*(m>=2?.65:0)+weight*(m>=3?.025:0)];
}
function diversityHits(id,catalog,allies,frame){
 const before=diversityValues(allies,catalog,frame),after=diversityValues([...allies,id],catalog,frame);
 return ['Lineup color diversity','Carry color diversity'].flatMap((label,i)=>{
  const weight=0;return weight>1e-9?[{ruleId:i?'carry-color-diversity':'color-diversity',label,direction:'diversity',scope:'diversity',other:id,element:knownColor(catalog[id]),weight,baseWeight:weight,repeatMode:'off'}]:[];
 });
}
// Sacrifice is an acceleration of an already-selected reinforcement, not
// an extra entry slot. Value depends on a useful entry actually available.
function bombValues(ids,frame){
 const p=frame.strategy,meta=id=>{
  const key=entryVariant(frame.state,id)+'|bombmeta';
  if(!frame.qualityCache.has(key)){
   const skills=skillsFor(frame.catalog[id],frame.state);
   const bombs=skills.filter(s=>s.sacrifice&&s.type==='Active'&&resourceLimit(s,p)>0&&castLimit(s,p)>0);
   const reliability=Math.max(0,...bombs.map(s=>clamp01((s.chance??100)/100)*conditionFactor(s,p)*(s.qualityPercent??100)/100));
   const entry=Math.max(0,...skills.filter(s=>s.trigger==='entry').map(s=>Math.max(0,...s.tags.map(t=>assessment(s,p,t).qualityOpportunities||0))));
   frame.qualityCache.set(key,{reliability,entry,big:id==='BearAltR'&&bombs.some(s=>s.damageMultiplier>=10&&s.targets==='all')});
  }
  return frame.qualityCache.get(key);
 };
 const bombs=ids.filter(id=>meta(id).reliability>0);
 const acceleration=Math.max(0,...bombs.map(id=>2*meta(id).reliability*Math.min(1,Math.max(0,...ids.filter(x=>x!==id).map(x=>meta(x).entry))/.8)));
 let sweep=0;
 if(bombs.includes('BearAltR')&&meta('BearAltR').big){
  const others=ids.filter(id=>id!=='BearAltR');
  const q=(id,t)=>frame.get(id).has(t)?frame.quality(id,t):0;
  const wide=others.reduce((n,id)=>n+Math.max(q(id,'all_enemy_damage'),q(id,'selective_multi_damage')),0);
  const finish=others.reduce((n,id)=>n+Math.max(q(id,'endure_counter'),q(id,'endure_followup')),0);
  // Big Bomb forces Endure / removes fragile targets, not an Endure bypass.
  // It is strongest when broad damage or follow-up capability is missing.
  sweep=meta('BearAltR').reliability*(3.5*(1-Math.min(1,wide/1.5))+2.5*(1-Math.min(1,finish/1.75)));
 }
 return [acceleration,sweep,-1.5*Math.max(0,bombs.length-1)];
}
function bombHits(id,frame,allies){
 const a=bombValues(allies,frame),b=bombValues([...allies,id],frame);
 return ['Accelerate a useful reinforcement entry','Polanche: broad damage / force Endure','Additional sacrifice opportunity cost'].flatMap((label,i)=>{
  const weight=b[i]-a[i];return Math.abs(weight)>1e-9?[{ruleId:['bomb-entry','polanche-sweep','bomb-overlap'][i],label,direction:'individual',scope:'individual',other:id,weight,baseWeight:weight,repeatMode:'off'}]:[];
 });
}
function independentHits(id,state,catalog,allies,frame){
 const roleFactor=roleMultiplier('carry',frame),weight=independentFor(id,frame)*frame.strategy.independentCarryWeight*roleFactor*(frame.ids.length===0?1.4:1)*(frame.ids.length===1&&earlySleepIntent(frame)&&!frame.get(id).has('sleep')&&!frame.get(id).has('guard')?.70:1)*(poisonIntent(frame,allies)&&!frame.get(id).has('poison')&&!frame.get(id).has('poison_eater')?.82:1);
 const hit={ruleId:'independent-carry',label:'Independent sustained main attack',direction:'individual',scope:'individual',other:id,a:'carry',weight,baseWeight:weight,ruleWeight:weight/roleFactor,qualityFactor:1,stageFactor:1,roleFactor,archetypeFactor:1,repeatMode:'off'};
 const opening=frame.ids.length===0&&frame.get(id).has('endure')?11*Math.min(1,independentFor(id,frame)/.65):0;
 return [...(weight>1e-9?[hit]:[]),...(opening?[{...hit,ruleId:'first-carry-endure',label:'Endure on the first carry',weight:opening,baseWeight:opening,ruleWeight:opening,roleFactor:1}]:[])];
}
function poisonTempo(c,state){
 const rows=skillsFor(c,state),p=strategyOf(state);
 const actions=rows.filter(s=>s.type==='Active'&&s.tu>0&&!s.sacrifice&&!s.unlockTU&&s.tags.some(t=>t==='poison'||t==='poison_eater')&&resourceLimit(s,p)>0);
 const fast=Math.max(0,...actions.map(s=>Math.min(1.1,120/s.tu)*(s.tu>=200?.55:1)*(s.targets==='all'?1:s.targets>1?.85:.42)*(s.chance??100)/100*(s.conditional?.5:1)*Math.min(1,resourceLimit(s,p)/2)*aiOpportunityFactor(s,rows,p,'opening')));
 const turns=Math.min(.9,capabilityAssessment(c,'give_turn',state).quality||0)+Math.min(.4,capabilityAssessment(c,'self_turn',state).quality||0);
 return Math.min(1.5,fast+turns);
}
function statusEnablement(id,frame,allies){
 const p=frame.strategy, c=frame.catalog[id], rows=skillsFor(c,frame.state), tags=frame.get(id),hits=[];
 for(const [app,payoff] of [['sleep','dream_hunt'],['tu_increase','time_strike']]){
  if(!tags.has(app))continue;
  // Only the current intended Sleep plan gets the stronger first-provider priority.
  const earlySleep=app==='sleep'&&(frame.statusPolicy==='sleep'||frame.statusPolicy==='none'&&allies.length<=2&&['auto','sleep','stun_sleep'].includes(frame.strategy.archetype)&&allies.some(x=>frame.get(x).has('dream_hunt')));
  if(app==='sleep'&&!earlySleep)continue;
  const recipients=allies.filter(x=>frame.get(x).has(payoff));
  const supply=Math.min(1,frame.quality(id,app)*.5),fast=Math.max(0,...rows.filter(s=>s.tags.includes(app)&&s.type==='Active'&&!s.unlockTU&&resourceLimit(s,p)>0).map(s=>Math.min(1,(s.targets==='all'?p.activeSlots:s.targets||1)/2)*Math.min(1,130/Math.max(1,s.tu))*((s.chance??100)/100)*(s.conditional?.5:1)));
  const death=Math.max(0,...rows.filter(s=>s.tags.includes(app)&&s.trigger==='death').map(s=>Math.min(1,(s.targets==='all'?p.activeSlots:s.targets||1)/2)*(s.chance??100)/100));
  // Finite guaranteed opening Sleep is particularly valuable; late-only sources
  // cannot make an existing Dream Hunter act immediately.
  const effective=app==='sleep'?Math.min(1,.55*supply+.60*fast+.20*death):supply;
  let gain=0;
  for(const x of recipients){
   const other=allies.filter(y=>y!==x&&y!==id&&frame.get(y).has(app)).reduce((n,y)=>n+frame.quality(y,app)*.45,0);
   const own=carryProfile(frame.catalog[x],frame.state).main.filter(r=>r.requirement===payoff).reduce((v,r)=>Math.max(v,r.soloReadiness),0);
   gain=Math.max(gain,Math.min(1,Math.max(0,1-other-own))*effective);
  }
  const protect=earlySleep&&tags.has('guard')&&recipients.some(x=>!frame.get(x).has('endure'))&&!allies.some(x=>frame.get(x).has('guard'))?12:0;
  const weight=gain*(earlySleep?24:6)+protect*effective;if(weight>1e-9)hits.push({ruleId:'enable-'+app,label:app==='sleep'?'Unlock existing Dream Hunt with reliable Sleep':app==='poison'?'Enable existing Poison Eater':'Enable existing Time Strike',direction:'individual',scope:'individual',other:id,weight,baseWeight:weight,repeatMode:'off'});
 }return hits;
}
// Early intent is evidence from existing payoff users, not a new candidate's tags.
function poisonIntent(frame,ids=frame.ids){
 if(frame.statusPolicy==='sleep'||['sleep','stun_sleep'].includes(frame.strategy.archetype))return false;
 if(frame.statusPolicy==='poison')return true;
 if(!['auto','poison','stun_poison'].includes(frame.strategy.archetype)||ids.length>2)return false;
 return ids.some(x=>frame.get(x).has('poison_eater'))&&!ids.some(x=>frame.get(x).has('dream_hunt'));
}
// Reward the marginal usable main attack of already-present carries, plus
// supported poison-payoff fit. The same team value is used in full swaps.
// Application quality is not combat investment; damage payoff is.
function poisonPlanValue(ids,frame){
 const result={score:0,rows:[]};
 if(!ids.length)return result;
 for(const x of ids){
  if(!frame.get(x).has('poison_eater')||!frame.catalog[x]?.skillRecords?.length)continue;
  const c=frame.catalog[x],own=carryProfile(c,frame.state);
  const supply=Math.min(.9,ids.filter(y=>y!==x&&frame.get(y).has('poison')).reduce((n,y)=>n+frame.quality(y,'poison')*.45,0));
  if(supply<=0)continue;
  const after=carryProfile(c,frame.state,{poison:supply});
  const solo=Math.max(0,...own.main.filter(r=>r.requirement==='poison_eater').map(r=>r.quality));
  const supported=Math.max(0,...after.main.filter(r=>r.requirement==='poison_eater').map(r=>r.quality));
  const burstGain=Math.max(0,after.burst-own.burst);
  const gain=Math.max(0,supported-solo);
  const factor=investmentFactor(c,frame.state,frame.qualityCache);
  // Small fit term for a specialist that can spend turns attacking instead
  // of reapplying its own persistent status. Full readiness is not infinite.
  const fit=supported*Math.min(1,supply/.45);
  const score=factor*(14*gain+5*fit+3*burstGain);
  if(score>1e-9){result.score+=score;result.rows.push({id:x,score,supply,gain,supported,fit});}
 }
 return result;
}
function poisonPlanHits(id,frame,allies,whole=false){
 if(!poisonIntent(frame,allies))return [];
 const before=whole?{score:0,rows:[]}:poisonPlanValue(allies,frame),after=poisonPlanValue(whole?allies:[...allies,id],frame);
 const weight=after.score-before.score;if(weight<=1e-9)return [];
 const old=new Map(before.rows.map(r=>[r.id,r.score]));
 return after.rows.filter(r=>r.score-(old.get(r.id)||0)>1e-9).map(r=>({ruleId:'poison-carry-readiness',label:r.id===id?'Use existing Poison for sustained damage':'Enable existing Poison Eater damage',direction:'individual',scope:'individual',other:r.id,recipient:r.id,candidate:whole?r.id:id,weight:r.score-(old.get(r.id)||0),baseWeight:r.score-(old.get(r.id)||0),repeatMode:'off'}));
}
// Small supplemental tempo value only once a Time Strike plan is established.
function stunPlanValue(ids,frame){
 if(!frame.axis.stun||frame.statusPolicy==='sleep'||ids.length<3||!ids.some(x=>frame.get(x).has('time_strike')))return 0;
 const turn=ids.reduce((n,x)=>n+(frame.get(x).has('give_turn')?frame.quality(x,'give_turn'):0),0);
 const sustained=ids.reduce((n,x)=>n+(frame.get(x).has('stun_repeatable')?frame.quality(x,'stun_repeatable'):0),0);
 return frame.axis.stun*(4*(1-Math.exp(-turn))+3*(1-Math.exp(-sustained/2)));
}
function stunPlanHits(id,frame,allies,whole=false){
 if(!frame.axis.stun||frame.ids.length<3)return [];
 const weight=stunPlanValue(whole?allies:[...allies,id],frame)-(whole?0:stunPlanValue(allies,frame));
 return weight>1e-9?[{ruleId:'stun-plan-tempo',label:'Keep existing Time Strike moving with repeatable TU or extra turns',scope:'individual',direction:'individual',other:id,weight,baseWeight:weight,repeatMode:'off'}]:[];
}
function earlySleepIntent(frame){
 return frame.statusPolicy==='sleep'||frame.statusPolicy==='none'&&['auto','sleep','stun_sleep'].includes(frame.strategy.archetype)&&frame.ids.length<=2&&frame.ids.some(x=>frame.get(x).has('dream_hunt'))&&!frame.poisonConflict;
}
function roleKitHits(id,frame){
 const c=frame.catalog[id],key=entryVariant(frame.state,id)+'|kit';if(!frame.qualityCache.has(key))frame.qualityCache.set(key,carryProfile(c,frame.state));const intrinsic=frame.qualityCache.get(key),factor=investmentFactor(c,frame.state,frame.qualityCache),pressure=frame.rolePressure||(frame.rolePressure=rolePressure(frame));
 const supply=Object.fromEntries(applicationTags.map(t=>[t,Math.min(.9,frame.ids.filter(x=>x!==id&&frame.get(x).has(t)).reduce((n,x)=>n+frame.quality(x,t),0)*.45)]));
 const p=intrinsic.specialDetails.some(r=>r.soloAvailability<1)?carryProfile(c,frame.state,supply):intrinsic;
 const hasMain=p.main.length>0,assassin=!hasMain&&p.burst>0&&roleName(c,frame.state)!=='support';
 const tempo=poisonTempo(c,frame.state),poisonWeight=frame.axis?.poison||0;
 const values=[['assassin-burst','Limited assassin damage (not sustained carry)',assassin?p.burst*factor*4*Math.max(.5,pressure.carryFactor):0],['poison-tempo','Poison tempo: fast application / extra turns',poisonWeight*tempo*3*Math.max(.5,roleMultiplier('give_turn',frame))],['guard-durability','Invested Guard durability',frame.get(id).has('guard')&&c.rarity==='SSR'?Math.min(1,pressure.guardDemand||0)*factor*(frame.get(id).has('endure')?2.5:1.3)*guardMarginal(id,frame):0]];
 return values.filter(x=>x[2]>1e-9).map(([ruleId,label,weight])=>({ruleId,label,scope:'individual',direction:'individual',other:id,weight,baseWeight:weight,repeatMode:'off'}));
}
function scoreCandidateRaw(id,state,catalog,prepared){
 const allies=state.squad.filter(other=>other&&other!==id),frame=prepared?.frame||frameFor(state,catalog,allies);
 const prior=prepared?.prior||contextHits(state,catalog,allies,frame);
 const coverage=prepared?.coverage||coverageRows(state,catalog,frame);
 const incompatible=frame.poisonConflict&&(frame.get(id).has('sleep')||frame.get(id).has('dream_hunt'))||frame.strategy.sleepConflictThresholdPercent>0&&(frame.statusPolicy==='sleep'||(allies.some(x=>frame.get(x).has('sleep'))&&allies.some(x=>frame.get(x).has('dream_hunt'))))&&frame.get(id).has('poison_disruptive')&&frame.poisonPressure+frame.quality(id,'poison_disruptive')>=frame.strategy.sleepConflictThresholdPercent/100;
 const earlyConflict=earlySleepIntent(frame)&&frame.get(id).has('poison_disruptive')&&frame.quality(id,'poison_disruptive')>0;
 const conflict=incompatible||earlyConflict?-frame.strategy.sleepConflictPenalty:0;
 const hits=[...applyRepeats(rawHits(id,state,catalog,allies,frame),prior),...objectiveHits(id,state,frame,coverage),...diversityHits(id,catalog,allies,frame),...bombHits(id,frame,allies),...independentHits(id,state,catalog,allies,frame),...roleKitHits(id,frame),...statusEnablement(id,frame,allies),...poisonPlanHits(id,frame,allies),...stunPlanHits(id,frame,allies)];
 if(incompatible||earlyConflict)hits.push({ruleId:'sleep-poison-pressure',label:'Sleep conflicts with widespread lineup Poison',direction:'conflict',scope:'conflict',other:id,weight:conflict,baseWeight:conflict,repeatMode:'off',pressure:frame.poisonPressure});
 const sum=direction=>hits.filter(h=>h.direction===direction).reduce((s,h)=>s+h.weight,0);
 const toLineup=sum('candidate_to_ally'),toCandidate=sum('ally_to_candidate'),shared=sum('shared'),counter=sum('candidate_to_enemy'),individual=sum('individual'),objective=sum('coverage'),diversity=sum('diversity');
 const ally=toLineup+toCandidate+shared;
 const colorTie=diversityValues([...allies,id],catalog,frame).reduce((n,v)=>n+v,0);
 return {id,colorTie,score:ally+counter+individual+objective+diversity+conflict,ally,counter,toLineup,toCandidate,shared,individual,objective,diversity,conflict,incompatible:incompatible||earlyConflict,hits};
}
function candidateMatches(c,state,filter,get){
 return !c.boss&&c.visible&&(!state.squad.every(x=>!x)||(!c.skillRecords?.length?get(c.id).has('carry'):skillsFor(c,state).some(s=>mainCarrySkill(s,strategyOf(state)))&&!['support','assassin'].includes(roleName(c,state))))&&!state.squad.includes(c.id)&&(!filter.excludeIds||!filter.excludeIds.includes(c.id))&&
 (!filter.search||[c.name,c.id].some(s=>s.toLowerCase().includes(filter.search.toLowerCase())))&&
 (!filter.rarities||filter.rarities.includes(c.rarity))&&(!filter.element||c.element===filter.element)&&
 (!filter.tag||get(c.id).has(filter.tag))&&
 (!filter.investment||filter.investment.every((v,i)=>!v||(v==='unknown'?!(investmentGroups[i]?.ids||[]).some(t=>get(c.id).has(t)):get(c.id).has(v))));
}
function rank(catalog,state,filter={}){
 const cache=entryCache(),ids=state.squad.filter(Boolean),allocation=allocationPlan(state,catalog,ids,cache);
 const current=allocation.state,frame=frameFor(current,catalog,ids,cache.tags,cache.quality);
 frame.independentCache=cache.independent;
 const baseline=teamScoreRaw(current,catalog,cache,frame);
 const prepared={cache,allocation,current,frame,baseline};
 const rows=Object.values(catalog).filter(c=>candidateMatches(c,state,{...filter,search:''},id=>tagsFor(catalog[id],state))).map(c=>scoreCandidate(c.id,state,catalog,prepared))
 .filter(r=>filter.includeConflicts||!r.incompatible)
 .sort((a,b)=>Number(a.incompatible)-Number(b.incompatible)||(Math.abs(b.score-a.score)>1e-9?b.score-a.score:0)||(b.colorTie||0)-(a.colorTie||0)||catalog[a.id].name.localeCompare(catalog[b.id].name)||a.id.localeCompare(b.id)).map((r,i)=>({...r,rank:i+1}));
 return filterRanked(rows,catalog,filter.search);
}
// Reuse the current archetype and stage while valuing entry arrangements. A
// different entry placement must not win simply by changing the archetype.
function holdFrame(frame,fixed){
 if(!fixed)return frame;
 for(const k of ['archetype','axis','scopeWeights','statusPolicy','synergy','coverage','anchored','suppressed'])frame[k]=fixed[k];
 frame.profileRows=frame.profileRows.map(r=>({...r,weight:fixed.profileRows.find(x=>x.id===r.id)?.weight||0}));
 return frame;
}
function teamScoreRaw(state,catalog,cache={},fixed=null,comparison=null){
 const frame=holdFrame(frameFor(state,catalog,state.squad.filter(Boolean),cache.tags,cache.quality),fixed);
 frame.independentCache=cache.independent??new Map();
 if(comparison){frame.comparison=comparison;frame.rolePressure=comparison.rolePressure;}
 const hits=applyRepeats(contextHits(state,catalog,frame.ids,frame)),coverage=frame.ruleCoverageRows??coverageRows(state,catalog,frame);
 const seen=[];frame.independentCache=cache.independent??new Map();for(const id of frame.ids){hits.push(...diversityHits(id,catalog,seen,frame).map(h=>({...h,candidate:id})),...bombHits(id,frame,seen).map(h=>({...h,candidate:id})),...independentHits(id,state,catalog,seen,frame).map(h=>({...h,candidate:id})),...roleKitHits(id,frame).map(h=>({...h,candidate:id})),...statusEnablement(id,frame,frame.ids.filter(x=>x!==id)).map(h=>({...h,candidate:id})));seen.push(id);}
 hits.push(...poisonPlanHits(null,frame,frame.ids,true),...stunPlanHits(null,frame,frame.ids,true));
 // The existing recommendation-only widespread Poison guard needs a symmetric
 // whole-lineup equivalent. Each conflicted character is penalized exactly
 // once, even if multiple allies caused the threshold to be crossed.
 const conflictMembers=frame.poisonConflict?frame.ids.filter(id=>frame.get(id).has('sleep')||frame.get(id).has('dream_hunt')):frame.statusPolicy==='sleep'?frame.ids.filter(id=>frame.get(id).has('poison_disruptive')&&frame.quality(id,'poison_disruptive')>0):[];
 for(const id of conflictMembers){const weight=-frame.strategy.sleepConflictPenalty;hits.push({ruleId:'sleep-poison-pressure',label:'Sleep conflicts with widespread lineup Poison',direction:'conflict',scope:'conflict',other:id,candidate:id,weight,baseWeight:weight,repeatMode:'off',pressure:frame.poisonPressure});}
 const components={ally:0,counter:0,individual:0,diversity:0,conflict:0,coverage:coverage.reduce((n,o)=>n+o.points,0)};
 for(const h of hits){const k=h.scope==='enemy'?'counter':h.scope;if(Object.hasOwn(components,k))components[k]+=h.weight;}
 return {colorTie:diversityValues(frame.ids,catalog,frame).reduce((n,v)=>n+v,0),score:hits.reduce((total,h)=>total+h.weight,0)+components.coverage,components,hits,coverage,archetype:frame.archetype,autoContext:frame.autoContext,profileRows:frame.profileRows,axis:frame.axis,statusPolicy:frame.statusPolicy,suppressed:frame.suppressed,poisonPressure:frame.poisonPressure,poisonConflict:frame.poisonConflict,conflictMembers,carryRows:frame.carryRows,rolePressure:frame.rolePressure||rolePressure(frame),anchored:frame.anchored||false};
}
// Reinforcement opportunity allocation. Only on-entry skills are scoped:
 // revenge, attack procs, active actions, and permanent passives are unchanged.
function entryCache(cache={}){
 cache.tags??=new Map();cache.quality??=new Map();cache.independent??=new Map();cache.entryMeta??=new Map();return cache;
}
function entryMeta(id,state,catalog,cache){
 const key=id+'|'+Number(uniqueEnabled(state,id));if(cache.entryMeta.has(key))return cache.entryMeta.get(key);
 const p=strategyOf(state),skills=skillsFor(catalog[id],{...state,_entryUses:undefined}),tags=tagsFor(catalog[id],{...state,_entryUses:undefined});
 const entries=skills.filter(s=>s.trigger==='entry'&&(s.chance??100)>0&&(s.qualityPercent??100)>0&&[...s.tags,...skillCapabilities(s)].some(t=>tags.has(t)));
 const retreat=tags.has('reserve_move')&&skills.some(s=>skillCapabilities(s).has('reserve_move')&&resourceLimit(s,p)>0&&castLimit(s,p)>0&&(s.chance??100)>0&&(s.qualityPercent??100)>0);
 const out={id,entries,retreat};cache.entryMeta.set(key,out);return out;
}
function withEntries(state,plan,scope){
 return {...state,_entryUses:Object.fromEntries(scope.map(id=>[id,plan.uses[id]||0]))};
}
function entryPlan(state,catalog,ids,cache=entryCache(),fixed=null,scoreAllocation=null){
 entryCache(cache);
 const meta=ids.map(id=>entryMeta(id,state,catalog,cache)),retreat=meta.some(x=>x.retreat),capacity=retreat?3:2;
 const pool=meta.filter(x=>x.entries.length).flatMap(x=>Array.from({length:x.retreat?2:1},(_,i)=>({id:x.id,copy:i+1,skills:x.entries.map(s=>s.name)})));
 const plan={capacity,retreat,uses:{},selected:[],pool};
 if(!pool.length)return plan;
 const scoped={...state,squad:ids};const pick=rows=>{const uses={};for(const row of rows)uses[row.id]=(uses[row.id]||0)+1;return {...plan,uses,selected:rows};};
 // All available entries can be used without competition.
 if(pool.length<=capacity)return pick(pool);
 // Compare every feasible allocation of this very small pool, not every
 // possible lineup. Score the actual existing rules, not a new retreat bonus.
 // A second copy requires the first; ties favor existing lineup order. All plans use identical strategy and stage weights.
 const empty=withEntries(scoped,plan,ids);
 const reference=fixed||frameFor(empty,catalog,ids,cache.tags,cache.quality);
 let best=null,bestScore=-Infinity;
 function choose(i,rows){
  if(rows.length===capacity){
   if(rows.some(x=>x.copy===2&&!rows.some(y=>y.id===x.id&&y.copy===1)))return;
   const next=pick(rows),score=scoreAllocation?scoreAllocation(next):teamScoreRaw(withEntries(scoped,next,ids),catalog,cache,reference).score;
   if(score>bestScore+1e-8){bestScore=score;best=next;}return;
  }
  if(pool.length-i<capacity-rows.length)return;
  for(let j=i;j<pool.length;j++)choose(j+1,[...rows,pool[j]]);
 }
 choose(0,[]);return best||plan;
}
// A full awakening is a per-character SSR budget, including stat-only SSRs.
// All active/passive skills remain available. Exact small-subset
// search, jointly with the existing reinforcement allocation.
function allocationPlan(state,catalog,ids,cache=entryCache(),fixed=null,evaluate=null,comparison=null){
 const uniqueIds=ids.filter(id=>catalog[id]?.skillRecords?.some(s=>s.type==='Unique')),free=state.includeUnique===false?[]:uniqueIds.filter(id=>['R','SR'].includes(catalog[id].rarity)),eligible=ids.filter(id=>catalog[id]?.rarity==='SSR'),budget=awakeningBudget(state),n=Math.min(budget,eligible.length);
 const scoped={...state,squad:ids};
 // Candidate comparisons share the current strategy. Completed teams use their own fit.
 const reference=fixed||{};
 entryCache(cache);
 // Establish investment from the intended full kit, not from the awakening
 // subset being tested. Otherwise a carry can lose High just to evade priority.
 const invest=investmentPlan(withAwakening(scoped,[...eligible,...free],ids),catalog,ids,cache);
 const high=eligible.filter(id=>invest.high.includes(id)),required=Math.min(n,high.length);
 let best=null,bestScore=-Infinity;
 function consider(selected){
  if(selected.filter(id=>high.includes(id)).length!==required)return;
  const awakeBase=withAwakening(scoped,[...selected,...free],ids),awake={...awakeBase,_investment:invest.factors};
  // A modest stat-value preference in allocation only, not a team score bonus.
  const midPreference=selected.filter(id=>!high.includes(id)&&invest.factors[id]>=.65).length*2;
  const awakeningPlan={budget,selected: [...selected,...free],paid: selected.slice(),free,eligible};
  const scores=new Map();
  function value(entry){
   if(evaluate)return evaluate(awake,entry,awakeningPlan,invest);
   if(!scores.has(entry))scores.set(entry,teamScoreRaw(withEntries(awake,entry,ids),catalog,cache,null,comparison));
   return scores.get(entry).score;
  }
  const entry=entryPlan(awake,catalog,ids,cache,reference,value),score=value(entry)+midPreference;
  if(score>bestScore+1e-8){bestScore=score;best={state:withEntries(awake,entry,ids),entryPlan:entry,awakeningPlan,investmentPlan:invest,result:scores.get(entry)};}
 }
 function choose(i,selected){
  if(selected.length===n){consider(selected);return;}
  for(let j=i;j<=eligible.length-(n-selected.length);j++)choose(j+1,[...selected,eligible[j]]);
 }
 choose(0,[]);return best;
}
function swapReference(before){
 return {rolePressure:before.rolePressure,targets:Object.fromEntries(before.coverage.filter(o=>o.demandTag||o.policy==='sleep_supply').map(o=>[o.id,o.target])),gates:Object.fromEntries(before.coverage.filter(o=>o.freezeDemand).map(o=>[o.id,{active:o.active,strength:o.strength}])),covered:Object.fromEntries(before.coverage.map(o=>[o.id,o.active&&o.amount+1e-9>=o.target]))};
}
function teamScore(state,catalog,cache={},comparison=null){
 entryCache(cache);const ids=state.squad.filter(Boolean),plan=allocationPlan(state,catalog,ids,cache,null,null,comparison);
 const result=plan.result;
 return {...result,entryPlan:plan.entryPlan,awakeningPlan:plan.awakeningPlan,investmentPlan:plan.investmentPlan};
}
// Explanation evidence is deliberately separate from the scored contributions.
 // Preserve even zero-point or already-covered goals so a swap cannot hide losses.
 function explanationCoverage(rows){return rows.map(o=>({id:o.id,name:o.name,active:o.active,amount:o.amount,target:o.target,unit:o.unit||o.metric,policy:o.policy,points:o.points,weight:o.weight,strength:o.strength,roleFactor:o.roleFactor,contributors:o.contributors}));}
 function explanationComparison(before,after){return {before:explanationCoverage(before.coverage),after:explanationCoverage(after.coverage),beforeAxis:before.axis,afterAxis:after.axis};}
 function scoreCandidate(id,state,catalog,prepared){
 const allies=state.squad.filter(x=>x&&x!==id),ids=[...allies,id];
 const cache=prepared?.cache||entryCache(),before=prepared?.allocation||allocationPlan(state,catalog,allies,cache);
 const current=before.state,fixed=prepared?.frame||frameFor(current,catalog,allies,cache.tags,cache.quality);
 fixed.independentCache=cache.independent;
 const baseline=prepared?.baseline||teamScoreRaw(current,catalog,cache,fixed);
 const evaluated=new Map();
 function evaluate(awake,plan,awaken,invest){
  const key=JSON.stringify([awaken.selected,plan.uses,awake._investment]);
  if(evaluated.has(key))return evaluated.get(key);
  // Retained context must exclude the candidate, even when its skills are
  // in the allocation map. Scope the state separately for full-team checks.
  const projected={...withEntries(awake,plan,ids),squad:allies};
  const unchanged=allies.every(x=>(before.entryPlan.uses[x]||0)===(plan.uses[x]||0)&&uniqueEnabled(current,x)===uniqueEnabled(projected,x)&&current._investment?.[x]===projected._investment?.[x]);
  const frame=holdFrame(frameFor(projected,catalog,allies,cache.tags,cache.quality),fixed);
  frame.independentCache=cache.independent;
  frame.comparison=swapReference(baseline);
  frame.rolePressure=fixed.rolePressure||(fixed.rolePressure=rolePressure(fixed));
  const result=scoreCandidateRaw(id,projected,catalog,{frame,prior:contextHits(projected,catalog,allies,frame),coverage:coverageRows(projected,catalog,frame)});
  result.entryPlan=plan;result.entryBefore=before.entryPlan;result.awakeningPlan=awaken;result.awakeningBefore=before.awakeningPlan;result.investmentPlan=invest||investmentPlan(awake,catalog,ids,cache);result.investmentBefore=before.investmentPlan;
  if(!unchanged){
   const next=teamScoreRaw(projected,catalog,cache,fixed,swapReference(baseline)),adjustment=next.score-baseline.score;
   if(Math.abs(adjustment)>1e-9){
    result.hits.push({ruleId:'allocation-reallocation',label:'Awakening / reinforcement / investment reallocation',direction:'individual',scope:'individual',other:id,a:'',b:'',weight:adjustment,baseWeight:adjustment,ruleWeight:adjustment,qualityFactor:1,stageFactor:1,archetypeFactor:1,repeatMode:'off',entryAdjustment:true});
    result.individual+=adjustment;result.score+=adjustment;
   }
   result.entryAdjustment=adjustment;
  }
  evaluated.set(key,{result,projected,unchanged});return {result,projected,unchanged};
 }
 const after=allocationPlan(state,catalog,ids,cache,fixed,(awake,entry,awaken,invest)=>evaluate(awake,entry,awaken,invest).result.score);
 const {result,projected,unchanged}=evaluate(after.state,after.entryPlan,after.awakeningPlan,after.investmentPlan);
 if(result.incompatible||!unchanged||after.entryPlan.pool.length&&(after.entryPlan.uses[id]||0)>0){
  const post=teamScoreRaw({...projected,squad:ids},catalog,cache,fixed);
  if(post.conflictMembers.some(x=>!baseline.conflictMembers.includes(x)))result.incompatible=true;
 }
 // Measure delivered coverage under the selected awakening and entry plan,
 // against the original priorities. Do not use these measurements to rank.
 const expanded={...projected,squad:ids};
 const evidenceFrame=holdFrame(frameFor(expanded,catalog,ids,cache.tags,cache.quality),fixed);
 evidenceFrame.independentCache=cache.independent;
 evidenceFrame.comparison=swapReference(baseline);evidenceFrame.rolePressure=evidenceFrame.comparison.rolePressure;
 result.explanation=explanationComparison(baseline,{coverage:coverageRows(expanded,catalog,evidenceFrame),axis:fixed.axis});
 return result;
}
// Compare full-team capability under the original squad's role prices and
// demand targets. Re-evaluate real coverage, conditions, fit and allocations;
// the outgoing card is never an ally. A fresh live score can differ.
const SWAP_EPSILON=1e-8;
function fullLineup(state,catalog){
 return state.squad.length===6&&state.squad.every(id=>id&&catalog[id])&&new Set(state.squad).size===6;
}
function compareSwap(before,after,outgoing,incoming){
 const oldLinks=before.hits.filter(h=>h.scope==='ally'&&(h.candidate===outgoing||h.other===outgoing));
 const newLinks=after.hits.filter(h=>h.scope==='ally'&&(h.candidate===incoming||h.other===incoming));
 const sum=xs=>xs.reduce((n,h)=>n+h.weight,0);
 const lost=-sum(oldLinks),gained=sum(newLinks);
 const components=Object.fromEntries(Object.keys(before.components).map(k=>[k,after.components[k]-before.components[k]]));
 const retained=components.ally-lost-gained;
 const byRule=new Map();
 function collect(t,side){
  const add=(key,label,scope,weight,detail)=>{let row=byRule.get(key);if(!row){row={id:key,label,scope,before:0,after:0};byRule.set(key,row);}row[side]+=weight;if(detail)row[side+'Detail']=detail;};
  for(const h of t.hits)add(h.scope+':'+h.ruleId,h.label,h.scope,h.weight);
  for(const o of t.coverage)add('coverage:'+o.id,o.name,'coverage',o.points,{active:o.active,amount:o.amount,target:o.target});
 }
 collect(before,'before');collect(after,'after');
 const ruleChanges=[...byRule.values()].map(r=>({...r,delta:r.after-r.before})).filter(r=>Math.abs(r.delta)>SWAP_EPSILON).sort((a,b)=>Math.abs(b.delta)-Math.abs(a.delta)||a.id.localeCompare(b.id));
 return {components,lost,gained,retained,oldLinks,newLinks,ruleChanges,attributionBefore:before.hits,attributionAfter:after.hits,explanation:explanationComparison(before,after)};
}
function rankSwaps(catalog,state,filter={}){
 const empty={rows:[],baseline:null,evaluated:0,poolSize:0,slots:0,blockedPositive:0,valid:true};
 if(!fullLineup(state,catalog))return {...empty,valid:false};
 const cache={tags:new Map(),quality:new Map(),independent:new Map()},get=id=>{if(!cache.tags.has(id))cache.tags.set(id,tagsFor(catalog[id],state));return cache.tags.get(id);};
 const before=teamScore(state,catalog,cache),comparison=swapReference(before),pool=Object.values(catalog).filter(c=>candidateMatches(c,state,{...filter,search:''},get));
 const core=liveCore(state,catalog),anchor=core.anchor,origin=core.origin,locked=new Set(core.locked||[]);
 const slots=state.squad.map((id,slot)=>({id,slot})).filter(x=>!locked.has(x.id)&&(filter.slot==null||filter.slot===x.slot));
 const rows=[];let evaluated=0,blockedPositive=0,blockedCore=0,blockedFinalContext=0;
 // A last-slot replacement must improve the completed team AND the
 // original five-member recommendation context. This prevents immediate
 // reversals without relaxing the full-team frozen-role safeguards.
 let fifth=null;
 function finalContext(id){
  if(!fifth){
   const base={...state,squad:[...state.squad.slice(0,5),null]},cache=entryCache(),ids=base.squad.filter(Boolean);
   const allocation=allocationPlan(base,catalog,ids,cache),current=allocation.state,frame=frameFor(current,catalog,ids,cache.tags,cache.quality);
   frame.independentCache=cache.independent;
   const prepared={cache,allocation,current,frame,baseline:teamScoreRaw(current,catalog,cache,frame)};
   fifth={base,prepared,incumbent:scoreCandidate(state.squad[5],base,catalog,prepared)};
  }
  const next=scoreCandidate(id,fifth.base,catalog,fifth.prepared);
  return next.score-fifth.incumbent.score;
 }
 for(const {id:outgoing,slot} of slots){
  for(const c of pool){
   const squad=state.squad.slice();squad[slot]=c.id;
   const after=teamScore({...state,squad},catalog,cache,comparison);evaluated++;
   if(core.mode!=='pivot'&&anchor.length>=3){
    const fixed=frameFor(withEntries(withAwakening(state,before.awakeningPlan.selected,state.squad),before.entryPlan,state.squad),catalog,anchor,cache.tags,cache.quality,true);
    const required=fixed.profileRows.filter(r=>['sleep','poison','stun','balanced'].includes(r.id)&&r.weight>=.65&&r.eligible&&r.fit>=35);
    const floor=core.mode==='flexible'?Math.min(.5,fixed.strategy.coreFitRetentionPercent/100):fixed.strategy.coreFitRetentionPercent/100;
    const loss=required.some(r=>{const next=after.profileRows.find(x=>x.id===r.id);return !next.eligible||next.fit+1e-9<r.fit*floor||!(after.axis[r.id]>0);});
    if(loss||core.mode!=='flexible'&&origin.filter(id=>squad.includes(id)).length<2){blockedCore++;continue;}
   }
   const delta=after.score-before.score;
   if(!(delta>SWAP_EPSILON))continue;
   const finalContextDelta=slot===5?finalContext(c.id):null;
   if(finalContextDelta!==null&&finalContextDelta<=SWAP_EPSILON){blockedFinalContext++;continue;}
   // Enforce the existing strict Sleep policy in both directions: adding
   // Sleep to Poison OR enough Poison to make retained Sleep incompatible.
   // A pre-existing conflict may be reduced, but never introduce a new one
   // unless the researcher explicitly requests conflicting candidates.
   const incompatible=after.conflictMembers.some(id=>!before.conflictMembers.includes(id));
   if(incompatible){blockedPositive++;if(!filter.includeConflicts)continue;}
   rows.push({id:c.id,outgoing,slot,delta,finalContextDelta,colorTie:(after.colorTie||0)-(before.colorTie||0),beforeScore:before.score,afterScore:after.score,incompatible,
    beforeAxis:before.axis,afterAxis:after.axis,entryBefore:before.entryPlan,entryPlan:after.entryPlan,awakeningBefore:before.awakeningPlan,awakeningPlan:after.awakeningPlan,investmentBefore:before.investmentPlan,investmentPlan:after.investmentPlan,conflictMembers:after.conflictMembers,...compareSwap(before,after,outgoing,c.id)});
  }
 }
 rows.sort((a,b)=>Number(a.incompatible)-Number(b.incompatible)||(Math.abs(b.delta-a.delta)>SWAP_EPSILON?b.delta-a.delta:0)||(b.colorTie||0)-(a.colorTie||0)||catalog[a.id].name.localeCompare(catalog[b.id].name)||a.id.localeCompare(b.id)||a.slot-b.slot);
 return {rows:filterRanked(rows.map((r,i)=>({...r,rank:i+1})),catalog,filter.search),baseline:before.score,evaluated,poolSize:pool.length,slots:slots.length,blockedPositive,blockedCore,blockedFinalContext,valid:true};
}

return {investmentPlan,carryReason,skillResourceSummary,poisonTempo,skillClassLabels,presentation,referenceState,filterRanked,aiOpportunityFactor,classifySkill,carryProfile,killReadiness,antiEndureAssessment,buildCatalog,liveCore,entryPlan,allocationPlan,awakeningBudget,rolePressure,roleMultiplier,independentCarryQuality,independentCarryAssessment,exposureFactor,turnCarryFactor,skillMagnitude,impactFor,mainCarrySkill,sustainedProtectQuality,autoTags,tagsFor,scoreCandidate,rank,rankSwaps,teamScore,swapReference,investmentFactor,compareSwap,SWAP_EPSILON,roleMap,investmentGroups,investmentIds,capabilityIds,reservedIds,normalizeRules,isFlatPresenceRule,makeFlatPresenceRule,skillsFor,assessment,capabilityAssessment,strategyOf,frameFor,conditionMatches,conditionStrength,coverageFraction,coverageRows,archetypes,derivedCapabilities,skillCapabilities};
});
