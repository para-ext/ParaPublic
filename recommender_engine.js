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
   const zeroVariant=base?{rawId:baseId,description:baseDesc,chance:Number(baseDesc.match(/(\d+(?:\.\d+)?)%\s*(?:success rate|chance|probability)/i)?.[1]??100),...skillMagnitude(baseDesc,base.data||{},base.configComponents||[])}:null;
   skillRecords.push({...info,zeroVariant,rawId,description:desc,targets,damageKind,targetMode,rawTargeting:rawTargets,rawDamageType:data.DamageType||'',tu:type==='Active'?(data.TUCost??null):null,spirit:type==='Active'?(data.SpiritCost??0):0,
    useLimit:type==='Active'?(data.UseLimit??(/once per battle/i.test(desc)?1:0)):proc&&!/first time|once per battle/i.test(desc)?0:1,chance,qualityPercent:100,conditional:!!data.UseCondition||type!=='Active',condition:data.UseCondition||'',trigger,...magnitude,tags:info.tags||[]});

  }
  const l=loc.characters?.[id]||{};
  out[id]={id,name:l.displayName||id,rarity:d.Rarity,element:d.Element,boss:Object.prototype.hasOwnProperty.call(sections.bossPortraits||{},id),visible:d.Visible!==false,evidence,skillRecords};
 }
 return out;
}
const capabilityIds=['poison_active','poison_mass','poison_multi','poison_repeatable','poison_entry','poison_revenge','poison_eater_repeatable','poison_eater_limited','sleep_active','sleep_multi','sleep_repeatable','stun_active','stun_multi','tu_exposure_130','tu_exposure_200','poison_burst','sleep_burst','stun_burst','stun_repeatable','dream_hunt_burst','dream_hunt_repeatable','time_strike_burst','time_strike_repeatable','all_enemy_damage','sleep_disruption_mass','sleep_disruption_forced','sleep_disruption_optional_mass','selective_damage','selective_multi_damage','poison_selective_single','poison_disruptive','poison_single_only','endure_counter','endure_counter_sleep','endure_followup','protect_carry','protect_burst','critical_rescue','heal_repeatable','self_turn','sacrifice_damage','sacrifice_status','reserve_move','low_investment_utility','opener_utility'];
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
const defaultsStrategy={selfTurnCarryPercent:15,allyTurnCarryPenaltyPercent:15,archetype:'balanced',blendMode:'auto',blendThreshold:65,blendWeights:{balanced:100,stun:0,poison:0,sleep:0},attackProcPercent:75,colorDiversityWeight:0,sleepConflictThresholdPercent:150,sleepConflictPenalty:30,entryPercent:35,stageScaling:false,synergyStage:[100,100,100,100,100,100,100],coverageStage:[100,100,100,100,100,100,100],horizon:600,spirit:6,activeSlots:4,conditionalPercent:50,triggerPercent:35,criticalTargetPercent:30,tuRisk130Percent:10,tuRisk200Percent:20,independentCarryWeight:12,selfEnablingPercent:100,poisonRefreshPercent:35,stunConversionPercent:50,soloConditionPercent:20,balancedStatusCapPercent:25,balancedStunCapPercent:65,coreFitRetentionPercent:75,roleBalance:true};
const strategyOf=state=>({...defaultsStrategy,...state.strategy});
const awakeningBudget=state=>state.includeUnique===false?0:Math.max(0,Math.min(6,Math.floor(Number(state.awakeningBudget??6)||0)));
const uniqueEnabled=(state,id,rarity)=>state.includeUnique!==false&&(['R','SR'].includes(rarity)||(state._awakened?.[id]??(awakeningBudget(state)>0)));
const withAwakening=(state,selected,ids)=>({...state,_awakened:Object.fromEntries(ids.map(id=>[id,selected.includes(id)]))});

