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
   if(selfHeal.test(key))put('self_heal',info);
   if(externalHeal.test(key))put('external_heal',info);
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
   const chance=Number(desc.match(/(\d+(?:\.\d+)?)%\s*(?:success rate|chance)/i)?.[1]??rawTargets.match(/(\d+)PercentEach/)?.[1]??100);
   const proc=type!=='Active'&&(info.tags||[]).some(t=>['sleep','poison','tu_increase','self_turn'].includes(t))&&/When attack(?:ing|ed)/i.test(desc);
   const trigger=type==='Active'?'active':proc?(/When attacking/i.test(desc)?'attack':'attacked'):(actual.triggerTags||info.triggers||[]).includes('entry')?'entry':(actual.triggerTags||info.triggers||[]).includes('death')?'death':'passive';
   skillRecords.push({...info,rawId,description:desc,targets,damageKind,targetMode,rawTargeting:rawTargets,rawDamageType:data.DamageType||'',tu:type==='Active'?(data.TUCost??null):null,spirit:type==='Active'?(data.SpiritCost??0):0,
    useLimit:type==='Active'?(data.UseLimit??(/once per battle/i.test(desc)?1:0)):proc&&!/first time|once per battle/i.test(desc)?0:1,chance,qualityPercent:100,conditional:!!data.UseCondition||type!=='Active',condition:data.UseCondition||'',trigger,...magnitude,tags:info.tags||[]});

  }
  const l=loc.characters?.[id]||{};
  out[id]={id,name:l.displayName||id,rarity:d.Rarity,element:d.Element,boss:Object.prototype.hasOwnProperty.call(sections.bossPortraits||{},id),visible:d.Visible!==false,evidence,skillRecords};
 }
 return out;
}
const capabilityIds=['poison_active','poison_mass','poison_multi','poison_repeatable','poison_entry','poison_revenge','poison_eater_repeatable','poison_eater_limited','sleep_active','sleep_multi','sleep_repeatable','stun_active','stun_multi','tu_exposure_130','tu_exposure_200','poison_burst','sleep_burst','stun_burst','stun_repeatable','dream_hunt_burst','dream_hunt_repeatable','time_strike_burst','time_strike_repeatable','all_enemy_damage','sleep_disruption_mass','sleep_disruption_forced','sleep_disruption_optional_mass','selective_damage','selective_multi_damage','poison_selective_single','poison_disruptive','poison_single_only','endure_counter','endure_counter_sleep','endure_followup','protect_carry','protect_burst','critical_rescue','self_turn'];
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
const defaultsStrategy={selfTurnCarryPercent:15,allyTurnCarryPenaltyPercent:15,archetype:'balanced',blendMode:'auto',blendThreshold:65,blendWeights:{balanced:100,stun:0,poison:0,sleep:0},attackProcPercent:75,colorDiversityWeight:0,sleepConflictThresholdPercent:150,sleepConflictPenalty:30,entryPercent:35,stageScaling:false,synergyStage:[100,100,100,100,100,100,100],coverageStage:[100,100,100,100,100,100,100],horizon:600,spirit:6,activeSlots:4,conditionalPercent:50,triggerPercent:35};
const strategyOf=state=>({...defaultsStrategy,...state.strategy});
function skillsFor(c,state){
 if(!c)return [];
 const overrides=state.skillOverrides?.[c.id]||{};
 const rows=(c.skillRecords||[]).filter(s=>state.includeUnique!==false||s.type!=='Unique').map(s=>({...s,...(overrides[s.id]||{}),original:s,overridden:!!overrides[s.id]}));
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
 const out=new Set(),active=s.type==='Active',multi=s.targets==='all'||s.targets>1,free=s.useLimit===0&&s.spirit===0;
 // Burst here means bounded/paid multi-target application or an event
 // trigger; sustained means free, uncapped active. Conditions are retained
 // in the quality model; a tag is not a guarantee of AI use.
 for(const [tag,prefix] of [['poison','poison'],['sleep','sleep'],['tu_increase','stun']]){
  if(!s.tags.includes(tag))continue;
  if(active){out.add(prefix+'_active');if(multi)out.add(prefix+'_multi');if(free)out.add(prefix+'_repeatable');}
  if((active&&multi&&!free)||s.trigger==='entry'||s.trigger==='death'||s.trigger==='attack'&&s.useLimit>0)out.add(prefix+'_burst');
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
   out.add('all_enemy_damage');if(!dream)out.add(s.optionalMass?'sleep_disruption_optional_mass':'sleep_disruption_mass');
  }else if(s.targetMode==='forced'&&!dream)out.add('sleep_disruption_forced');
  else if(active&&s.targetMode==='selective'&&Number.isInteger(s.targets)){
   out.add('selective_damage');if(s.targets>1)out.add('selective_multi_damage');
   // Follow-up damage can finish an ordinary Endure survivor at 1 HP;
   // it does not ignore Endure. Dream Hunt and poison are handled separately.
   if(!dream&&!s.tags.includes('poison'))out.add('endure_followup');
  }
 }
 if(s.tags.includes('self_turn'))out.add('self_turn');
 if(s.id==='LifeFlipAllAlliesOnce'||s.trigger==='death'&&s.tags.includes('external_heal')&&(s.healPercent??0)>=75)out.add('critical_rescue');
 if(protectDamage(s)&&active)out.add(sustainableProtect(s)?'protect_carry':'protect_burst');
 if(active&&s.tu>=130)out.add('tu_exposure_130');if(active&&s.tu>=200)out.add('tu_exposure_200');
 return out;
}
function derivedCapabilities(c,state){
 const out=new Set();for(const s of skillsFor(c,state))for(const t of skillCapabilities(s))out.add(t);
 return out;
}
function capabilityTargets(s,settings,tag){
 if(['self_heal','endure','guard'].includes(tag))return 1;
 if(tag==='critical_rescue'&&s.id==='LifeFlipAllAlliesOnce')return Math.max(0,settings.activeSlots-1);
 return s.targets==='all'?settings.activeSlots:s.targets;
}
function resourceLimit(s,p){
 if(s.type!=='Active')return s.useLimit||Infinity;
 return Math.min(s.useLimit||Infinity,s.sacrifice?1:Infinity,s.spirit>0?Math.floor(p.spirit/s.spirit):Infinity);
}
function castLimit(s,p){
 if(s.type!=='Active')return 1;
 const wait=s.unlockTU||0,available=Math.max(0,p.horizon-wait);
 if(!available)return 0;
 if(s.tu===0&&s.sacrifice)return 1;
 if(!(s.tu>0))return 0;
 // A gated active can start when its prerequisite time is reached.
 // Other skills retain the established complete-TU-cycle estimate.
 return wait?Math.ceil(available/s.tu):Math.floor(available/s.tu);
}
function impactFor(s,tag){
 const damageTags=[...carryDamageTags,'carry','protect_carry','protect_burst','poison_eater_repeatable','poison_eater_limited','dream_hunt_burst','dream_hunt_repeatable','time_strike_burst','time_strike_repeatable','selective_damage','selective_multi_damage','all_enemy_damage'];
 if(damageTags.includes(tag))return s.damageMultiplier==null?1:s.damageMultiplier/4;
 if(tag==='critical_rescue')return s.id==='LifeFlipAllAlliesOnce'?1.2:(s.healPercent??0)/50;
 if(['external_heal','self_heal'].includes(tag))return s.healPercent==null?1:s.healPercent/50;
 if(tag==='tu_increase'||tag.startsWith('stun_'))return s.stunTU==null?1:s.stunTU/100;
 // Applying poison or sleep does not become stronger merely because the
 // attack that applies it has a higher damage multiplier.
 return 1;
}
function assessment(s,p,tag=s.tags?.[0]||''){
 const targets=capabilityTargets(s,p,tag),magnitude=impactFor(s,tag),manual=(s.qualityPercent??100)/100;
 if(s.trigger==='attack'||s.trigger==='attacked'){
  const reliability=(s.chance??100)/100*(s.trigger==='attack'?p.attackProcPercent:p.triggerPercent)/100;
  let best={opportunities:0,casts:0,targetsResolved:null};
  if(s.trigger==='attack'){
   for(const a of s.procSources||[]){
    const n=s.targets!=null?targets:a.targets==='all'?p.activeSlots:a.targets;
    if(n==null||!(a.tu>0))continue;
    const casts=Math.min(s.useLimit||Infinity,resourceLimit(a,p),castLimit(a,p));
    const ops=casts*n*reliability*(a.conditional?p.conditionalPercent/100:1);
    if(ops>best.opportunities||best.targetsResolved==null)best={opportunities:ops,casts,targetsResolved:n};
   }
  }else if(targets!=null){
   const casts=Math.min(s.useLimit||Infinity,Math.floor(p.horizon/160));
   best={opportunities:casts*targets*reliability,casts,targetsResolved:targets};
  }
  return {...s,...best,resourceCasts:s.useLimit||Infinity,probability:reliability,impactFactor:magnitude,qualityOpportunities:best.opportunities*magnitude*manual,tuRisk:'',procEstimate:true};
 }
 const resourceCasts=s.type==='Active'?resourceLimit(s,p):1,timeCasts=castLimit(s,p);
 const casts=Math.min(resourceCasts,timeCasts);
 const persistent=s.type!=='Active'&&['guard','endure'].includes(tag);
 const probability=(s.chance??100)/100*(persistent?1:s.type==='Active'?(s.conditional?p.conditionalPercent/100:1):s.trigger==='entry'?p.entryPercent/100:p.triggerPercent/100);
 return {...s,targetsResolved:targets,resourceCasts,casts,probability,opportunities:targets==null?null:casts*targets*probability,impactFactor:magnitude,
  qualityOpportunities:targets==null?null:casts*targets*probability*magnitude*manual,persistent,
  tuRisk:s.type==='Active'&&s.tu>=200?'TU exposure ≥200 (research threshold)':s.type==='Active'&&s.tu>=130?'TU exposure ≥130 (research threshold)':''};
}
function sustainedProtectQuality(s,p){
 if(!sustainableProtect(s))return 0;
 const available=Math.max(0,p.horizon-(s.unlockTU||0))/p.horizon;
 const targets=capabilityTargets(s,p,'protect_carry');
 if(targets==null)return 0;
 // Normalized against 0.5 reference damage-opportunities per 160TU.
 // Unlike a bounded nuke, sustainable rate remains available after startup.
 return targets*impactFor(s,'protect_carry')*160/s.tu*available*(s.chance??100)/100*(s.conditional?p.conditionalPercent/100:1)*(s.qualityPercent??100)/100/.5;
}
// Finite planning horizon and common TU/spirit budget per capability. Each
// gated ability also has its own post-unlock cast ceiling. This is a
// conditional opportunity envelope, not a simulated turn sequence.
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
 const active=rows.filter(s=>s.type==='Active'&&(s.tu>0||s.sacrifice&&s.tu===0)&&s.targetsResolved!=null),triggered=rows.filter(s=>s.type!=='Active'&&s.targetsResolved!=null);
 const memo=new Map();
 function best(i,time,spirit,weighted){
  if(i===active.length)return 0;
  const key=i+':'+time+':'+spirit+':'+weighted;if(memo.has(key))return memo.get(key);
  const s=active[i],max=Math.min(resourceLimit(s,p),castLimit(s,p),s.tu>0?Math.floor(time/s.tu):1,s.spirit>0?Math.floor(spirit/s.spirit):Infinity);
  let value=0;for(let n=0;n<=max;n++)value=Math.max(value,n*s.targetsResolved*s.probability*(weighted?s.impactFactor*(s.qualityPercent??100)/100:1)+best(i+1,time-n*s.tu,spirit-n*s.spirit,weighted));
  memo.set(key,value);return value;
 }
 const opportunities=best(0,p.horizon,p.spirit,false)+triggered.reduce((v,s)=>v+(s.opportunities||0),0);
 const weightedOpportunities=best(0,p.horizon,p.spirit,true)+triggered.reduce((v,s)=>v+(s.qualityOpportunities||0),0);
 if(['critical_rescue','give_turn','self_turn'].includes(tag))return {tag,rows,opportunities,weightedOpportunities,quality:rows.some(s=>s.targetsResolved!=null)?Math.min(2,weightedOpportunities):null};
 if(tag==='protect_carry'){
  const strength=Math.max(0,...rows.map(s=>sustainedProtectQuality(s,p)));
  return {tag,rows,opportunities,weightedOpportunities,quality:rows.length?Math.min(4,strength*turnCarryFactor(c,state)):null,sustained:true};
 }
 return {tag,rows,opportunities,weightedOpportunities,quality:rows.some(s=>s.targetsResolved!=null&&(s.type!=='Active'||s.tu>0||s.sacrifice))?Math.min(4,weightedOpportunities/(p.horizon/160)*(tag==='carry'?turnCarryFactor(c,state):1)):null};
}
function autoTags(character,includeUnique=true){
 const raw=Object.entries(character.evidence).filter(([,items])=>items.some(x=>includeUnique||x.type!=='Unique')).map(([tag])=>tag);
 for(const [role,tags] of Object.entries(roleMap))if(tags.some(t=>raw.includes(t))&&(role!=='carry'||!character.skillRecords?.length||character.skillRecords.some(s=>(includeUnique||s.type!=='Unique')&&mainCarrySkill(s,defaultsStrategy))))raw.push(role);
 return raw;
}
function tagsFor(character,state){
 if(!character)return new Set();
 const allowed=new Set(state.tags.map(t=>t.id)),original=autoTags(character,state.includeUnique),o=Object.prototype.hasOwnProperty.call(state.overrides,character.id)?state.overrides[character.id]:{};
 const result=new Set([...original,...derivedCapabilities(character,state)].filter(t=>allowed.has(t)));
 for(const t of o.remove||[])result.delete(t);
 // Suppressing a broad mechanic suppresses its derived sub-capabilities;
 // a researcher can still explicitly add an individual sub-capability.
 for(const [parent,prefix] of [['poison','poison_'],['sleep','sleep_'],['tu_increase','stun_'],['poison_eater','poison_eater_'],['dream_hunt','dream_hunt_'],['time_strike','time_strike_']])if((o.remove||[]).includes(parent))for(const t of capabilityIds)if(t.startsWith(prefix)&&(parent!=='poison'||!t.startsWith('poison_eater_')))result.delete(t);
 if((o.remove||[]).includes('poison'))result.delete('endure_counter');
 const effectiveCarryTags=carryDamageTags.filter(t=>result.has(t)||(o.add||[]).includes(t));
 const skills=skillsFor(character,state),settings=strategyOf(state);
 for(const t of ['protect_carry','protect_burst'])result.delete(t);
 for(const skill of skills)if(skill.tags.some(t=>effectiveCarryTags.includes(t)&&(t==='survivor_fury'||t==='killing_spree'))&&protectDamage(skill)&&skill.type==='Active'){
  const t=sustainableProtect(skill)?'protect_carry':'protect_burst';
  if(allowed.has(t)&&!(o.remove||[]).includes(t))result.add(t);
 }
 // Explicit mechanical tags on research-only fixtures without skill data
 // retain legacy semantic meaning; real characters use actual skills.
 if(!skills.length&&effectiveCarryTags.some(t=>t==='survivor_fury'||t==='killing_spree')&&allowed.has('protect_carry')&&!(o.remove||[]).includes('protect_carry'))result.add('protect_carry');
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
  if(allowed.has(role)&&!(o.remove||[]).includes(role)&&(role==='carry'?(skills.length?skills.some(s=>mainCarrySkill(s,settings)&&s.tags.some(t=>effectiveCarryTags.includes(t))):effectiveCarryTags.length>0):tags.some(t=>result.has(t)||(o.add||[]).includes(t))))result.add(role);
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
function frameFor(state,catalog,ids,cache=new Map(),qualityCache=new Map()){
 const get=id=>{if(!cache.has(id))cache.set(id,tagsFor(catalog[id],state));return cache.get(id);};
 const count=(tag,side='lineup')=>(side==='opponent'?state.opponents.filter(Boolean):ids).filter(id=>get(id).has(tag)).length;
 const strategy=strategyOf(state);
 const quality=(id,tag)=>{const k=id+'|'+tag;if(!qualityCache.has(k)){
  const q=capabilityAssessment(catalog[id],tag,state).quality;qualityCache.set(k,q==null?1:q);
 }return qualityCache.get(k);};
 const profiles=['balanced','stun','poison','sleep'];
 const amount=(tag,reference=.5)=>ids.reduce((n,id)=>n+(get(id).has(tag)?Math.min(1,quality(id,tag)/reference):0),0);
 const usable=(id,tag)=>get(id).has(tag)&&quality(id,tag)>=.12;
 const link=(a,b)=>ids.some(x=>usable(x,a)&&ids.some(y=>y!==x&&usable(y,b)));
 const status=(application,payoff,broad)=>{
  const a=count(application),p=count(payoff),providers=ids.filter(id=>usable(id,broad)||usable(id,payoff)).length;
  const supply=amount(application),pay=amount(payoff);
  const dedicated=ids.filter(id=>usable(id,application)).length>=2||link(application,payoff)||link(broad,payoff)&&providers>=2&&pay>0;
  const seed=ids.some(id=>usable(id,application)&&usable(id,payoff));
  return {dedicated,seed,providers,a,p,supply,pay,fit:Math.min(100,25*Math.min(2,supply)+20*Math.min(2,pay)+15*(dedicated?1:0)+5*Math.min(2,Math.max(0,providers-2)))};
 };
 const poison=status('poison_active','poison_eater','poison'),sleep=status('sleep_active','dream_hunt','sleep');
 const poisonPressure=ids.reduce((n,id)=>n+(get(id).has('poison_disruptive')?quality(id,'poison_disruptive'):0),0);
 const poisonConflict=strategy.sleepConflictThresholdPercent>0&&poisonPressure+1e-9>=strategy.sleepConflictThresholdPercent/100;
 const stunProviders=count('tu_increase'),timePayoff=count('time_strike');
 const stunStrength=amount('tu_increase',.45),timeStrength=amount('time_strike',.75);
 const stun=ids.filter(id=>usable(id,'tu_increase')).length>=2||link('tu_increase','time_strike');
 const carryRows=ids.filter(id=>get(id).has('protect_carry')).map(id=>({id,quality:quality(id,'protect_carry')})).filter(x=>x.quality>0).sort((a,b)=>b.quality-a.quality);
 const survivors=carryRows.length,burst=count('protect_burst'),strongest=Math.min(1,carryRows[0]?.quality||0),second=Math.min(1,carryRows[1]?.quality||0);
 const endure=count('endure'),guard=count('guard'),heal=count('external_heal'),cleanse=count('purify');
 const survivorCore=survivors>=2||link('guard','protect_carry');
 const protect=survivors>=1&&(endure>=2||guard>=1||heal>=1||cleanse>=1);
 // Support is evidence, not a substitute for the actual president.
 const support=Math.min(1,(Math.min(3,endure)/3+Math.min(1,amount('guard',1))+Math.min(1,amount('external_heal',.4))+Math.min(1,amount('purify',.4)))/4);
 const fit={
  balanced:Math.min(100,45*strongest+30*second+20*support*strongest+5*Math.min(1,Math.max(0,survivors-2))),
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
 return {get,count,quality,ids,archetype,strategy,synergy,coverage,autoContext,axis,scopeWeights,statusPolicy,profileRows,suppressed,poisonPressure,poisonConflict,carryRows};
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
function coverageRows(state,catalog,frame=frameFor(state,catalog,state.squad.filter(Boolean))){
 const rows=(state.objectives||[]).map(o=>{
  const strength=o.enabled?conditionStrength(o.condition,frame):0,active=strength>0,amount=objectiveAmount(o,frame.ids,frame);
  const demand=o.demandTag?frame.ids.reduce((n,id)=>n+(frame.get(id).has(o.demandTag)?((o.demandMetric||'quality')==='count'?1:frame.quality(id,o.demandTag)):0),0):0;
  const target=Math.max(o.target,demand*(o.demandFactor??1));
  return {id:o.id,name:o.name,active,amount,target,demandTag:o.demandTag||'',demand,demandFactor:o.demandFactor??1,demandMetric:o.demandMetric||'quality',tailPercent:o.tailPercent||0,strength,weight:o.weight,metric:o.metric,untilCovered:o.untilCovered||'',points:0};
 });
 // One-level dependency: a helper objective only operates while its linked
 // primary goal is active and below the effective quality/count target.
 // Candidate evaluation uses this same snapshot, not a different strategy
 // for each candidate.
 const byId=new Map(rows.map(r=>[r.id,r]));
 for(const row of rows){
  if(row.active&&row.untilCovered){
   const goal=byId.get(row.untilCovered);
   if(!goal?.active||goal.untilCovered||goal.amount+1e-9>=goal.target){
    row.active=false;row.inactiveReason=goal?.active&&!goal.untilCovered?'Linked goal already covered':'Linked goal inactive';
   }
  }
  row.points=row.active?coverageFraction(row.amount,row.target,row.tailPercent)*row.weight*frame.coverage*row.strength:0;
 }
 return rows;
}
function objectiveHits(id,state,frame,rows){
 return (state.objectives||[]).flatMap((o,i)=>{
  const row=rows[i];if(!row.active)return [];
  const added=objectiveAmount(o,[id],frame),after=coverageFraction(row.amount+added,row.target,row.tailPercent)*o.weight*frame.coverage*row.strength,weight=after-row.points;
  return Math.abs(weight)>1e-9?[{ruleId:o.id,label:o.name,direction:'coverage',scope:'coverage',other:id,a:o.tags.join(' / '),b:'',weight,baseWeight:o.weight,repeatMode:'off',before:row.amount,after:row.amount+added,target:row.target,metric:o.metric,archetypeFactor:row.strength,tailPercent:row.tailPercent}]:[];
 });
}
function rawHits(id,state,catalog,allies,frame,context=false){
 const c=frame.get(id),hits=[];
 for(const r of state.rules){
  const archetypeFactor=conditionStrength(r.condition,frame);
  if(!r.enabled||r.weight===0||!archetypeFactor)continue;
  if(r.stopWhenCovered){
   const goal=(frame.ruleCoverageRows??=coverageRows(state,catalog,frame)).find(o=>o.id===r.stopWhenCovered);
   if(goal?.active&&goal.amount+1e-9>=goal.target)continue;
  }
  const add=(direction,other,reversed=false)=>{
   const mode=r.repeatMode||'off',recipient=direction==='ally_to_candidate'||direction==='individual'?id:other,source=reversed?other:id;
   const group=mode==='recipient'&&direction!=='shared'?JSON.stringify([r.id,recipient]):r.id;
   const qm=r.qualityMode||'off';let factor=1;
   if(qm==='source')factor=frame.quality(source,r.a);
   if(qm==='recipient')factor=frame.quality(recipient,r.b);
   if(qm==='both')factor=Math.sqrt(frame.quality(source,r.a)*frame.quality(recipient,r.b));
   // Same-tag symmetric matches have no source; average directions.
   if(direction==='shared'&&qm!=='off')factor=Math.sqrt(frame.quality(id,r.a)*frame.quality(other,r.a));
   factor=Math.min(2,factor);const stage=r.scope==='ally'&&r.weight>0?frame.synergy:1,base=r.weight*factor*stage*archetypeFactor;
   hits.push({ruleId:r.id,label:r.name,scope:r.scope,other,weight:base,baseWeight:base,ruleWeight:r.weight,qualityFactor:factor,stageFactor:stage,archetypeFactor,a:r.a,b:r.b,reversed,direction,
    repeatMode:mode,repeatPercent:r.repeatPercent??50,repeatKey:group,recipient});
  };
  if(r.scope==='individual'){if(c.has(r.a))add('individual',id);continue;}
  for(const other of (r.scope==='ally'?allies:state.opponents.filter(Boolean))){
   const o=frame.get(other),forward=c.has(r.a)&&o.has(r.b);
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
function diversityHits(id,catalog,allies,frame){
 const element=knownColor(catalog[id]),known=allies.map(x=>knownColor(catalog[x])).filter(Boolean),weight=frame.strategy.colorDiversityWeight||0;
 return weight&&element&&known.length&&!known.includes(element)?[{ruleId:'color-diversity',label:'New lineup color',direction:'diversity',scope:'diversity',other:id,element,weight,baseWeight:weight,repeatMode:'off'}]:[];
}
function scoreCandidate(id,state,catalog,prepared){
 const allies=state.squad.filter(other=>other&&other!==id),frame=prepared?.frame||frameFor(state,catalog,allies);
 const prior=prepared?.prior||contextHits(state,catalog,allies,frame);
 const coverage=prepared?.coverage||coverageRows(state,catalog,frame);
 const incompatible=frame.poisonConflict&&(frame.get(id).has('sleep')||frame.get(id).has('dream_hunt'));
 const conflict=incompatible?-frame.strategy.sleepConflictPenalty:0;
 const hits=[...applyRepeats(rawHits(id,state,catalog,allies,frame),prior),...objectiveHits(id,state,frame,coverage),...diversityHits(id,catalog,allies,frame)];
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
 const frame=frameFor(state,catalog,state.squad.filter(Boolean)),prior=contextHits(state,catalog,frame.ids,frame),coverage=coverageRows(state,catalog,frame);
 return Object.values(catalog).filter(c=>candidateMatches(c,state,filter,frame.get)).map(c=>scoreCandidate(c.id,state,catalog,{frame,prior,coverage}))
 .filter(r=>filter.includeConflicts||!r.incompatible)
 .sort((a,b)=>Number(a.incompatible)-Number(b.incompatible)||(Math.abs(b.score-a.score)>1e-9?b.score-a.score:0)||catalog[a.id].name.localeCompare(catalog[b.id].name)||a.id.localeCompare(b.id));
}
function teamScore(state,catalog,cache={}){
 const frame=frameFor(state,catalog,state.squad.filter(Boolean),cache.tags,cache.quality),hits=applyRepeats(contextHits(state,catalog,frame.ids,frame)),coverage=frame.ruleCoverageRows??coverageRows(state,catalog,frame);
 const seen=[];for(const id of frame.ids){hits.push(...diversityHits(id,catalog,seen,frame).map(h=>({...h,candidate:id})));seen.push(id);}
 // The existing recommendation-only widespread Poison guard needs a symmetric
 // whole-lineup equivalent. Each conflicted character is penalized exactly
 // once, even if multiple allies caused the threshold to be crossed.
 const conflictMembers=frame.poisonConflict?frame.ids.filter(id=>frame.get(id).has('sleep')||frame.get(id).has('dream_hunt')):[];
 for(const id of conflictMembers){const weight=-frame.strategy.sleepConflictPenalty;hits.push({ruleId:'sleep-poison-pressure',label:'Sleep conflicts with widespread lineup Poison',direction:'conflict',scope:'conflict',other:id,candidate:id,weight,baseWeight:weight,repeatMode:'off',pressure:frame.poisonPressure});}
 const components={ally:0,counter:0,individual:0,diversity:0,conflict:0,coverage:coverage.reduce((n,o)=>n+o.points,0)};
 for(const h of hits){const k=h.scope==='enemy'?'counter':h.scope;if(Object.hasOwn(components,k))components[k]+=h.weight;}
 return {score:hits.reduce((total,h)=>total+h.weight,0)+components.coverage,components,hits,coverage,archetype:frame.archetype,autoContext:frame.autoContext,profileRows:frame.profileRows,axis:frame.axis,statusPolicy:frame.statusPolicy,suppressed:frame.suppressed,poisonPressure:frame.poisonPressure,poisonConflict:frame.poisonConflict,conflictMembers,carryRows:frame.carryRows};
}
// A swap uses the same full-team objective as the displayed context score.
// Re-evaluate conditions, fit, coverage, repeat groups and opponent rules for
// all six resulting cards; the outgoing card is never an ally in that score.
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
 return {components,lost,gained,retained,oldLinks,newLinks,ruleChanges};
}
function rankSwaps(catalog,state,filter={}){
 const empty={rows:[],baseline:null,evaluated:0,poolSize:0,slots:0,blockedPositive:0,valid:true};
 if(!fullLineup(state,catalog))return {...empty,valid:false};
 const cache={tags:new Map(),quality:new Map()},get=id=>{if(!cache.tags.has(id))cache.tags.set(id,tagsFor(catalog[id],state));return cache.tags.get(id);};
 const before=teamScore(state,catalog,cache),pool=Object.values(catalog).filter(c=>candidateMatches(c,state,filter,get));
 const slots=state.squad.map((id,slot)=>({id,slot})).filter(x=>filter.slot==null||filter.slot===x.slot);
 const rows=[];let evaluated=0,blockedPositive=0;
 for(const {id:outgoing,slot} of slots){
  for(const c of pool){
   const squad=state.squad.slice();squad[slot]=c.id;
   const after=teamScore({...state,squad},catalog,cache);evaluated++;
   const delta=after.score-before.score;
   if(!(delta>SWAP_EPSILON))continue;
   // Enforce the existing strict Sleep policy in both directions: adding
   // Sleep to Poison OR enough Poison to make retained Sleep incompatible.
   // A pre-existing conflict may be reduced, but never introduce a new one
   // unless the researcher explicitly requests conflicting candidates.
   const incompatible=after.conflictMembers.some(id=>!before.conflictMembers.includes(id));
   if(incompatible){blockedPositive++;if(!filter.includeConflicts)continue;}
   rows.push({id:c.id,outgoing,slot,delta,beforeScore:before.score,afterScore:after.score,incompatible,
    beforeAxis:before.axis,afterAxis:after.axis,conflictMembers:after.conflictMembers,...compareSwap(before,after,outgoing,c.id)});
  }
 }
 rows.sort((a,b)=>Number(a.incompatible)-Number(b.incompatible)||(Math.abs(b.delta-a.delta)>SWAP_EPSILON?b.delta-a.delta:0)||catalog[a.id].name.localeCompare(catalog[b.id].name)||a.id.localeCompare(b.id)||a.slot-b.slot);
 return {rows,baseline:before.score,evaluated,poolSize:pool.length,slots:slots.length,blockedPositive,valid:true};
}

return {buildCatalog,turnCarryFactor,skillMagnitude,impactFor,mainCarrySkill,sustainedProtectQuality,autoTags,tagsFor,scoreCandidate,rank,rankSwaps,teamScore,compareSwap,SWAP_EPSILON,roleMap,investmentGroups,investmentIds,capabilityIds,reservedIds,normalizeRules,isFlatPresenceRule,makeFlatPresenceRule,skillsFor,assessment,capabilityAssessment,strategyOf,frameFor,conditionMatches,conditionStrength,coverageFraction,coverageRows,archetypes,derivedCapabilities,skillCapabilities};
});
