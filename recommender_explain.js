/* Read-only explanation of the existing heuristic. Never ranks or modifies state. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.ParanoizeRecommenderExplain=api;})(typeof window!=='undefined'?window:globalThis,()=>{
'use strict';
const EPS=1e-8;
const goals={
 endure_counter:['Endure response','Finish enemies that survive at low HP through Endure.'],
 endure_counter_sleep:['Sleep-compatible Endure response','Finish vulnerable enemies without relying on widespread Poison.'],
 endure_followup:['Follow-up damage','Target enemies left at low HP after Endure.'],
 guard:['Guard protection','Protect teammates, especially the characters doing most of the damage.'],
 purify:['Status removal','Remove harmful status effects from teammates.'],
 antidote:['Poison removal','Remove Poison from teammates; this is not a general cleanse.'],
 external_heal:['Ally healing (including limited heals)','Restore teammates’ HP, including after Endure; may be limited-use.'],
 heal_repeatable:['Repeatable ally healing','Keep teammates alive across multiple turns rather than relying on one emergency heal.'],
 critical_rescue:['Emergency recovery','Rescue a teammate in a critical situation; not necessarily repeatable.'],
 tu_increase:['TU control','Delay enemy turns so your team has more opportunities to act.'],
 stun_burst:['Opening / limited TU control','Delay enemies in a burst; not necessarily sustainable.'],
 stun_repeatable:['Sustained TU control','Keep delaying enemies through repeatable, Spirit-free skills.'],
 mass_attack_opener:['Opening broad damage','Force Endure across multiple enemies before conditional attacks become available.'],
 assassin:['Limited offensive burst','Remove targets with powerful but finite attacks; another character may be needed for sustained damage.'],
 carry:['Carry damage','Provide offensive damage potential under the selected investment assumptions.'],
 sleep:['Sleep application','Put enemies to Sleep so they can be controlled or targeted by Dream Hunt.'],
 sleep_burst:['Burst Sleep application','Put enemies to Sleep in an opening or limited-use action.'],
 sleep_repeatable:['Repeatable Sleep application','Reapply Sleep after damage wakes enemies.'],
 dream_hunt:['Dream Hunt payoff','Capitalise on sleeping enemies with high damage; avoid wasting Sleep on weaker attacks.'],
 dream_hunt_burst:['Limited Dream Hunt damage','Use limited high-damage attacks on sleeping enemies.'],
 dream_hunt_repeatable:['Repeatable Dream Hunt damage','Provide repeatable damage against sleeping enemies.'],
 poison:['Poison application','Keep opponents poisoned to enable Poison Eater and threaten Endure.'],
 poison_burst:['Burst Poison application','Poison enemies through limited or triggered effects.'],
 poison_repeatable:['Repeatable Poison application','Reapply Poison when targets die or are cleansed.'],
 poison_eater_limited:['Limited Poison Eater damage','Provide limited-use damage against poisoned targets.'],
 poison_eater_repeatable:['Repeatable Poison Eater damage','Maintain damage against poisoned targets over longer battles.'],
 time_strike:['Time Strike payoff','Turn enemy TU delays into damage; a second user needs enough ongoing TU control.'],
 time_strike_burst:['Limited Time Strike damage','Exploit delayed targets with limited-use attacks.'],
 time_strike_repeatable:['Repeatable Time Strike damage','Exploit enemy TU delays with repeatable attacks.'],
 give_turn:['Give Turn','Give your damage dealers extra opportunities to act.'],
 low_investment_utility:['Low-investment utility','Contribute useful effects without depending heavily on gear or combat stats.'],
 sacrifice_damage:['Sacrificial opener','Trade a character for opening damage and earlier access to a reinforcement.'],
 sacrifice_status:['Sacrificial status utility','Trade a character for an opening status effect.'],
 reserve_move:['Reserve movement','Bring a reserve character into the fight.']
};
const specialGoals={
 sleep_limit:['Dream Hunt competition','Avoid too many characters competing for Sleep targets; each attack wakes the target.'],
 sleep_opener:['Reliable Sleep opener','Apply Sleep without damage using an available opening action (estimated expected targets).'],
 sleep_nuke:['Concentrated Dream Hunt damage','Concentrate high-multiplier Sleep damage in one or two carries.'],
 poison_targets:['Poison spread across the enemy team','Keep multiple opponents poisoned; application count is an estimate, not guaranteed targets.'],
 stun_payoff:['Time Strike payoff','Prioritize the first Time Strike user; a second is valuable with sustained TU control.']
};
const signatures={
 // Keys describe actual tag pairs, so edited or custom rules are not inferred from names.
 'tu_increase|time_strike|ally':['Time Strike synergy','Enemy TU delays make Time Strike attacks more useful.'],
 'tu_increase|protect_carry|ally':['TU protection for carries','Delaying enemy turns buys time for sustained carries.'],
 'sleep|dream_hunt|ally':['Sleep / Dream Hunt synergy','Sleep application creates opportunities for Dream Hunt damage.'],
 'sleep|protect_carry|ally':['Sleep protection for carries','Sleeping enemies provide time for sustained carries.'],
 'sleep|poison|ally':['Sleep / Poison conflict','Poison and Sleep can interfere with each other.'],
 'poison|poison_eater|ally':['Poison / Poison Eater synergy','Poison application enables Poison Eater damage.'],
 'endure_counter|endure|enemy':['Counter enemy Endure','The configured opponent has Endure; a reliable finish is valuable.'],
 'poison|killing_spree|ally':['Killing Spree competition','Poison damage can take kills that a Killing Spree character needs.'],
 'purify|endure|ally':['Cleanse for Endure','Removing harmful statuses helps Endure teammates survive.'],
 'purify|poison_eater|enemy':['Counter enemy Poison Eater','Cleanse can remove the Poison needed by an enemy Poison Eater.'],
 'purify|dream_hunt|enemy':['Counter enemy Dream Hunt','Cleanse can remove Sleep needed by an enemy Dream Hunt user.'],
 'external_heal|endure|ally':['Healing for Endure','Healing teammates after Endure can keep them in battle.'],
 'guard|protect_carry|ally':['Guard for carries','Guard helps protect sustained damage dealers.'],
 'tu_exposure_200|time_strike|enemy':['Time Strike vulnerability','Long-TU actions risk exposing this character to enemy Time Strike.'],
 'critical_rescue|endure|ally':['Emergency recovery for Endure','Emergency recovery helps teammates who have triggered Endure.'],
 'antidote|endure|ally':['Poison removal for Endure','Removing Poison can keep Endure teammates from dying to it.'],
 'poison_eater_limited|poison_eater_repeatable|ally':['Complementary Poison damage','Limited and repeatable Poison Eater attacks complement one another.'],
 'give_turn|carry|ally':['Give Turn for carries','Giving another turn lets your existing damage dealers act again.']
};
const generated={
 'first-carry-endure':['Endure on first carry','The first carry needs to survive on its own before dedicated supports are added. Endure is especially valuable.'],
 'enable-sleep':['Enable existing Dream Hunt','Reliable, early Sleep gives the existing Dream Hunt user legal targets; Guard also helps keep a fragile carry alive.'],
 'enable-poison':['Enable existing Poison Eater','Poison application gives existing Poison Eaters usable targets.'],
 'poison-carry-readiness':['Supported Poison Eater damage','Reliable allied Poison lets existing carries attack instead of setting up their own status, or lets the incoming specialist use the squad’s established Poison. Credit is based on incremental readiness and invested damage.'],
 'stun-plan-tempo':['Time Strike tempo','Repeatable TU pressure and extra turns keep an established Time Strike strategy moving; additional sources have diminishing marginal value.'],
 'enable-tu_increase':['Enable existing Time Strike','TU delays create opportunities for existing Time Strike users.'],
 'guard-durability':['Invested Guard durability','More HP and defense on a Guard can let it absorb additional hits and protect carries longer.'],
 'poison-tempo':['Poison tempo','Fast, reliable status and payoff actions or extra turns help Poison compositions act sooner. Slow attacks and limited MP lower the bonus.'],
 'assassin-burst':['Limited assassin damage','A powerful finite damage kit can remove targets, but does not replace a sustained carry.'],
 'independent-carry':['Independent damage','The model rewards reliable damage that does not require teammates to set it up; this can include a self-enabling status kit.'],
 'color-diversity':['Squad color diversity','A second color broadens matchup options; the third is a small bonus.'],
 'carry-color-diversity':['Carry color diversity','Different carry colors give the squad more matchup options.'],
 'bomb-entry':['Earlier reinforcement','A sacrifice can bring an already-credited reinforcement into battle earlier; it does not create an extra entry slot.'],
 'polanche-sweep':['Opening area damage','Polanche’s broad opening damage can remove fragile targets or force Endure; it is not an Endure bypass or sustained carry.'],
 'bomb-overlap':['Sacrifice overlap','Multiple sacrifices compete for opening opportunities.'],
 'allocation-reallocation':['Awakening / reinforcement / investment allocation','Changing which characters receive high investment, full awakening or credited entry effects changes the value of retained teammates.'],
 'sleep-poison-pressure':['Sleep / Poison conflict','Widespread Poison conflicts with the current Sleep plan.']
};
const individual={
 endure:['Endure','Survive an otherwise fatal hit when Endure is available.'],
 give_turn:goals.give_turn,
 poison_disruptive:['Sleep / Poison conflict','Widespread or forced Poison interferes with a Sleep plan.'],
 poison_single_only:['Sleep / Poison conflict','Even selectable Poison is less desirable in a Sleep plan under these rules.'],
 sleep_disruption_mass:['Sleep disruption','All-enemy damage can wake sleeping targets.'],
 sleep_disruption_forced:['Sleep disruption','Forced-target damage can wake sleeping targets.'],
 sleep_disruption_optional_mass:['Sleep disruption','Optional all-enemy damage may wake sleeping targets.']
};
const sentenceLabel=s=>/^(?:Time Strike|Dream Hunt|Sleep|Poison|Endure|Give Turn|Killing Spree|Polanche)/.test(s)?s:s.replace(/^[A-Z](?=[a-z])/,m=>m.toLowerCase());
const profiles={sleep:'Sleep',poison:'Poison',stun:'Stun / TU control',balanced:'Carry protection / balance'};
function profile(axis){return Object.entries(axis||{}).filter(([k,v])=>profiles[k]&&v>0).sort((a,b)=>b[1]-a[1]).map(([k])=>profiles[k]);}
function goalMeta(o,state){
 const def=(state.objectives||[]).find(x=>x.id===o.id);
 if(!def)return [o.name,'Configured squad objective.'];
 if(specialGoals[def.policy]&&o.policy===def.policy){
  const expected={sleep_limit:'dream_hunt',sleep_opener:'sleep',sleep_nuke:'dream_hunt',poison_targets:'poison',stun_payoff:'time_strike'}[def.policy];
  if(def.tags?.includes(expected)||def.policy==='sleep_limit'&&!def.tags?.length)return specialGoals[def.policy];
 }
 const tags=def.tags||[];
 if(tags.length===1&&goals[tags[0]])return goals[tags[0]];
 if(tags.length===2&&tags.includes('purify')&&tags.includes('antidote'))return ['Status removal','Cleanse harmful statuses or remove Poison; individual skills may not cover every status.'];
 if(tags.length===2&&tags.includes('endure_counter_sleep')&&tags.includes('endure_followup'))return goals.endure_counter_sleep;
 if(tags.length===4&&['sacrifice_damage','sacrifice_status','reserve_move','opener_utility'].every(t=>tags.includes(t)))return ['Opening / reserve utility','Use sacrificial actions, reserve movement or other opening turn utility.'];
 return [o.name,'Configured squad objective.'];
}
function status(o){if(!o||!o.active)return 'Not prioritized';if(o.policy==='sleep_limit')return o.amount>o.target+EPS?'Too many users':'Within limit';return o.amount+EPS>=o.target?'Covered':o.amount>EPS?'Partial':'Missing';}
function coverageDiff(evidence,state){
 const before=new Map((evidence?.before||[]).map(o=>[o.id,o])),after=new Map((evidence?.after||[]).map(o=>[o.id,o])),dedup=new Map();
 for(const [id,b] of before){
  const a=after.get(id);if(!a)continue;
  const [label,description]=goalMeta(a,state),raw=a.amount-b.amount,limit=a.policy==='sleep_limit',delta=limit?Math.max(0,b.amount-b.target)-Math.max(0,a.amount-a.target):raw;
  if(Math.abs(delta)<.025&&status(b)===status(a))continue;
  const priority=b.active||a.active;
  // Identical semantic goals may be enabled by different archetypes. Retain the most useful evidence once.
  const row={id,label,description,before:b.amount,after:a.amount,targetBefore:b.target,targetAfter:a.target,unit:a.unit,beforeStatus:status(b),afterStatus:status(a),active:priority,delta,rawDelta:raw,scoreDelta:a.points-b.points,
   contributorsBefore:b.contributors,contributorsAfter:a.contributors,kind:Math.abs(delta)>=.025?(delta>0?'gain':'loss'):'context'};
  if(!priority)continue;
  const impact=(priority?100:0)+Math.abs(row.scoreDelta)*10+Math.min(10,Math.abs(delta));
  if(!dedup.has(label)||dedup.get(label).impact<impact)dedup.set(label,{...row,impact});
 }
 return [...dedup.values()].sort((a,b)=>b.impact-a.impact||a.label.localeCompare(b.label));
}
function ruleMeta(row,state){
 const id=row.ruleId||row.id?.slice(row.id.indexOf(':')+1),scope=row.scope;
 if(scope==='coverage')return goalMeta({id,name:row.label,policy:(state.objectives||[]).find(x=>x.id===id)?.policy},state);
 const def=(state.rules||[]).find(x=>x.id===id);
 if(def){
  const meta=signatures[[def.a,def.b,def.scope].join('|')];
  if(meta)return meta;
  if(def.scope==='individual'&&def.a===def.b&&individual[def.a])return individual[def.a];
  return [row.label||def.name,'Configured preference; inspect its exact rule conditions in Debug.'];
 }
 if(generated[id])return generated[id];
 return [row.label||id||'Other preference','Configured score contribution; inspect Debug for its conditions.'];
}
function scoreDrivers(r,state){
 const swap=!!r.outgoing,rows=swap?r.ruleChanges||[]:r.hits||[],groups=new Map();
 for(const hit of rows){
  const score=swap?hit.delta:hit.weight;if(!Number.isFinite(score)||Math.abs(score)<EPS)continue;
  const [label,description]=ruleMeta(hit,state),key=label;
  const id=hit.ruleId||hit.id?.slice(hit.id.indexOf(':')+1);
  const risk=(state.rules||[]).find(q=>q.id===id)?.weight<0||['bomb-overlap','sleep-poison-pressure'].includes(id)||hit.scope==='coverage'&&(state.objectives||[]).find(q=>q.id===id)?.policy==='sleep_limit';
  if(!groups.has(key))groups.set(key,{label,description,score:0,positive:0,negative:0,links:new Set(),rules:new Set(),risk:false,removedLinks:new Set()});
  const g=groups.get(key);g.risk||=risk;g.score+=score;g[score>0?'positive':'negative']+=score;g.rules.add(hit.label);
  if(!swap&&(hit.scope==='ally'||id==='poison-carry-readiness')&&hit.other&&hit.other!==r.id)g.links.add(hit.other);
 }
 if(swap)for(const [rows,side,excluded] of [[r.newLinks||[],'links',r.id],[r.oldLinks||[],'removedLinks',r.outgoing]])for(const h of rows){
  const g=groups.get(ruleMeta(h,state)[0]);if(!g||Math.abs(h.weight)<EPS)continue;
  const teammate=h.candidate===excluded?h.other:h.candidate;if(teammate&&teammate!==excluded)g[side].add(teammate);
 }
 return [...groups.values()].map(g=>({...g,label:g.risk?(g.score>EPS?'Reduced risk: ':'Risk: ')+g.label:g.label,links:[...g.links],removedLinks:[...g.removedLinks],rules:[...g.rules]})).sort((a,b)=>Math.abs(b.score)-Math.abs(a.score)||a.label.localeCompare(b.label));
}
function allocationNotes(r,catalog){
 const name=id=>catalog[id]?.name||id,notes=[],after=r.awakeningPlan,before=r.awakeningBefore,entry=r.entryPlan,oldEntry=r.entryBefore;
 if(after){
  if(after.eligible?.includes(r.id))notes.push(after.selected.includes(r.id)?'This recommendation credits full awakening for '+name(r.id)+'.':'This recommendation does not credit full awakening for '+name(r.id)+'.');
  else if(after.free?.includes(r.id))notes.push('Full R/SR awakening is credited without spending an SSR awakening slot.');
  if(before){const lost=before.selected.filter(id=>id!==r.outgoing&&!after.selected.includes(id));const added=after.selected.filter(id=>id!==r.id&&!before.selected.includes(id));if(lost.length||added.length)notes.push('Awakening is reassigned: '+[...lost.map(id=>name(id)+' to base'),...added.map(id=>name(id)+' to full')].join('; ')+'.');}
 }
 if(entry){
  const changes=Object.keys({...oldEntry?.uses,...entry.uses}).filter(id=>id!==r.outgoing&&(oldEntry?.uses?.[id]||0)!==(entry.uses[id]||0));
  if(entry.pool?.some(x=>x.id===r.id)&&!(entry.uses[r.id]>0))notes.push('Incoming on-entry effect is not credited under the selected reinforcement plan.');
  if(changes.length)notes.push('Credited reinforcement entries change: '+changes.map(id=>name(id)+' '+(oldEntry?.uses?.[id]||0)+' → '+(entry.uses[id]||0)).join('; ')+'.');
 }
 return notes;
}
function explain(r,state,catalog={},engine=null){
 const swap=!!r.outgoing,drivers=scoreDrivers(r,state),changes=coverageDiff(r.explanation,state),positive=drivers.filter(x=>x.score>EPS),negative=drivers.filter(x=>x.score<-EPS),gains=changes.filter(x=>x.kind==='gain'),losses=changes.filter(x=>x.kind==='loss'),activeGains=gains.filter(x=>x.active),activeLosses=losses.filter(x=>x.active),score=swap?r.delta:r.score;
 const name=id=>catalog[id]?.name||id;
 for(const g of changes){
  if(!g.contributorsBefore||!g.contributorsAfter)continue;
  const b=g.contributorsBefore,a=g.contributorsAfter;
  const direct=(a[r.id]||0)-(b[r.outgoing]||0);
  const retained=Object.keys({...b,...a}).filter(id=>id!==r.id&&id!==r.outgoing&&Math.abs((a[id]||0)-(b[id]||0))>.025);
  const improved=retained.filter(id=>(a[id]||0)>(b[id]||0)),reduced=retained.filter(id=>(a[id]||0)<(b[id]||0));
  g.attribution=[direct>.025?'Incoming character adds direct coverage':direct<-.025?'Outgoing character supplied more direct coverage':'No net direct coverage from the incoming character',improved.length?'More from retained teammates: '+improved.map(name).join(', '):'',reduced.length?'Less from retained teammates: '+reduced.map(name).join(', '):''].filter(Boolean).join('. ')+'.';
 }
 const main=positive[0],cost=negative[0],before=profile(r.explanation?.beforeAxis),after=profile(r.explanation?.afterAxis),newGap=activeGains.find(x=>x.beforeStatus==='Missing'||x.beforeStatus==='Partial'),sameProfile=before.join('|')===after.join('|');
 const classification=r.incompatible?'Strategy conflict':!main||score<=EPS?'No clear scoring advantage':swap&&(losses.length||cost)?(score<1?'Marginal strategic trade-off':'Strategic trade-off'):newGap?'Fills a squad need':main.label==='Independent damage'?'Independent carry value':main.label.includes('reinforcement')||main.label==='Opening area damage'?'Opening utility':main.label.includes('color diversity')?'Matchup diversity':main.label.startsWith('Counter enemy')?'Opponent counter':activeGains.length?'Strengthens coverage':score<1?'Marginal score improvement':'Preference / synergy value';
 const leadingGain=activeGains.find(g=>positive.some(d=>d.label===g.label))||newGap||activeGains[0],leadingLoss=activeLosses.find(g=>negative.some(d=>d.label===g.label))||activeLosses[0];
 let summary=main?(swap?'The model favors this swap mainly for ':'The model values this pick mainly for ')+sentenceLabel(main.label)+(positive[1]?' and '+sentenceLabel(positive[1].label):'')+'. '+main.description:'The enabled rules do not show a positive net contribution for a specific capability.';
 if(main?.label==='Give Turn'||main?.label==='Give Turn for carries'){
  const active=before[0];if(active==='Sleep')summary+=' Extra turns may help Dream Hunt users act while enemies are asleep.';else if(active==='Poison')summary+=' Extra turns can help Poison Eater users exploit poisoned targets.';else if(active==='Stun / TU control')summary+=' Extra turns can help Time Strike users exploit high-TU enemies.';
 }
 if(leadingGain?.attribution)summary+=' '+leadingGain.label+': '+leadingGain.attribution;
 else if(leadingGain)summary+=' It improves '+sentenceLabel(leadingGain.label)+(leadingGain.beforeStatus==='Missing'||leadingGain.beforeStatus==='Partial'?', currently '+leadingGain.beforeStatus.toLowerCase():leadingGain.beforeStatus==='Not prioritized'?', which becomes relevant under the new strategy':', already covered')+'.';
 else if(main)summary+=' The advantage comes from scored preferences or interactions rather than a clear improvement to an active coverage goal.';
 if(swap){
  if(leadingLoss)summary+=' The trade-off is weaker '+sentenceLabel(leadingLoss.label)+(leadingLoss.active?'':', not currently prioritized')+'.';
  else if(cost)summary+=' It sacrifices some '+sentenceLabel(cost.label)+' score.';
  if(!sameProfile)summary+=' The active strategy mix also changes; this is not a like-for-like improvement.';
 }
 if(r.incompatible)summary='Research-only option: the model flags a Sleep/Poison conflict. '+summary;
 if(score<=EPS)summary+=' This is not a positive-scoring addition under these settings.';
 const teammates=xs=>xs.slice(0,3).map(id=>catalog[id]?.name||id).join(', ');
 const matchup=swap?[main?.links?.length?'Incoming interactions for the leading reason involve '+teammates(main.links)+'.':'',cost?.removedLinks?.length?'Outgoing interactions for the largest scoring trade-off involve '+teammates(cost.removedLinks)+'.':''].filter(Boolean).join(' '):main?.links?.length?'Relevant teammates in the leading rule group: '+teammates(main.links)+'.':'';
 const notes=allocationNotes(r,catalog);
 const interactions=swap?r.attributionAfter||[]:r.hits||[];
 const oldLinkWeights=new Map();for(const h of r.attributionBefore||[]){const key=[h.ruleId,h.source,h.recipient].join('|');oldLinkWeights.set(key,(oldLinkWeights.get(key)||0)+h.weight);}
 const links=interactions.filter(h=>h.weight>(oldLinkWeights.get([h.ruleId,h.source,h.recipient].join('|'))||0)+EPS&&h.scope==='ally'&&h.source&&h.recipient&&h.source!==h.recipient&&(h.source===r.id||h.recipient===r.id));
 const describeLink=h=>h.source===r.id?name(r.id)+' enables '+name(h.recipient)+' ('+ruleMeta(h,state)[0]+')':name(h.source)+' enables '+name(r.id)+' ('+ruleMeta(h,state)[0]+')';
 const directed=[...new Set(links.sort((a,b)=>b.weight-a.weight).map(describeLink))].slice(0,4);
 if(directed.length)notes.unshift('Direction of synergy: '+directed.join('; ')+'.');
 if(r.investmentPlan){const name=id=>catalog[id]?.name||id,changed=r.investmentPlan.high.filter(id=>!r.investmentBefore?.high?.includes(id));if(changed.length)notes.push('High investment allocation: '+r.investmentPlan.high.map(name).join(' → ')+'.');if(r.investmentPlan.overBudget)notes.push('Manual High assignments exceed the selected budget.');}
 if(engine&&catalog[r.id]&&positive.some(d=>d.label==='Independent damage')){
  const scoped={...state,_awakened:{[r.id]:!!r.awakeningPlan?.selected?.includes(r.id)},_entryUses:{[r.id]:r.entryPlan?.uses?.[r.id]||0}};
  const c=engine.independentCarryAssessment(catalog[r.id],scoped);
  if(c.quality>EPS&&c.route==='self-enabled'&&c.best){
   const sources=[...new Set([...c.best.setup.map(q=>q.name),...c.best.passives.filter(q=>q.supply>0).map(q=>q.name)])];
   if(sources.length)notes.unshift('Incoming carry route (estimated): '+sources.join(' / ')+' enables '+c.best.payoff+' using its own kit. No teammate is required for that setup route.');
  }else if(c.quality>EPS&&c.route==='situational'&&c.situationalSkill)notes.unshift('Incoming carry route (estimated): '+c.situationalSkill.name+' contributes conditional damage; its availability is not guaranteed.');
  else if(c.quality>EPS)notes.unshift('Incoming carry route (estimated): '+(engine.presentation?engine.presentation(catalog[r.id],scoped).reason:'its own attacks provide independent damage.'));
 }
 if(!sameProfile&&swap)notes.unshift('Active strategy mix changes from '+(before.join(' + ')||'uncommitted')+' to '+(after.join(' + ')||'uncommitted')+'.');
 if(r.incompatible)notes.unshift('Sleep and Poison conflict; excluded unless research conflicts are enabled.');
 return {classification,summary,matchup,drivers,positive,negative,gains,losses,changes,notes,score,swap,before,after};
}
function assessment(team,state){
 const rows=(team.coverage||[]).filter(o=>o.active&&o.weight>0).map(o=>{
  const [label,description]=goalMeta(o,state),s=status(o),missing=o.policy==='sleep_limit'?Math.max(0,o.amount-o.target):Math.max(0,1-o.amount/o.target),priority=missing*o.weight*(o.strength??1)*(o.roleFactor??1);
  return {...o,label,description,status:s,priority};
 });
 const dedup=new Map();for(const row of rows){const old=dedup.get(row.label);if(!old||row.priority>old.priority||row.priority===old.priority&&row.points>old.points)dedup.set(row.label,row);}
 const items=[...dedup.values()].sort((a,b)=>b.priority-a.priority||b.weight-a.weight||a.label.localeCompare(b.label));
 return {profiles:profile(team.axis),needs:items.filter(x=>x.priority>EPS),covered:items.filter(x=>x.priority<=EPS),items,conflict:team.poisonConflict};
}
return {explain,assessment,coverageDiff,scoreDrivers,goalMeta};
});