function skillsFor(c,state){
 if(!c)return [];
 const overrides=state.skillOverrides?.[c.id]||{};
 const entryUses=state._entryUses?.[c.id];
 const rows=(c.skillRecords||[]).filter(s=>(s.type!=='Unique'||state.includeUnique!==false&&(uniqueEnabled(state,c.id,c.rarity)||s.zeroVariant))&&(s.trigger!=='entry'||entryUses!==0)).map(s=>s.type==='Unique'&&!uniqueEnabled(state,c.id,c.rarity)?{...s,...s.zeroVariant}:s).map(s=>({...s,...(overrides[s.id]||{}),original:s,overridden:!!overrides[s.id],...(s.trigger==='entry'&&entryUses!==undefined?{entryUses}:{})}));
 const selective=rows.some(s=>s.type==='Active'&&s.targetMode==='selective'&&s.tags.includes('dream_hunt'));
 return rows.map(s=>{
  if(s.trigger==='attack')s.procSources=rows.filter(a=>a.type==='Active'&&a.damageKind==='damage'&&a.tu>0&&(!s.tags.includes('sleep')||a.targetMode==='selective'||a.tags.includes('dream_hunt')));
  // An optional mass attack is a smaller risk when the kit includes an
  // independently usable selective Dream Hunt. Not an AI-use guarantee.
  if(selective&&s.type==='Active'&&s.targetMode==='all_enemies'&&s.damageKind==='damage'&&!s.tags.includes('dream_hunt'))s.optionalMass=true;
  return s;
 });
}
const carryDamageTags=['poison_eater','time_strike','dream_hunt','survivor_fury','killing_spree'];
const protectDamage=s=>s.tags.some(t=>t==='survivor_fury'||t==='killing_spree');
const sustainableProtect=s=>s.type==='Active'&&s.damageKind==='damage'&&protectDamage(s)&&s.useLimit===0&&s.spirit===0&&s.tu>0&&!s.sacrifice;
function mainCarrySkill(s,p){
 if(s.type!=='Active'||s.damageKind!=='damage'||!s.tags.some(t=>carryDamageTags.includes(t))||!(s.tu>0)||s.sacrifice)return false;
 // A free, uncapped scaling attack is a sustained carry; a paid or limited
 // attack can still be a carry if it is deliverable at least twice.
 const budget=resourceLimit(s,p),casts=castLimit(s,p);
 return budget>=2&&casts>=2||s.useLimit===0&&s.spirit===0&&p.horizon>(s.unlockTU||0);
}
function skillCapabilities(s){
 const out=new Set(),active=s.type==='Active',multi=s.targets==='all'||s.targets>1,free=s.useLimit===0&&s.spirit===0&&!s.sacrifice;
 // Burst here means bounded/paid multi-target application or an event
 // trigger; sustained means free, uncapped active. Conditions are retained
 // in the quality model; a tag is not a guarantee of AI use.
 for(const [tag,prefix] of [['poison','poison'],['sleep','sleep'],['tu_increase','stun']]){
  if(!s.tags.includes(tag))continue;
  if(active){out.add(prefix+'_active');if(multi)out.add(prefix+'_multi');if(free)out.add(prefix+'_repeatable');}
  if((active&&(multi||s.sacrifice)&&!free)||s.trigger==='entry'||s.trigger==='death'||s.trigger==='attack'&&s.useLimit>0)out.add(prefix+'_burst');
  if(['attack','attacked'].includes(s.trigger)&&s.useLimit===0)out.add(prefix+'_repeatable');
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
   out.add('all_enemy_damage');if(!dream)out.add(s.optionalMass||s.sacrifice?'sleep_disruption_optional_mass':'sleep_disruption_mass');
  }else if(s.targetMode==='forced'&&!dream)out.add('sleep_disruption_forced');
  else if(active&&s.targetMode==='selective'&&Number.isInteger(s.targets)){
   out.add('selective_damage');if(s.targets>1)out.add('selective_multi_damage');
   // Follow-up damage can finish an ordinary Endure survivor at 1 HP;
   // it does not ignore Endure. Dream Hunt and poison are handled separately.
   if(!dream&&!s.tags.includes('poison'))out.add('endure_followup');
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
 if(['external_heal','self_heal','heal_repeatable'].includes(tag))return s.healPercent==null?1:s.healPercent/50;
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
  }else if(targets!=null){
   const casts=Math.min(s.useLimit||Infinity,Math.floor(p.horizon/160));
   best={opportunities:casts*targets*reliability,casts,targetsResolved:targets};
  }
  return {...s,...best,resourceCasts:s.useLimit||Infinity,probability:reliability,impactFactor:magnitude,qualityOpportunities:best.opportunities*magnitude*manual,tuRisk:'',procEstimate:true};
 }
 const resourceCasts=s.type==='Active'||s.trigger==='entry'?resourceLimit(s,p):1,timeCasts=castLimit(s,p);
 const casts=Math.min(resourceCasts,timeCasts);
 const persistent=s.type!=='Active'&&['guard','endure'].includes(tag);
 const probability=(s.chance??100)/100*(persistent?1:s.type==='Active'?(conditionFactor(s,p)):s.trigger==='entry'?p.entryPercent/100:p.triggerPercent/100);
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
  const condition=s.tags.includes('killing_spree')?.65:s.unlockTU?1:conditionFactor(s,p);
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
function independentCarryQuality(c,state){return independentCarryAssessment(c,state).quality;}
function turnCarryFactor(c,state){
 const skills=skillsFor(c,state),o=state.overrides?.[c?.id]||{};
 const strength=t=>o.remove?.includes(t)&&!o.add?.includes(t)?0:Math.max(o.add?.includes(t)?1:0,...skills.filter(s=>s.tags.includes(t)).map(s=>Math.min(1,(s.chance??100)/100*(s.qualityPercent??100)/100)));
 const p=strategyOf(state);return Math.max(0,1+(p.selfTurnCarryPercent*strength('self_turn')-p.allyTurnCarryPenaltyPercent*strength('give_turn'))/100);
}
function capabilityAssessment(c,tag,state){
 const p=strategyOf(state),rows=skillsFor(c,state).filter(s=>tag==='carry'?mainCarrySkill(s,p):s.tags.includes(tag)||skillCapabilities(s).has(tag)).map(s=>assessment(s,p,tag));
 if(['guard','endure'].includes(tag)&&rows.some(s=>s.persistent)){
  const value=Math.max(0,...rows.filter(s=>s.persistent).map(s=>s.qualityOpportunities||0));
  return {tag,rows,opportunities:Math.max(0,...rows.map(s=>s.opportunities||0)),weightedOpportunities:value,quality:Math.min(4,value)};
 }
 if(tag==='heal_repeatable'&&!rows.some(s=>s.casts>=2))return {tag,rows,opportunities:0,weightedOpportunities:0,quality:0};
 const active=rows.filter(s=>s.type==='Active'&&(s.tu>0||s.tu===0&&(s.sacrifice||skillCapabilities(s).has('reserve_move')))&&s.targetsResolved!=null),triggered=rows.filter(s=>s.type!=='Active'&&s.targetsResolved!=null);
 const memo=new Map();
 function best(i,time,spirit,weighted,sacrificed=false){
  if(i===active.length)return 0;
  const key=i+':'+time+':'+spirit+':'+weighted+':'+sacrificed;if(memo.has(key))return memo.get(key);
  const s=active[i],max=Math.min(s.sacrifice&&sacrificed?0:Infinity,resourceLimit(s,p),castLimit(s,p),s.tu>0?(s.useLimit===1&&time>0?Math.max(1,Math.floor(time/s.tu)):Math.floor(time/s.tu)):1,s.spirit>0?Math.floor(spirit/s.spirit):Infinity);
  let value=0;for(let n=0;n<=max;n++)value=Math.max(value,n*s.targetsResolved*s.probability*(weighted?s.impactFactor*(s.qualityPercent??100)/100*(s.exposureFactor??1):1)+best(i+1,Math.max(0,time-n*s.tu),spirit-n*s.spirit,weighted,sacrificed||s.sacrifice&&n>0));
  memo.set(key,value);return value;
 }
 const opportunities=best(0,p.horizon,p.spirit,false)+triggered.reduce((v,s)=>v+(s.opportunities||0),0);
 const weightedOpportunities=best(0,p.horizon,p.spirit,true)+triggered.reduce((v,s)=>v+(s.qualityOpportunities||0),0);
 if(['critical_rescue','give_turn','self_turn','opener_utility'].includes(tag))return {tag,rows,opportunities,weightedOpportunities,quality:rows.some(s=>s.targetsResolved!=null)?Math.min(2,weightedOpportunities):null};
 if(tag==='protect_carry'){
  const strength=Math.max(0,...rows.map(s=>sustainedProtectQuality(s,p)));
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
 const result=new Set([...effectiveOriginal,...derivedCapabilities(character,state)].filter(t=>allowed.has(t)));
 for(const t of o.remove||[])result.delete(t);
 // Suppressing a broad mechanic suppresses its derived sub-capabilities;
 // a researcher can still explicitly add an individual sub-capability.
 for(const [parent,prefix] of [['poison','poison_'],['sleep','sleep_'],['tu_increase','stun_'],['poison_eater','poison_eater_'],['dream_hunt','dream_hunt_'],['time_strike','time_strike_']])if((o.remove||[]).includes(parent))for(const t of capabilityIds)if(t.startsWith(prefix)&&(parent!=='poison'||!t.startsWith('poison_eater_')))result.delete(t);
 if((o.remove||[]).includes('poison'))result.delete('endure_counter');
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
  if(allowed.has(role)&&!(o.remove||[]).includes(role)&&(role==='carry'?(character.skillRecords?.length?skills.some(s=>mainCarrySkill(s,settings)&&s.tags.some(t=>effectiveCarryTags.includes(t))):effectiveCarryTags.length>0):tags.some(t=>result.has(t)||(o.add||[]).includes(t))))result.add(role);
 }
 for(const t of o.add||[])if(allowed.has(t))result.add(t);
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
const entryVariant=(state,id)=>id+'|awake:'+Number(uniqueEnabled(state,id))+'|entry:'+ (state._entryUses?.[id]??'intrinsic');
function frameFor(state,catalog,ids,cache=new Map(),qualityCache=new Map(),naturalOnly=false){
 const opponentState={...state,_entryUses:undefined,_awakened:undefined,awakeningBudget:6};
 const getWith=(id,st)=>{const k=entryVariant(st,id);if(!cache.has(k))cache.set(k,tagsFor(catalog[id],st));return cache.get(k);};
 const get=id=>getWith(id,state),getOpponent=id=>getWith(id,opponentState);
 const count=(tag,side='lineup')=>(side==='opponent'?state.opponents.filter(Boolean):ids).filter(id=>(side==='opponent'?getOpponent(id):get(id)).has(tag)).length;
 const strategy=strategyOf(state);
 const qualityWith=(id,tag,st)=>{const k=entryVariant(st,id)+'|'+tag;if(!qualityCache.has(k)){
  const q=capabilityAssessment(catalog[id],tag,st).quality;qualityCache.set(k,(q==null?1:q)*(combatTag(tag)?damageInvestment(catalog[id],tag,st,qualityCache):1));
 }return qualityCache.get(k);};
 const quality=(id,tag)=>qualityWith(id,tag,state),qualityOpponent=(id,tag)=>qualityWith(id,tag,opponentState);
 const profiles=['balanced','stun','poison','sleep'];
 const amount=(tag,reference=.5)=>ids.reduce((n,id)=>n+(get(id).has(tag)?Math.min(1,quality(id,tag)/reference):0),0);
 const usable=(id,tag)=>get(id).has(tag)&&quality(id,tag)>=.12;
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
 const automatic=strategy.archetype==='auto', ready=ids.length>=3;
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
 const frame={get,getOpponent,count,quality,qualityOpponent,ids,catalog,state,qualityCache,archetype,strategy,synergy,coverage,autoContext,axis,scopeWeights,statusPolicy,profileRows,suppressed,poisonPressure,poisonConflict,carryRows};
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
  const scores=ids.filter(id=>has(id,'dream_hunt')).map(id=>investmentFactor(frame.catalog[id],frame.state,frame.qualityCache)*memo(id,'sleep_nuke',()=>Math.max(0,...skillsFor(frame.catalog[id],frame.state).filter(s=>s.tags.includes('dream_hunt')&&s.type==='Active'&&s.damageKind==='damage').map(s=>{const a=assessment(s,p,'dream_hunt');return a.casts>0?impactFor(s,'dream_hunt')*(s.chance??100)/100*(s.qualityPercent??100)/100*exposureFactor(s,p)*Math.min(1,a.casts/2)*Math.pow(Math.max(1,a.targetsResolved||1),.25):0;})))).sort((a,b)=>b-a);
  amount=(scores[0]||0)+(scores[1]||0)*(o.tailPercent??35)/100;
  fraction=amount/target; // preserve the multiplier advantage even beyond target
 }else if(!o.tags.length||o.policy==='sleep_limit'){
  unit='Dream Hunt users';amount=count('dream_hunt');fraction=-Math.max(0,amount-target);
 }else if(o.policy==='poison_targets'){
  unit='expected applications';amount=total('poison')*p.horizon/160;
 }else if(o.policy==='stun_payoff'){
  unit='investment-adjusted Time Strike users';amount=ids.filter(id=>has(id,'time_strike')&&frame.quality(id,'time_strike')>0).reduce((n,id)=>n+investmentFactor(frame.catalog[id],frame.state,frame.qualityCache),0);
  const pressure=total('stun_repeatable'),second=Math.min(1,Math.max(0,pressure-1.2)/.6);
  fraction=Math.min(1,amount/target)+Math.min(1,Math.max(0,amount-target))*second*(o.tailPercent??20)/100;
 }
 if(amount===undefined)return null;
 return {amount,target,unit,fraction:fraction??coverageFraction(amount,target,o.tailPercent||0)};
}
function coverageRows(state,catalog,frame=frameFor(state,catalog,state.squad.filter(Boolean))){
 const rows=(state.objectives||[]).map(o=>{
  const freezeDemand=!!(o.demandTag||o.untilCovered||o.condition?.clauses?.some(c=>c.side!=='opponent'));
  const strength=frame.comparison?.gates?.[o.id]?.strength??(o.enabled?conditionStrength(o.condition,frame):0),active=strength>0,amount=objectiveAmount(o,frame.ids,frame);
  const demand=o.demandTag?frame.ids.reduce((n,id)=>n+(frame.get(id).has(o.demandTag)?((o.demandMetric||'quality')==='count'?1:frame.quality(id,o.demandTag)):0),0):0;
  const target=frame.comparison?.targets[o.id]??Math.max(o.target,demand*(o.demandFactor??1)),special=policyMeasure(o,frame.ids,frame);
  return {id:o.id,name:o.name,active,freezeDemand,amount,target,...special,policy:o.policy||'',demandTag:o.demandTag||'',demand,demandFactor:o.demandFactor??1,demandMetric:o.demandMetric||'quality',tailPercent:o.tailPercent||0,strength,weight:o.weight*(o.id==='cov-opener'?.30:o.id==='role-sustain'?1.20:1),metric:o.metric,untilCovered:o.untilCovered||'',points:0};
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
 const key=entryVariant(state,c.id)+'|investment';
 if(cache.has(key))return cache.get(key);
 let factor=1;
 if(c.rarity==='R')factor=.20;
 else if(c.rarity==='SR')factor=.40;
 else if(c.rarity==='SSR'&&c.skillRecords?.length){
  const tags=tagsFor(c,state);
  const raw=independentCarryQuality(c,state);
  const payoff=tags.has('carry')?(capabilityAssessment(c,'carry',state).quality||0):0;
  const protect=tags.has('protect_carry')?(capabilityAssessment(c,'protect_carry',state).quality||0):0;
  // Conditional specialists also qualify; they need not be solo carries.
  factor=tags.has('investment_carry_high')?1:tags.has('investment_carry_low')?.55:Math.max(raw,payoff,protect)>=.65?1:.55;
 }
 cache.set(key,factor);return factor;
}
function damageInvestment(c,tag,state,cache){
 // The sole exception is the playable Polanche's actual Big Bomb, not a
 // blanket R carry exemption or a boss with a similar localized name.
 if(c?.id==='BearAltR'&&['all_enemy_damage','sacrifice_damage'].includes(tag)&&skillsFor(c,state).some(s=>s.sacrifice&&s.damageMultiplier>=10&&s.targets==='all'))return 1;
 return investmentFactor(c,state,cache);
}
function independentFor(id,frame){
 const k=entryVariant(frame.state,id)+'|independent',cache=frame.independentCache??=new Map();
 if(!cache.has(k))cache.set(k,independentCarryQuality(frame.catalog[id],frame.state)*investmentFactor(frame.catalog[id],frame.state,frame.qualityCache));
 return cache.get(k);
}
function rolePressure(frame,ids=frame.ids){
 const totals=Object.fromEntries(Object.keys(supportFamilies).map(k=>[k,0]));
 let carry=0;
 for(const id of ids){
  const tags=frame.get(id);
  const q=t=>tags.has(t)?frame.quality(id,t):0;
  carry+=Math.min(1,Math.max(q('carry')/.65,q('protect_carry')/.65,independentFor(id,frame)/.65));
  for(const [family,choices] of Object.entries(supportFamilies)){
   // Burst heals do not fill the repeatable healing demand.
   const quality=family==='heal'?Math.max(q('heal_repeatable'),.35*q('external_heal'),.2*q('critical_rescue')):Math.max(...choices.map(q));
   totals[family]+=Math.min(1,quality/.65);
  }
 }
 const support=Object.values(totals).reduce((n,v)=>n+Math.min(2,v),0);
 const carryFactor=.17+1.43/(1+.72*carry**1.65);
 const supportFactor=(1+.85*Math.min(1,carry/2.5))/(1+.075*support);
 return {carry,support,totals,carryFactor,supportFactor};
}
function roleMultiplier(tag,frame,pressure){
 if(!frame.strategy.roleBalance)return 1;
 const role=roleForTag(tag);if(!role)return 1;
 const p=pressure||frame.rolePressure||(frame.rolePressure=rolePressure(frame));
 if(role==='carry')return p.carryFactor;
 // Saturation within a family matters more than unrelated support.
 return Math.max(.4,p.supportFactor/(1+.22*p.totals[role]));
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
function rawHits(id,state,catalog,allies,frame,context=false){
 const c=frame.get(id),hits=[];
 for(const r of state.rules){
  const archetypeFactor=conditionStrength(r.condition,frame);
  if(!r.enabled||r.weight===0||!archetypeFactor)continue;
  if(r.stopWhenCovered){
   const goal=(frame.ruleCoverageRows??=coverageRows(state,catalog,frame)).find(o=>o.id===r.stopWhenCovered);
   if(frame.comparison?.covered?.[r.stopWhenCovered]??(goal?.active&&goal.amount+1e-9>=goal.target))continue;
  }
  const add=(direction,other,reversed=false)=>{
   const mode=r.repeatMode||'off',recipient=direction==='ally_to_candidate'||direction==='individual'?id:other,source=reversed?other:id;
   const group=mode==='recipient'&&direction!=='shared'?JSON.stringify([r.id,recipient]):r.id;
   const qm=r.qualityMode||'off';let factor=1;
   if(qm==='source')factor=frame.quality(source,r.a);
   const recipientQuality=qm==='recipient'||qm==='both'?(r.scope==='enemy'?frame.qualityOpponent(recipient,r.b):frame.quality(recipient,r.b)):1;
   if(qm==='recipient')factor=recipientQuality;
   if(qm==='both')factor=Math.sqrt(frame.quality(source,r.a)*recipientQuality);
   // Same-tag symmetric matches have no source; average directions.
   if(direction==='shared'&&qm!=='off')factor=Math.sqrt(frame.quality(id,r.a)*frame.quality(other,r.a));
   if(r.weight>0&&!isFlatPresenceRule(r)){
    if(combatTag(r.a)&&!['source','both'].includes(qm))factor*=damageInvestment(catalog[source],r.a,state,frame.qualityCache);
    if(r.scope==='ally'&&combatTag(r.b)&&!['recipient','both'].includes(qm))factor*=damageInvestment(catalog[recipient],r.b,state,frame.qualityCache);
   }
   factor=Math.min(2,factor);const stage=r.scope==='ally'&&r.weight>0?frame.synergy:1,roleFactor=ruleRoleFactor(r,frame,direction,context),base=r.weight*factor*stage*archetypeFactor*roleFactor;
   hits.push({ruleId:r.id,label:r.name,scope:r.scope,other,weight:base,baseWeight:base,ruleWeight:r.weight,qualityFactor:factor,stageFactor:stage,roleFactor,archetypeFactor,a:r.a,b:r.b,reversed,direction,
    repeatMode:mode,repeatPercent:((r.a==='tu_increase'&&r.b==='time_strike'&&mode==='payoff')? (r.repeatPercent??50)*Math.min(1,Math.max(0,frame.ids.reduce((n,x)=>n+(frame.get(x).has('stun_repeatable')?frame.quality(x,'stun_repeatable'):0),0)-1.2)/.6):r.repeatPercent??50),repeatKey:group,recipient});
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
  const weight=after[i]-before[i];return weight>1e-9?[{ruleId:i?'carry-color-diversity':'color-diversity',label,direction:'diversity',scope:'diversity',other:id,element:knownColor(catalog[id]),weight,baseWeight:weight,repeatMode:'off'}]:[];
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
 const roleFactor=roleMultiplier('carry',frame),weight=independentFor(id,frame)*frame.strategy.independentCarryWeight*roleFactor;
 return weight>1e-9?[{ruleId:'independent-carry',label:'Independent carry (unconditional or self-enabled)',direction:'individual',scope:'individual',other:id,a:'carry',weight,baseWeight:weight,ruleWeight:weight/roleFactor,qualityFactor:1,stageFactor:1,roleFactor,archetypeFactor:1,repeatMode:'off'}]:[];
}
function scoreCandidateRaw(id,state,catalog,prepared){
 const allies=state.squad.filter(other=>other&&other!==id),frame=prepared?.frame||frameFor(state,catalog,allies);
 const prior=prepared?.prior||contextHits(state,catalog,allies,frame);
 const coverage=prepared?.coverage||coverageRows(state,catalog,frame);
 const incompatible=frame.poisonConflict&&(frame.get(id).has('sleep')||frame.get(id).has('dream_hunt'))||frame.strategy.sleepConflictThresholdPercent>0&&(frame.statusPolicy==='sleep'||(allies.some(x=>frame.get(x).has('sleep'))&&allies.some(x=>frame.get(x).has('dream_hunt'))))&&frame.get(id).has('poison_disruptive')&&frame.poisonPressure+frame.quality(id,'poison_disruptive')>=frame.strategy.sleepConflictThresholdPercent/100;
 const conflict=incompatible?-frame.strategy.sleepConflictPenalty:0;
 const hits=[...applyRepeats(rawHits(id,state,catalog,allies,frame),prior),...objectiveHits(id,state,frame,coverage),...diversityHits(id,catalog,allies,frame),...bombHits(id,frame,allies),...independentHits(id,state,catalog,allies,frame)];
 if(incompatible)hits.push({ruleId:'sleep-poison-pressure',label:'Sleep conflicts with widespread lineup Poison',direction:'conflict',scope:'conflict',other:id,weight:conflict,baseWeight:conflict,repeatMode:'off',pressure:frame.poisonPressure});
 const sum=direction=>hits.filter(h=>h.direction===direction).reduce((s,h)=>s+h.weight,0);
 const toLineup=sum('candidate_to_ally'),toCandidate=sum('ally_to_candidate'),shared=sum('shared'),counter=sum('candidate_to_enemy'),individual=sum('individual'),objective=sum('coverage'),diversity=sum('diversity');
 const ally=toLineup+toCandidate+shared;
 return {id,score:ally+counter+individual+objective+diversity+conflict,ally,counter,toLineup,toCandidate,shared,individual,objective,diversity,conflict,incompatible,hits};
}
function candidateMatches(c,state,filter,get){
 return !c.boss&&c.visible&&!state.squad.includes(c.id)&&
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
 return Object.values(catalog).filter(c=>candidateMatches(c,state,filter,id=>tagsFor(catalog[id],state))).map(c=>scoreCandidate(c.id,state,catalog,prepared))
 .filter(r=>filter.includeConflicts||!r.incompatible)
 .sort((a,b)=>Number(a.incompatible)-Number(b.incompatible)||(Math.abs(b.score-a.score)>1e-9?b.score-a.score:0)||catalog[a.id].name.localeCompare(catalog[b.id].name)||a.id.localeCompare(b.id));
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
 const seen=[];frame.independentCache=cache.independent??new Map();for(const id of frame.ids){hits.push(...diversityHits(id,catalog,seen,frame).map(h=>({...h,candidate:id})),...bombHits(id,frame,seen).map(h=>({...h,candidate:id})),...independentHits(id,state,catalog,seen,frame).map(h=>({...h,candidate:id})));seen.push(id);}
 // The existing recommendation-only widespread Poison guard needs a symmetric
 // whole-lineup equivalent. Each conflicted character is penalized exactly
 // once, even if multiple allies caused the threshold to be crossed.
 const conflictMembers=frame.poisonConflict?frame.ids.filter(id=>frame.get(id).has('sleep')||frame.get(id).has('dream_hunt')):[];
 for(const id of conflictMembers){const weight=-frame.strategy.sleepConflictPenalty;hits.push({ruleId:'sleep-poison-pressure',label:'Sleep conflicts with widespread lineup Poison',direction:'conflict',scope:'conflict',other:id,candidate:id,weight,baseWeight:weight,repeatMode:'off',pressure:frame.poisonPressure});}
 const components={ally:0,counter:0,individual:0,diversity:0,conflict:0,coverage:coverage.reduce((n,o)=>n+o.points,0)};
 for(const h of hits){const k=h.scope==='enemy'?'counter':h.scope;if(Object.hasOwn(components,k))components[k]+=h.weight;}
 return {score:hits.reduce((total,h)=>total+h.weight,0)+components.coverage,components,hits,coverage,archetype:frame.archetype,autoContext:frame.autoContext,profileRows:frame.profileRows,axis:frame.axis,statusPolicy:frame.statusPolicy,suppressed:frame.suppressed,poisonPressure:frame.poisonPressure,poisonConflict:frame.poisonConflict,conflictMembers,carryRows:frame.carryRows,rolePressure:frame.rolePressure||rolePressure(frame),anchored:frame.anchored||false};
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
// A full awakening is a per-character budget. Only actual Unique families
// compete; all active/passive skills remain available. Exact small-subset
// search, jointly with the existing reinforcement allocation.
function allocationPlan(state,catalog,ids,cache=entryCache(),fixed=null,evaluate=null,comparison=null){
 const uniqueIds=ids.filter(id=>catalog[id]?.skillRecords?.some(s=>s.type==='Unique')),free=state.includeUnique===false?[]:uniqueIds.filter(id=>['R','SR'].includes(catalog[id].rarity)),eligible=uniqueIds.filter(id=>!['R','SR'].includes(catalog[id].rarity)),budget=awakeningBudget(state),n=Math.min(budget,eligible.length);
 const scoped={...state,squad:ids};
 // Candidate comparisons share the current strategy. Completed teams use their own fit.
 const reference=fixed||{};
 entryCache(cache);
 let best=null,bestScore=-Infinity;
 function consider(selected){
  const awake=withAwakening(scoped,[...selected,...free],ids);
  const awakeningPlan={budget,selected: [...selected,...free],paid: selected.slice(),free,eligible};
  const scores=new Map();
  function value(entry){
   if(evaluate)return evaluate(awake,entry,awakeningPlan);
   if(!scores.has(entry))scores.set(entry,teamScoreRaw(withEntries(awake,entry,ids),catalog,cache,null,comparison));
   return scores.get(entry).score;
  }
  const entry=entryPlan(awake,catalog,ids,cache,reference,value),score=value(entry);
  if(score>bestScore+1e-8){bestScore=score;best={state:withEntries(awake,entry,ids),entryPlan:entry,awakeningPlan,result:scores.get(entry)};}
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
 return {...result,entryPlan:plan.entryPlan,awakeningPlan:plan.awakeningPlan};
}
// Explanation evidence is deliberately separate from the scored contributions.
 // Preserve even zero-point or already-covered goals so a swap cannot hide losses.
 function explanationCoverage(rows){return rows.map(o=>({id:o.id,name:o.name,active:o.active,amount:o.amount,target:o.target,unit:o.unit||o.metric,policy:o.policy,points:o.points,weight:o.weight,strength:o.strength,roleFactor:o.roleFactor}));}
 function explanationComparison(before,after){return {before:explanationCoverage(before.coverage),after:explanationCoverage(after.coverage),beforeAxis:before.axis,afterAxis:after.axis};}
 function scoreCandidate(id,state,catalog,prepared){
 const allies=state.squad.filter(x=>x&&x!==id),ids=[...allies,id];
 const cache=prepared?.cache||entryCache(),before=prepared?.allocation||allocationPlan(state,catalog,allies,cache);
 const current=before.state,fixed=prepared?.frame||frameFor(current,catalog,allies,cache.tags,cache.quality);
 fixed.independentCache=cache.independent;
 const baseline=prepared?.baseline||teamScoreRaw(current,catalog,cache,fixed);
 const evaluated=new Map();
 function evaluate(awake,plan,awaken){
  const key=JSON.stringify([awaken.selected,plan.uses]);
  if(evaluated.has(key))return evaluated.get(key);
  // Retained context must exclude the candidate, even when its skills are
  // in the allocation map. Scope the state separately for full-team checks.
  const projected={...withEntries(awake,plan,ids),squad:allies};
  const unchanged=allies.every(x=>(before.entryPlan.uses[x]||0)===(plan.uses[x]||0)&&uniqueEnabled(current,x)===uniqueEnabled(projected,x));
  const frame=holdFrame(frameFor(projected,catalog,allies,cache.tags,cache.quality),fixed);
  frame.independentCache=cache.independent;
  frame.comparison=swapReference(baseline);
  frame.rolePressure=fixed.rolePressure||(fixed.rolePressure=rolePressure(fixed));
  const result=scoreCandidateRaw(id,projected,catalog,{frame,prior:contextHits(projected,catalog,allies,frame),coverage:coverageRows(projected,catalog,frame)});
  result.entryPlan=plan;result.entryBefore=before.entryPlan;result.awakeningPlan=awaken;result.awakeningBefore=before.awakeningPlan;
  if(!unchanged){
   const next=teamScoreRaw(projected,catalog,cache,fixed,swapReference(baseline)),adjustment=next.score-baseline.score;
   if(Math.abs(adjustment)>1e-9){
    result.hits.push({ruleId:'allocation-reallocation',label:'Awakening / reinforcement reallocation',direction:'individual',scope:'individual',other:id,a:'',b:'',weight:adjustment,baseWeight:adjustment,ruleWeight:adjustment,qualityFactor:1,stageFactor:1,archetypeFactor:1,repeatMode:'off',entryAdjustment:true});
    result.individual+=adjustment;result.score+=adjustment;
   }
   result.entryAdjustment=adjustment;
  }
  evaluated.set(key,{result,projected,unchanged});return {result,projected,unchanged};
 }
 const after=allocationPlan(state,catalog,ids,cache,fixed,(awake,entry,awaken)=>evaluate(awake,entry,awaken).result.score);
 const {result,projected,unchanged}=evaluate(after.state,after.entryPlan,after.awakeningPlan);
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
 return {components,lost,gained,retained,oldLinks,newLinks,ruleChanges,explanation:explanationComparison(before,after)};
}
function rankSwaps(catalog,state,filter={}){
 const empty={rows:[],baseline:null,evaluated:0,poolSize:0,slots:0,blockedPositive:0,valid:true};
 if(!fullLineup(state,catalog))return {...empty,valid:false};
 const cache={tags:new Map(),quality:new Map(),independent:new Map()},get=id=>{if(!cache.tags.has(id))cache.tags.set(id,tagsFor(catalog[id],state));return cache.tags.get(id);};
 const before=teamScore(state,catalog,cache),comparison=swapReference(before),pool=Object.values(catalog).filter(c=>candidateMatches(c,state,filter,get));
 const core=liveCore(state,catalog),anchor=core.anchor,origin=core.origin,locked=new Set(core.locked||[]);
 const slots=state.squad.map((id,slot)=>({id,slot})).filter(x=>!locked.has(x.id)&&(filter.slot==null||filter.slot===x.slot));
 const rows=[];let evaluated=0,blockedPositive=0,blockedCore=0;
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
   // Enforce the existing strict Sleep policy in both directions: adding
   // Sleep to Poison OR enough Poison to make retained Sleep incompatible.
   // A pre-existing conflict may be reduced, but never introduce a new one
   // unless the researcher explicitly requests conflicting candidates.
   const incompatible=after.conflictMembers.some(id=>!before.conflictMembers.includes(id));
   if(incompatible){blockedPositive++;if(!filter.includeConflicts)continue;}
   rows.push({id:c.id,outgoing,slot,delta,beforeScore:before.score,afterScore:after.score,incompatible,
    beforeAxis:before.axis,afterAxis:after.axis,entryBefore:before.entryPlan,entryPlan:after.entryPlan,awakeningBefore:before.awakeningPlan,awakeningPlan:after.awakeningPlan,conflictMembers:after.conflictMembers,...compareSwap(before,after,outgoing,c.id)});
  }
 }
 rows.sort((a,b)=>Number(a.incompatible)-Number(b.incompatible)||(Math.abs(b.delta-a.delta)>SWAP_EPSILON?b.delta-a.delta:0)||catalog[a.id].name.localeCompare(catalog[b.id].name)||a.id.localeCompare(b.id)||a.slot-b.slot);
 return {rows,baseline:before.score,evaluated,poolSize:pool.length,slots:slots.length,blockedPositive,blockedCore,valid:true};
}

return {buildCatalog,liveCore,entryPlan,allocationPlan,awakeningBudget,rolePressure,roleMultiplier,independentCarryQuality,independentCarryAssessment,exposureFactor,turnCarryFactor,skillMagnitude,impactFor,mainCarrySkill,sustainedProtectQuality,autoTags,tagsFor,scoreCandidate,rank,rankSwaps,teamScore,swapReference,investmentFactor,compareSwap,SWAP_EPSILON,roleMap,investmentGroups,investmentIds,capabilityIds,reservedIds,normalizeRules,isFlatPresenceRule,makeFlatPresenceRule,skillsFor,assessment,capabilityAssessment,strategyOf,frameFor,conditionMatches,conditionStrength,coverageFraction,coverageRows,archetypes,derivedCapabilities,skillCapabilities};
});
