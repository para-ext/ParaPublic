(()=>{
'use strict';
const $=id=>document.getElementById(id),E=window.ParanoizeRecommender,P=window.ParanoizeRecommenderPreview,X=window.ParanoizeRecommenderExplain;
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clone=x=>JSON.parse(JSON.stringify(x));
const round=x=>Math.round(x*1000)/1000||0;
const fmt=x=>round(x)>0?'+'+round(x):String(round(x)),color=x=>round(x)>0?'recPos':round(x)<0?'recNeg':'recNeutral';
const element=x=>({Water:'Yellow',Fire:'Purple',Earth:'Green'}[x]||x||'Unknown');
const idgen=()=> 'custom-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,9);
const C=E.buildCatalog(window.ParanoizeEmbedded.gameData,window.ParanoizeEncyclopediaData,window.ParanoizeEncyclopediaSections,window.ParanoizeLocalization);
const all=Object.values(C).sort((a,b)=>a.name.localeCompare(b.name)||a.id.localeCompare(b.id)),playable=all.filter(x=>x.visible&&!x.boss);
let state,dirty=false,busy=false,validating=false,mutation=0,limit=30,tagChar='',picker=null,importKind='',formations=[];
let swapCache=null,lastSwap=null;
const planningKey='paranoize-recommender-planning-v1:'+(globalThis.location?.pathname||'');
const CONFIRMED_VIP_IDS=Object.freeze(["SpiralCatAltR1","BearAltR","YinYangAltSR2"]);
let planning={characters:{},excludeVIP:false};
try{const old=JSON.parse(localStorage.getItem(planningKey)||'null');if(old&&typeof old==='object'){planning.characters=old.characters&&typeof old.characters==='object'?old.characters:{};planning.excludeVIP=old.excludeVIP===true;}}catch{}
const scoringState=()=>({...state,_planning:planning.characters});
function savePlanning(){try{localStorage.setItem(planningKey,JSON.stringify(planning));}catch(e){err('Planning preferences could not be saved: '+e.message);}}
const planRoles=[['auto','Auto role'],['carry','Carry'],['assassin','Assassin'],['secondary','Secondary'],['support','Support']];
const planTiers=[['auto','Auto investment'],['low','Low investment'],['mid','Mid investment'],['high','High investment']];
function planningControls(id){const cfg=planning.characters[id]||{};return '<div class="recPlanControls"><label>Role<select data-plan-role="'+esc(id)+'" aria-label="Role for '+esc(name(id))+'">'+opts(planRoles,cfg.role||'auto')+'</select></label><label>Investment<select data-plan-tier="'+esc(id)+'" aria-label="Investment for '+esc(name(id))+'">'+opts(planTiers,cfg.tier||'auto')+'</select></label></div>';}
function renderVIP(){$('recExcludeVIP').checked=planning.excludeVIP;}

function ensureCore(){
 const ids=state.squad.filter(Boolean);
 state.squad=Array.from({length:6},(_,i)=>ids[i]||null);
 return state.core=E.liveCore(state,C,ids);
}
function renderCore(n){
 const c=ensureCore();
 $('recCoreControls').innerHTML='<div class="recCoreBar"><label>Core protection<select id="recCoreMode">'+opts([['preserve','Preserve core (2 of 3 + strategy)'],['flexible','Flexible (strategy only)'],['pivot','Allow strategy pivot']],c.mode)+'</select></label><div><strong>'+ (c.anchor.length?'Core: '+c.anchor.map(id=>esc(name(id))).join(' · '):'Core not set')+'</strong><p class="hint">'+(n.anchored?'Scoring uses the current first three characters. ':'')+(c.locked.length?c.locked.length+' locked · ':'')+'Locks always prevent suggested removal.</p></div><button id="recCoreReset" '+(state.squad.filter(Boolean).length<3?'disabled':'')+'>Rebase swap protection</button></div>';
}
const err=x=>{$('recError').hidden=!x;$('recError').textContent=x||'';};
const status=x=>$('recSaveStatus').textContent=x;
async function api(path,body){const r=await fetch(path,body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const d=await r.json();if(!r.ok)throw Error(d.error||'Request failed');return d;}
function changed(){dirty=true;mutation++;status('Unsaved changes');}
async function save(){
 if(busy||validating||!state)return;
 busy=true;$('recSave').disabled=true;const before=mutation;status('Saving…');err('');
 try{const next=await api('/api/recommender',state);state.revision=next.revision;dirty=mutation!==before;status(dirty?'Unsaved changes':'Saved locally · revision '+next.revision);}
 catch(e){err(e.message);status('Not saved');}
 finally{busy=false;$('recSave').disabled=false;}
}
const tagName=id=>state.tags.find(t=>t.id===id)?.name||id;
const pic=id=>{const src=window.ParanoizeArt?.icons?.Character?.[window.ParanoizeEncyclopediaSections?.bossPortraits?.[id]||id];return src?'<img class="recIcon" src="'+esc(src)+'" alt="">':'<span class="recIcon"></span>';};
const name=id=>C[id]?.name||id;
const opts=(items,sel)=>items.map(([v,n])=>'<option value="'+esc(v)+'"'+(v===sel?' selected':'')+'>'+esc(n)+'</option>').join('');
const tagOptions=sel=>opts(state.tags.map(t=>[t.id,t.name]),sel);
function awakeningNote(r){
 const plan=r.awakeningPlan;
 if(!plan||!state.includeUnique||plan.budget===6)return '';
 const was=r.awakeningBefore.selected;
 const gains=plan.selected.filter(x=>!was.includes(x)),losses=was.filter(x=>!plan.selected.includes(x)&&x!==r.outgoing);
 const changes=[...gains.map(x=>name(x)+' → full'),...losses.map(x=>name(x)+' → base')];
 if(!plan.selected.includes(r.id)&&plan.eligible.includes(r.id))changes.unshift(name(r.id)+' at base');
 return changes.length?'<p class="hint">'+esc(changes.join(' · '))+'</p>':'';
}
function chipHTML(id,r){
 const scoped=r?{...state,_awakened:{[id]:r.awakeningPlan.selected.includes(id)},_entryUses:{[id]:r.entryPlan.uses[id]||0}}:state;const o=state.overrides[id]||{};return [...E.tagsFor(C[id],scoped)].map(t=>{const meta=state.tags.find(x=>x.id===t);return '<span class="recChip '+(meta.kind==='role'?'role ':meta.kind==='investment'?'investment ':'')+((o.add||[]).includes(t)?'manual':'')+'">'+esc(meta.name)+'</span>';}).join('')||'<span class="recMuted">No assigned tags</span>';}
// Native anchors preserve the recommendation context and work with keyboard,
// mouse, modifier click and browser open-in-new-tab actions.
function allocatedState(id,plan,entry,invest){
 const scoped=scoringState();
 return plan?{...scoped,_awakened:{[id]:plan.selected.includes(id)},_entryUses:{[id]:entry?.uses?.[id]||0},_investment:invest?.factors}:scoped;
}
function roleBadges(id,scoped){return E.presentation(C[id],scoped).roles.map(t=>'<span class="kitBadge kitRole" data-role="'+esc(t.id)+'">'+esc(t.label)+'</span>').join('');}
function investmentBadge(id,scoped,plan){
 const a=E.presentation(C[id],scoped).investment;if(!a)return '';
 const awake=state.includeUnique===false?'Awakening off':plan?.free?.includes(id)?'Full awakening · free':plan?.paid?.includes(id)?'Full awakening':plan?.eligible?.includes(id)?'Base awakening':'No unique skill';
 const assumption=(a.requested==='auto'?'Auto: ':'Assigned '+a.requested+' · effective ')+a.tier;
 return '<div class="recInvestmentAssumption" title="Estimated investment for scoring; not actual character stats or a saved gear preset."><strong>'+esc(assumption)+' investment</strong><small>Damage-score weight ×'+round(a.factor)+' · '+esc(awake)+(a.bombException?' · Big Bomb exception':'')+'</small></div>';
}
// Same filled / empty four-star convention as the squad builder. Only
// display assumed awakening for scored characters, not unscored opponents.
function awakeningStars(id,scoped){
 if(!Object.hasOwn(scoped._awakened||{},id))return '';
 const hasUnique=C[id]?.skillRecords?.some(s=>s.type==='Unique'),full=!!scoped._awakened[id]&&scoped.includeUnique!==false;
 const label=scoped.includeUnique===false?'Awakening ignored for scoring':!hasUnique&&C[id]?.rarity!=='SSR'?'No awakening skill credited':full?'Assumed full awakening (4/4)':'Assumed base awakening (0/4)';
 return '<span class="recAwakeningStars" title="'+esc(label)+'" aria-label="'+esc(label)+'" role="img">'+(full?'★★★★':'<span class="recEmptyStar">☆☆☆☆</span>')+'</span>';
}
function characterLink(id,detail=false,scoped=scoringState()){
 const c=C[id],role=E.presentation(c,scoped);
 return '<a class="recCharacterLink" data-role-reason="'+esc(role.reason)+'" data-preview-character="'+esc(id)+'" href="'+esc(P.encyclopediaUrl(id))+'" target="_blank" rel="noopener noreferrer" aria-label="'+esc(name(id))+' — open encyclopedia in a new tab">'+pic(id)+'<div class="recIdentity"><div class="recNameLine"><strong>'+esc(name(id))+'</strong><div class="kitBadges">'+roleBadges(id,scoped)+'</div></div><small>'+esc(c?.rarity||'')+' · '+esc(element(c?.element))+'</small>'+awakeningStars(id,scoped)+'</div></a>';
}
let tip=null,tipOwner=null,tipTimer=null;
function hidePreview(){
 clearTimeout(tipTimer);tipTimer=null;
 if(tipOwner)tipOwner.removeAttribute('aria-describedby');
 tipOwner=null;if(tip)tip.hidden=true;
}
function delayHidePreview(){
 clearTimeout(tipTimer);
 tipTimer=setTimeout(hidePreview,250);
}
function placePreview(){
 if(!tipOwner||!tip||tip.hidden)return;
 const r=tipOwner.getBoundingClientRect(),w=tip.offsetWidth,h=tip.offsetHeight,gap=10,pad=8;
 const vw=document.documentElement.clientWidth||innerWidth,vh=document.documentElement.clientHeight||innerHeight;
 let left,top;
 if(r.right+gap+w<=vw-pad){left=r.right+gap;top=r.top;}
 else if(r.left-gap-w>=pad){left=r.left-gap-w;top=r.top;}
 else{left=r.left;top=r.bottom+gap+h<=vh-pad?r.bottom+gap:r.top-h-gap;}
 tip.style.left=Math.max(pad,Math.min(vw-w-pad,left))+'px';
 tip.style.top=Math.max(pad,Math.min(vh-h-pad,top))+'px';
}
function showPreview(owner){
 if(!owner?.isConnected)return;
 clearTimeout(tipTimer);
 if(tipOwner===owner&&tip&&!tip.hidden)return;
 if(!tip){
  tip=document.createElement('div');tip.id='recCharacterPreview';tip.className='recCharacterPreview';tip.setAttribute('role','tooltip');tip.hidden=true;
  document.querySelector('.recPage').append(tip);
  tip.addEventListener('pointerenter',()=>clearTimeout(tipTimer));
  tip.addEventListener('pointerleave',e=>{if(!tipOwner?.contains(e.relatedTarget))delayHidePreview();});
 }
 if(tipOwner)tipOwner.removeAttribute('aria-describedby');
 tipOwner=owner;
 tip.innerHTML=P.markup(owner.dataset.previewCharacter,window.ParanoizeEmbedded.gameData,window.ParanoizeEncyclopediaData,window.ParanoizeSkillIntelligence,window.ParanoizeLocalization,window.ParanoizeArt,window.ParanoizeEncyclopediaSections,E,C[owner.dataset.previewCharacter],owner.dataset.roleReason);
 owner.setAttribute('aria-describedby',tip.id);tip.hidden=false;tip.scrollTop=0;placePreview();
}
function bindPreviews(){
 const selector='[data-preview-character]';
 const page=document.querySelector('.recPage');
 page.addEventListener('pointerover',e=>{const owner=e.target.closest?.(selector);if(owner&&e.pointerType!=='touch')showPreview(owner);});
 page.addEventListener('pointerout',e=>{const owner=e.target.closest?.(selector);if(owner&&owner===tipOwner&&!owner.contains(e.relatedTarget)&&!tip?.contains(e.relatedTarget))delayHidePreview();});
 page.addEventListener('focusin',e=>{const owner=e.target.closest?.(selector);if(owner)showPreview(owner);});
 page.addEventListener('focusout',e=>{const owner=e.target.closest?.(selector);if(owner&&owner===tipOwner&&!owner.contains(e.relatedTarget)&&!tip?.contains(e.relatedTarget))delayHidePreview();});
 page.addEventListener('click',e=>{if(e.target.closest?.(selector))hidePreview();});
 window.addEventListener('resize',placePreview);
 document.addEventListener('scroll',e=>{if(tipOwner&&!tip?.contains(e.target))hidePreview();},true);
 document.addEventListener('keydown',e=>{if(e.key==='Escape')hidePreview();});
}
function entryNames(plan){
 return Object.entries(plan?.uses||{}).map(([id,n])=>name(id)+(n>1?' ×'+n:'')).join(' · ')||'None';
}
function entryNote(before,after,id){
 if(!after)return '';
 const was=before?.uses||{},now=after.uses||{},changes=Object.keys({...was,...now}).filter(x=>(was[x]||0)!==(now[x]||0)),own=after.pool.some(x=>x.id===id);
 if(!own&&!changes.length&&before?.capacity===after.capacity)return '';
 const detail=changes.map(x=>esc(name(x))+' '+(was[x]||0)+' → '+(now[x]||0)).join(' · ');
 return '<p class="hint">Reinforcement entries: '+(own?(now[id]||0)+' credited for '+esc(name(id))+' · ':'')+after.selected.length+'/'+after.capacity+' used'+(detail?' · '+detail:'')+'</p>';
}
let explanationView='strategy';
function plainAssessment(n){
 const a=X.assessment(n,state),card=(x,priority)=>'<li><strong>'+esc(x.label)+'</strong><span class="'+(priority?'recNeed':'recPos')+'">'+esc(x.status)+'</span><small>'+esc(x.description)+'</small></li>';
 $('recStrategicAssessment').innerHTML='<h3>Squad strategic assessment</h3><p class="recAssessmentProfile">'+esc(a.profiles.length?a.profiles.join(' + '):'Strategy not established; choose a core.')+'</p>'+
 (a.conflict?'<p class="recNeg">Widespread Poison conflicts with Sleep / Dream Hunt.</p>':'')+
 '<div class="recAssessmentGrid"><section><h4>Current scoring priorities</h4>'+(a.needs.length?'<ul>'+a.needs.slice(0,4).map(x=>card(x,true)).join('')+'</ul>':'<p class="hint">No active unmet coverage objectives.</p>')+'</section><section><h4>Already covered</h4>'+(a.covered.length?'<ul>'+a.covered.slice(0,4).map(x=>card(x,false)).join('')+'</ul>':'<p class="hint">No active objectives are fully covered yet.</p>')+'</section></div><p class="hint">Based on active goal gaps and their configured priorities, not predicted win rates. Pairwise synergies and opponent preferences can still affect ranking.</p>';
}
function explanationHTML(r){
 const x=X.explain(r,state,C,E),names=ids=>ids.slice(0,3).map(name).join(', '),describe=(d,side)=>'<li><strong>'+esc(d.label)+'</strong><span>'+esc((d.kind==='gain'?'More coverage · ':'Less coverage · ')+d.beforeStatus+' → '+d.afterStatus)+(d.active?'':' · not prioritized')+'</span>'+(d.attribution?'<span>'+esc(d.attribution)+'</span>':'')+'</li>';
 const list=(rows,empty)=>rows.length?'<ul>'+rows.slice(0,3).map(d=>describe(d)).join('')+'</ul>':'<p class="hint">'+empty+'</p>';
 const driver=(d)=>'<li><strong>'+esc(d.score>0?'Favors: ':'Costs score: ')+esc(d.label)+'</strong><span>'+esc(d.description)+(d.links.length?' · '+esc(names(d.links)):'')+'</span></li>';
 const narrative='<div class="recStrategyNarrative"><span class="recExplainCategory">'+esc(x.classification)+'</span><p>'+esc(x.summary)+'</p>'+(x.matchup?'<p class="hint">'+esc(x.matchup)+'</p>':'')+'</div>';
 const trade='<div class="recExplainTrade"><section><h4>'+ (x.swap?'What improves':'What this adds')+'</h4>'+list(x.gains,'No measured coverage increase.')+'</section><section><h4>'+(x.swap?'What you give up':'Potential drawbacks')+'</h4>'+list(x.losses,'No measured coverage loss.')+(x.negative.length?'<p class="recExplainCaution">Scoring trade-off: '+esc(x.negative.slice(0,2).map(d=>d.label).join(' · '))+'</p>':'')+'</section></div>';
 const capability='<div class="recExplainCapabilities"><h4>Score motivations</h4><ul class="recExplainDrivers">'+[...x.positive.slice(0,4),...x.negative.slice(0,3)].map(driver).join('')+'</ul><h4>Measured squad coverage</h4><div class="recExplainTable"><table><thead><tr><th>Capability</th><th>Current</th><th>After</th><th>Goal</th></tr></thead><tbody>'+x.changes.map(d=>'<tr><th>'+esc(d.label)+(d.active?'':' <small>(not prioritized)</small>')+'</th><td>'+round(d.before)+'</td><td class="'+(d.kind==='loss'?'recNeg':d.kind==='gain'?'recPos':'recNeutral')+'">'+round(d.after)+'</td><td>'+round(d.targetAfter)+'</td></tr>').join('')+'</tbody></table></div>'+(x.changes.length?'':'<p class="hint">No measured changes to configured objectives.</p>')+'<p class="hint">Coverage estimates use the chosen skills and original comparison priorities; units vary by goal. A change in scoring is not necessarily a change in skill coverage.</p></div>';
 const notes=x.notes.length?'<div class="recExplainNotes"><h4>Skill, investment &amp; entry assumptions</h4><ul>'+x.notes.map(n=>'<li>'+esc(n)+'</li>').join('')+'</ul></div>':'';
 return '<div class="recHumanExplanation">'+narrative+trade+notes+capability+'</div>';
}
function renderSlots(){
 hidePreview();const core=ensureCore(),n=E.teamScore(scoringState(),C);
 for(const [key,el] of [['squad','recSquad'],['opponents','recOpponents']]){
  $(el).innerHTML=state[key].map((id,i)=>id?'<div class="recSlot filled">'+characterLink(id,false,key==='squad'?allocatedState(id,n.awakeningPlan,n.entryPlan,n.investmentPlan):E.referenceState())+(key==='squad'?'<button type="button" class="recLock '+(core.locked.includes(id)?'locked':'')+'" data-lock="'+i+'" aria-pressed="'+core.locked.includes(id)+'" title="'+(core.locked.includes(id)?'Unlock':'Lock')+' '+esc(name(id))+'">'+(core.locked.includes(id)?'🔒':'🔓')+'</button>':'')+'<button class="recRemove" data-remove="'+key+':'+i+'" aria-label="Remove '+esc(name(id))+'">×</button>'+(key==='squad'?investmentBadge(id,allocatedState(id,n.awakeningPlan,n.entryPlan,n.investmentPlan),n.awakeningPlan)+planningControls(id):'')+'</div>':'<div class="recSlot"><button class="recEmpty" data-slot="'+key+':'+i+'">+ Add character</button></div>').join('');
 }
 const lineup=state.squad.filter(Boolean);$('recLineupText').value=(lineup.length===6?'Full':'Partial')+' ('+lineup.length+'/6) · '+lineup.map(name).join(' · ');$('recCopyLineup').onclick=async()=>{const field=$('recLineupText');field.select();try{await navigator.clipboard.writeText(field.value);}catch(e){document.execCommand('copy');}};
 $('recEnemyCount').textContent='('+state.opponents.filter(Boolean).length+'/6)';
 renderCore(n);plainAssessment(n);const plan=n.entryPlan,entryBox=$('recEntryPlan');entryBox.hidden=!plan.pool.length&&!plan.retreat;entryBox.innerHTML='<header><strong>Reinforcement entry effects</strong><span>'+plan.selected.length+'/'+plan.capacity+' used'+(plan.retreat?' · Retreat / Swap':'')+'</span></header><p class="hint">Credited: '+esc(entryNames(plan))+'</p>'+ (plan.pool.some(x=>!(plan.uses[x.id]||0)||x.copy>plan.uses[x.id])?'<small>Not credited: '+esc(plan.pool.filter(x=>x.copy>(plan.uses[x.id]||0)).map(x=>name(x.id)+(x.copy===2?' (second entry)':'')).join(' · '))+'</small>':'');$('recTeamScore').innerHTML=(state.squad.every(Boolean)?'Current full-lineup score: ':'Current context score (pair potential): ')+'<strong class="'+color(n.score)+'">'+fmt(n.score)+'</strong> · '+n.hits.length+' interaction'+(n.hits.length===1?'':'s');
 const a=n.awakeningPlan,roles=n.rolePressure;
 $('recUnique').value=state.includeUnique===false?'off':String(a.budget);
 $('recAwakePlan').textContent=state.includeUnique===false?'Unique skills excluded.':'SSR full ('+a.paid.length+'/'+a.budget+')'+(a.paid.length?' · '+a.paid.map(name).join(' · '):'')+(a.paid.length<a.eligible.length?' · Other SSR at base':'')+(a.free.length?' · Free R/SR full: '+a.free.map(name).join(' · '):'');
 const iv=n.investmentPlan;$('recMainBudget').value=String(iv.budget);$('recMainPlan').textContent='High investment ('+iv.high.length+'/'+iv.budget+')'+(iv.high.length?' · '+iv.high.map(name).join(' → '):'')+(iv.overBudget?' · Manual High assignments exceed budget':'');
 $('recRolePlan').textContent=state.strategy.roleBalance?'Next pick · Carry ×'+round(roles.carryFactor)+' · Support ×'+round(roles.supportFactor)+' before adjustments for each skill type.':'Role weighting disabled.';
 $('recArchetype').value=state.strategy?.archetype||'balanced';
 const p=E.strategyOf(state),ready=state.squad.filter(Boolean).length>=p.archetypeMin;
 const baseProfiles=['stun','balanced','poison','sleep'],active=baseProfiles.filter(k=>n.axis[k]>0);
 $('recArchetypeStatus').textContent=!ready?'Uncommitted — choose at least '+p.archetypeMin+' characters. Pairwise synergy remains active.':'Active blend: '+active.map(archetypeLabel).join(' + ')+(n.suppressed?' · '+archetypeLabel(n.suppressed)+' suppressed: Sleep and Poison conflict':'')+(n.statusPolicy==='sleep'?' · Preserve sleeping targets':'')+(n.autoContext?.poisonUtility?' · Poison is secondary Endure coverage':'');
 $('recPoisonConflict').textContent=n.poisonConflict?'Sleep / Dream Hunt excluded by lineup Poison pressure · '+round(n.poisonPressure)+' / '+round(p.sleepConflictThresholdPercent/100)+' quality. Use Show Sleep-conflicting candidates to inspect alternatives.':'Lineup widespread Poison pressure: '+round(n.poisonPressure)+(p.sleepConflictThresholdPercent?' / '+round(p.sleepConflictThresholdPercent/100)+' (Sleep exclusion threshold)':' · Sleep exclusion disabled');
 $('recPoisonConflict').className=n.poisonConflict?'hint recNeg':'hint';
 $('recBlendControls').innerHTML=p.archetype==='auto'?'<div class="recBlendFields"><label>Archetype mode<select data-blend="blendMode">'+opts([['auto','Auto blend (compatible profiles)'],['single','Single inferred archetype'],['manual','Manual blend']],p.blendMode)+'</select></label>'+(p.blendMode==='auto'?'<label>Blend cutoff (% of strongest eligible fit)<input data-blend="blendThreshold" type="number" min="0" max="100" value="'+p.blendThreshold+'"></label>':p.blendMode==='manual'?baseProfiles.map(k=>'<label>'+esc(archetypeLabel(k))+' %<input data-blend-weight="'+k+'" type="number" min="0" max="100" value="'+p.blendWeights[k]+'"></label>').join(''):'')+'</div>':'<p class="hint">Explicit archetype selected. Applied at the selected lineup threshold.</p>';
 $('recBlendControls').innerHTML+='<label class="recField">Start archetype scoring after<select data-blend="archetypeMin">'+opts([['2','2 characters (default)'],['3','3 characters']],String(p.archetypeMin))+'</select></label>';
 $('recProfileFits').innerHTML='<p class="hint">Archetype fit is evidence, not win probability. The active weights are independent; a matching rule is evaluated once at the strongest eligible weight.</p><div class="recFitsGrid">'+n.profileRows.map(r=>'<div class="recFit '+(r.weight?'recFitActive':'')+'"><header><strong>'+esc(archetypeLabel(r.id))+'</strong><span>'+(!ready?'Provisional':r.weight?'Active '+Math.round(r.weight*100)+'%':r.eligible?'Not blended':'Potential')+'</span></header><div class="recCoverageTrack"><span style="width:'+r.fit+'%"></span></div><small>Fit '+round(r.fit)+'/100 · '+esc(r.evidence)+'</small></div>').join('')+'</div>';
 $('recCoverage').innerHTML=(n.coverage||[]).filter(o=>o.active||$('recShowInactive').checked).map(o=>'<div class="recCoverageItem '+(o.active?'':'inactive')+'"><header><strong>'+esc(o.name)+'</strong><span class="'+(!o.active?'recMuted':o.policy==='sleep_limit'?(o.amount<=o.target?'recPos':'recNeg'):o.amount>=o.target?'recPos':'recNeutral')+'">'+(!o.active?esc(o.inactiveReason||'Inactive'):o.policy==='sleep_limit'?(o.amount<=o.target?'Within limit':'Over limit'):o.amount>=o.target?(o.tailPercent&&o.policy!=='stun_payoff'?'Covered · more still useful':'Covered'):o.amount>0?'Partial':'Missing')+'</span></header><div class="recCoverageTrack"><span style="width:'+Math.min(100,100*o.amount/o.target)+'%"></span></div><small>'+round(o.amount)+' / '+round(o.target)+' '+(o.unit|| (o.metric==='quality'?'quality':'providers'))+' · '+fmt(o.points)+' points'+(o.demandTag?' · target scales with '+esc(tagName(o.demandTag))+' × '+round(o.demandFactor):'')+(o.policy==='sleep_nuke'?' · second carry '+o.tailPercent+'%':o.policy==='stun_payoff'?' · second up to '+o.tailPercent+'% at high repeatable TU':o.tailPercent?' · '+o.tailPercent+'% repeat retention':'')+(o.active&&o.strength!==1?' · blend ×'+round(o.strength):'')+'</small></div>').join('')||'<p class="hint">No objectives active at this stage.</p>';
}
function swapLinkHit(h,sign){
 const shared=h.direction==='shared',from=h.direction==='ally_to_candidate'?h.other:h.candidate,to=h.direction==='ally_to_candidate'?h.candidate:h.other;
 const contribution=sign*h.weight;
 return '<div class="recHit"><span><strong>'+esc(h.label)+'</strong><span class="recMuted recPair">'+esc(name(from))+' ['+esc(tagName(h.a))+'] '+(shared?'↔':'→')+' '+esc(name(to))+' ['+esc(tagName(h.b))+']</span></span><strong class="'+color(contribution)+'">'+fmt(contribution)+'</strong></div>';
}
function swapCard(r,prevOpen,index=0){
 const c=C[r.id],key=r.slot+':'+r.id;
 const part=(label,n)=>'<span class="recDirection">'+esc(label)+' <strong class="'+color(n)+'">'+fmt(n)+'</strong></span>';
 const parts=[['Outgoing links',r.lost],['Incoming links',r.gained],['Retained links',r.retained],['Coverage',r.components.coverage],['Counter',r.components.counter],['Individual',r.components.individual],['Color',r.components.diversity],['Sleep conflict',r.components.conflict]];
 const profiles=axis=>Object.keys(axis).filter(k=>axis[k]>0).map(k=>archetypeLabel(k)+' '+Math.round(axis[k]*100)+'%').join(' + ')||'Uncommitted';
 const beforeProfile=profiles(r.beforeAxis),afterProfile=profiles(r.afterAxis);
 const rules=r.ruleChanges.map(x=>'<div class="recHit"><span><strong>'+esc(x.label)+'</strong><span class="recMuted recPair">'+fmt(x.before)+' → '+fmt(x.after)+(x.scope==='coverage'&&x.afterDetail?' · '+(x.afterDetail.active?'active':'inactive')+' · '+round(x.afterDetail.amount)+'/'+round(x.afterDetail.target):'')+'</span></span><strong class="'+color(x.delta)+'">'+fmt(x.delta)+'</strong></div>').join('');
 return '<article class="recResult recSwapResult'+(r.incompatible?' recConflict':'')+'" data-swap-result="'+esc(key)+'" data-character="'+esc(r.id)+'"><div class="recSwapPair"><div class="recSwapMember"><small class="recMuted">Remove · slot '+(r.slot+1)+'</small>'+characterLink(r.outgoing,false,allocatedState(r.outgoing,r.awakeningBefore,r.entryBefore,r.investmentBefore))+'</div><span class="recSwapArrow" aria-hidden="true">→</span><div class="recSwapMember"><small class="recMuted">Add · #'+(r.rank??index+1)+'</small>'+characterLink(r.id,true,allocatedState(r.id,r.awakeningPlan,r.entryPlan,r.investmentPlan))+'</div><div class="recSwapAction"><strong class="recScore recPos">'+fmt(r.delta)+'</strong><small>'+fmt(r.beforeScore)+' → '+fmt(r.afterScore)+'</small><button class="primary" type="button" data-swap="'+esc(key)+'">Swap</button></div></div>'+
 (r.finalContextDelta!=null?'<p class="hint">Also improves the five-character pick context: '+fmt(r.finalContextDelta)+'</p>':'')+(r.incompatible?'<p class="recNeg hint">Research only — would create a new Sleep/Poison conflict.</p>':'')+
 explanationHTML(r)+'<details class="recTechnicalExplanation" data-explain="'+esc(key)+'" '+(explanationView==='debug'||prevOpen.has(key)?'open':'')+'><summary>Debug · '+fmt(r.delta)+' net squad score</summary>'+
 '<div class="recDirections">'+parts.filter(([label,n])=>Math.abs(n)>E.SWAP_EPSILON||['Outgoing links','Incoming links','Retained links'].includes(label)).map(([label,n])=>part(label,n)).join('')+'</div><div class="recChips">'+chipHTML(c.id,r)+'</div>'+
 (beforeProfile!==afterProfile?'<p class="hint recSwapProfiles">Archetype: '+esc(beforeProfile)+' → '+esc(afterProfile)+'</p>':'')+awakeningNote(r)+entryNote(r.entryBefore,r.entryPlan,r.id)+
 '<h4>Removed teammate links (net '+fmt(r.lost)+')</h4>'+(r.oldLinks.map(h=>swapLinkHit(h,-1)).join('')||'<p class="hint">No outgoing teammate interactions.</p>')+
 '<h4>New teammate links (net '+fmt(r.gained)+')</h4>'+(r.newLinks.map(h=>swapLinkHit(h,1)).join('')||'<p class="hint">No incoming teammate interactions.</p>')+
 '<p class="hint">Retained teammate links: '+fmt(r.retained)+' after recalculating repeat limits, conditions and archetype weights with the original role priorities held fixed. Removing a negative link is a gain.</p><h4>Net preference and coverage changes</h4>'+
 (rules||'<p class="hint">No rule-total changes.</p>')+'</details></article>';
}
let worker,queued,completed,workerFailed=false;
function rankings(filter,full){
 filter={...filter,search:''};const key=JSON.stringify([mutation,full,filter]);
 
 const calculate=()=>full?E.rankSwaps(C,scoringState(),filter):E.rank(C,scoringState(),filter);
 if(queued&&queued!==key){worker.terminate();worker=null;queued=null;}
 if(completed?.key===key)return completed.result;
 if(workerFailed||typeof Worker==='undefined'||(!full&&state.squad.filter(Boolean).length<3)){const result=calculate();completed={key,result};return result;}
 if(queued===key)return null;
 if(!worker){
  try{worker=new Worker('recommender_worker.js?v=01254');}catch{workerFailed=true;const result=calculate();completed={key,result};return result;}
  worker.postMessage({catalog:C});
  worker.onmessage=({data})=>{if(data.key===queued){completed=data;queued=null;rank();}};
  worker.onerror=()=>{worker.terminate();worker=null;queued=null;workerFailed=true;rank();};
 }
 queued=key;
 worker.postMessage({key,state:scoringState(),full,filter});
 $('recRank').innerHTML='';$('recMore').hidden=true;$('recSummary').textContent='Comparing awakenings and entry effects…';$('recResultCount').textContent='Scoring…';
 return null;
}
function rankFull(filter,prevOpen){
 const selector=$('recSwapSlot'),prior=selector.value;
 selector.innerHTML=opts([['','Any of the six slots'],...state.squad.map((id,i)=>[String(i),'Slot '+(i+1)+' — '+name(id)])],/^[0-5]$/.test(prior)?prior:'');
 selector.value=/^[0-5]$/.test(prior)?prior:'';
 if(selector.value!=='')filter.slot=Number(selector.value);
 const baseFilter={...filter,search:''},key=JSON.stringify([mutation,baseFilter]);
 if(queued&&queued!==JSON.stringify([mutation,true,baseFilter])){worker.terminate();worker=null;queued=null;}
 if(swapCache?.key!==key){
  const computed=rankings(filter,true);
  if(!computed){swapCache=null;$('recSwapStatus').textContent='';$('recUndoSwap').hidden=!lastSwap;return;}
  swapCache={key,result:computed};
 }
 const result=swapCache.result,rows=E.filterRanked(result.rows,C,filter.search),latest=lastSwap&&state.squad.every((id,i)=>id===lastSwap.after[i]);
 if(!latest)lastSwap=null;
 $('recSwapStatus').textContent=latest?'Last swap: '+name(lastSwap.outgoing)+' → '+name(lastSwap.incoming)+' ('+fmt(lastSwap.delta)+' at time of swap)':'Each swap replaces one slot in this research lineup. Original saved formations remain unchanged. Last-slot swaps must also improve the original five-character context.';
 $('recUndoSwap').hidden=!latest;
 $('recSummary').textContent='Compare full six-character scores using fixed original role priorities and demand targets. Teammate links, coverage, archetype fit and counters are recalculated. A fresh live score after swapping may differ. Core policy and locks restrict swaps. '+(rows.length?(filter.search?'Best matching swap: ':'Best swap: ')+name(rows[0].outgoing)+' → '+name(rows[0].id)+' ('+fmt(rows[0].delta)+').':'');
 $('recResultCount').textContent=rows.length+' improving swap'+(rows.length===1?'':'s')+' · '+result.evaluated+' tested'+(result.blockedCore?' · '+result.blockedCore+' core-protected':'')+(result.blockedFinalContext?' · '+result.blockedFinalContext+' last-slot reversals blocked':'')+(filter.search?' · original ranks preserved':'');
 const constrained=filter.search||filter.element||filter.tag||filter.rarities.length!==3||filter.investment.some(Boolean)||filter.excludeIds?.length||filter.slot!=null;
 $('recRank').innerHTML=rows.slice(0,limit).map((r,i)=>swapCard(r,prevOpen,i)).join('')||'<div class="recEmptyNotice"><strong>'+(!result.evaluated?'No eligible replacements.':'No improving single-character swap found.')+'</strong><p class="hint">'+(constrained?'Clear filters or select any slot to check the entire eligible roster.':'This lineup cannot be improved by one permitted replacement under the current rules. Multi-character changes are not searched.')+(result.blockedPositive?' '+result.blockedPositive+' positive-scoring conflict swap'+(result.blockedPositive===1?' was':'s were')+' excluded.':'')+'</p></div>';
 $('recMore').hidden=rows.length<=limit;
}
function setExplanationView(view){
 explanationView=['strategy','capabilities','debug'].includes(view)?view:'strategy';
 $('recRank').dataset.explanationView=explanationView;
 for(const d of $('recRank').querySelectorAll('.recTechnicalExplanation'))d.open=explanationView==='debug';
}
function rank(){
 hidePreview();
 const prevOpen=new Set([...$('recRank').querySelectorAll('details[open]')].map(x=>x.dataset.explain));
 const rarities=[...document.querySelectorAll('.recRarity input:checked')].map(x=>x.value);
 const filter={search:$('recSearch').value.trim(),rarities,element:$('recElement').value,tag:$('recTagFilter').value,investment:E.investmentGroups.map((g,i)=>$('recInvestmentFilter'+i).value),includeConflicts:$('recShowConflicts').checked,excludeIds:planning.excludeVIP?CONFIRMED_VIP_IDS.slice():[]};
 const full=state.squad.length===6&&state.squad.every(Boolean);
 $('recResultsTitle').textContent=full?'Swap recommendations':'Recommendations';
 $('recSwapControls').hidden=!full;
 if(full){rankFull(filter,prevOpen);return;}
 swapCache=null;lastSwap=null;$('recSwapSlot').value='';$('recUndoSwap').hidden=true;
 const ranked=rankings(filter,false);if(!ranked)return;const rows=E.filterRanked(ranked,C,filter.search);
 const hasContext=state.squad.some(Boolean)||state.opponents.some(Boolean),hasIndividual=state.rules.some(r=>r.enabled&&r.weight&&r.scope==='individual');
 $('recSummary').textContent=!hasContext?(hasIndividual?'Opening picks require a sustained main attack. Add a teammate to compare synergy.':'Add a character to begin comparing synergy. Coverage and individual priorities can apply as the lineup develops.'):'Marginal score includes both teammate directions, opponent counters, individual preferences, missing squad coverage and color diversity.';
 $('recResultCount').textContent=rows.length+' candidates'+(filter.search?' · original ranks preserved':'');
 const scorePart=(label,score,cls)=>'<span class="recDirection '+cls+'">'+label+' <strong class="'+color(score)+'">'+fmt(score)+'</strong></span>';
 $('recRank').innerHTML=rows.slice(0,limit).map((r,index)=>{
  const c=C[r.id],hits=r.hits.map(h=>{
   if(h.entryAdjustment)return '<div class="recHit"><span><strong>'+esc(h.label)+'</strong><span class="recMuted recPair">Net change to retained teammates from reassigned awakenings and entries.</span></span><strong class="'+color(h.weight)+'">'+fmt(h.weight)+'</strong></div>';
   if(h.direction==='conflict')return '<div class="recHit"><span><strong>'+esc(h.label)+'</strong><span class="recMuted recPair">Poison pressure '+round(h.pressure)+' · excluded by default; visible for research only</span></span><strong class="recNeg">'+fmt(h.weight)+'</strong></div>';
   if(h.direction==='diversity')return '<div class="recHit"><span><strong>'+esc(h.label)+'</strong><span class="recHitDirection">Color diversity</span><span class="recMuted recPair">Adds '+esc(element(h.element))+' to the lineup · flat bonus</span></span><strong class="'+color(h.weight)+'">'+fmt(h.weight)+'</strong></div>';
   if(h.direction==='coverage')return '<div class="recHit"><span><strong>'+esc(h.label)+'</strong><span class="recHitDirection">Squad coverage</span><span class="recMuted recPair">'+round(h.before)+' → '+round(h.after)+' / '+round(h.target)+' '+(h.unit||(h.metric==='quality'?'quality':'providers'))+(h.archetypeFactor!==1?' · blend ×'+round(h.archetypeFactor):'')+(h.roleFactor!==1?' · role ×'+round(h.roleFactor):'')+(h.tailPercent?' · repeat retention '+h.tailPercent+'%':'')+'</span></span><strong class="'+color(h.weight)+'">'+fmt(h.weight)+'</strong></div>';
   const heading=({candidate_to_ally:'Candidate → lineup',ally_to_candidate:'Lineup → candidate',shared:'Shared pairing',candidate_to_enemy:'Candidate vs opponent',individual:'Individual preference'})[h.direction];
   const from=h.direction==='ally_to_candidate'?h.other:c.id,to=h.direction==='ally_to_candidate'?c.id:h.other;
   const relation=h.direction==='individual'?esc(name(c.id))+' ['+esc(tagName(h.a))+']':esc(name(from))+' ['+esc(tagName(h.a))+'] '+(h.direction==='shared'?'↔':'→')+' '+esc(name(to))+' ['+esc(tagName(h.b))+']';
   const factors=(h.roleFactor!==1||h.qualityFactor!==1||h.stageFactor!==1||h.archetypeFactor!==1)?'<span class="recMuted recPair">Rule '+fmt(h.ruleWeight)+' · skill quality ×'+round(h.qualityFactor)+' · stage ×'+round(h.stageFactor)+' · blend ×'+round(h.archetypeFactor)+' · role ×'+round(h.roleFactor??1)+'</span>':'';
   const discount=h.repeatMode!=='off'?'<span class="recMuted recPair">Base '+fmt(h.baseWeight)+' · '+h.repeatBefore+' prior, '+h.repeatCount+' new match'+(h.repeatCount===1?'':'es')+' · '+round(h.repeatFactor*100)+'% effective per new match</span>':'';
   return '<div class="recHit"><span><strong>'+esc(h.label)+'</strong><span class="recHitDirection">'+esc(heading)+'</span><span class="recMuted recPair">'+relation+'</span>'+factors+discount+'</span><strong class="'+color(h.weight)+'">'+fmt(h.weight)+'</strong></div>';
  }).join('');
  const directions=scorePart('Candidate → lineup',r.toLineup,'recToLineup')+scorePart('Lineup → candidate',r.toCandidate,'recToCandidate')+(r.hits.some(h=>h.direction==='shared')?scorePart('Shared',r.shared,'recShared'):'')+(state.opponents.some(Boolean)?scorePart('Counter',r.counter,'recCounter'):'')+(hasIndividual?scorePart('Individual',r.individual,'recIndividual'):'')+((state.objectives||[]).length?scorePart('Coverage',r.objective,'recCoverageScore'):'')+(state.strategy.colorDiversityWeight?scorePart('Color diversity',r.diversity,'recDiversity'):'')+(r.incompatible?scorePart('Sleep conflict',r.conflict,'recNeg'):'');
  return '<article class="recResult'+(r.incompatible?' recConflict':'')+'" data-character="'+esc(c.id)+'"><div class="recResultTop"><span class="recRankNumber" aria-label="Recommendation rank">#'+(r.rank??index+1)+'</span>'+characterLink(c.id,true,allocatedState(c.id,r.awakeningPlan,r.entryPlan,r.investmentPlan))+'<div class="recScore '+color(r.score)+'">'+fmt(r.score)+'</div><button data-inspect="'+esc(c.id)+'">Tags</button><button class="primary" data-add="'+esc(c.id)+'" '+(full?'disabled':'')+'>+ Add</button></div>'+investmentBadge(c.id,allocatedState(c.id,r.awakeningPlan,r.entryPlan,r.investmentPlan),r.awakeningPlan)+explanationHTML(r)+'<details class="recTechnicalExplanation" data-explain="'+esc(c.id)+'" '+(explanationView==='debug'||prevOpen.has(c.id)?'open':'')+'><summary>Debug · '+r.hits.length+' interactions · ally '+fmt(r.ally)+' · counter '+fmt(r.counter)+(r.objective?' · coverage '+fmt(r.objective):'')+(r.diversity?' · color '+fmt(r.diversity):'')+(hasIndividual?' · individual '+fmt(r.individual):'')+'</summary><div class="recDirections">'+directions+'</div><div class="recChips">'+chipHTML(c.id,r)+'</div>'+awakeningNote(r)+entryNote(r.entryBefore,r.entryPlan,r.id)+(hits||'<p class="recMuted">No enabled preferences match this context.</p>')+'</details></article>';
 }).join('')||'<p class="recEmptyNotice">No candidates match the selected filters.</p>';
 $('recMore').hidden=rows.length<=limit;
}
function renderFilter(){
 const prev=$('recTagFilter').value;$('recTagFilter').innerHTML=opts([['','All tags'],...state.tags.map(t=>[t.id,t.name])],state.tags.some(t=>t.id===prev)?prev:'');
 E.investmentGroups.forEach((g,i)=>{const el=$('recInvestmentFilter'+i),v=el.value;el.innerHTML=opts([['','Any'],['unknown','Unclassified'],...g.ids.map(id=>[id,tagName(id)])],g.ids.includes(v)||v==='unknown'?v:'');});
}
const repeatOptions=[['off','None — full weight each match'],['rule','Across lineup — repeat rule'],['recipient','Per recipient — repeat support'],['payoff','Per distinct recipient — diminishing payoff']];
function repeatPreview(r){
 if((r.repeatMode||'off')==='off')return 'All matches: '+fmt(r.weight)+' each';
 const retain=(r.repeatPercent??50)/100;
 return (r.repeatMode==='payoff'?'Distinct recipients (strongest first): ':'1st → 4th: ')+[0,1,2,3].map(i=>fmt(r.weight*Math.pow(retain,i))).join(' / ')+(r.repeatMode==='recipient'&&r.scope==='ally'&&r.a===r.b?' · symmetric pair uses rule-wide counting':'');
}
const archetypeLabel=a=>({auto:'Auto',uncommitted:'Uncommitted',balanced:'Protect the President / Good stuff comp / Balance',sleep:'Sleep abuse',poison:'Poison abuse',stun:'Stun abuse',stun_poison:'Stun Poison',stun_sleep:'Stun Sleep'}[a]||a);
const newCondition=()=>({min:0,max:6,archetypes:[],clauses:[],mode:'all'});
function conditionHTML(c){
 c=c||newCondition();
 return '<details class="recCondition"><summary>Activation conditions'+(c.archetypes.length||c.clauses.length||c.min||c.max!==6||c.statusPolicy&&c.statusPolicy!=='any'?' · configured':' · any context')+'</summary><div class="recRuleFields"><label>Current lineup minimum<input type="number" min="0" max="6" data-cond="min" value="'+c.min+'"></label><label>Current lineup maximum<input type="number" min="0" max="6" data-cond="max" value="'+c.max+'"></label></div><p class="hint">Archetypes (none selected = all)</p><div class="recChecks">'+E.archetypes.map(a=>'<label class="recCheck"><input type="checkbox" data-archetype-condition="'+a+'" '+(c.archetypes.includes(a)?'checked':'')+'>'+esc(archetypeLabel(a))+'</label>').join('')+'</div><label class="recField">Status strategy compatibility<select data-cond="statusPolicy">'+opts([['any','Any'],['non_sleep','No active Sleep plan'],['sleep_or_none','No active Poison plan'],['sleep','Active Sleep plan only'],['utility_poison','Neither active Poison nor Sleep plan']],c.statusPolicy||'any')+'</select></label><label class="recField">Tag count conditions<select data-cond="mode">'+opts([['all','All conditions (AND)'],['any','Any condition (OR)']],c.mode)+'</select></label>'+c.clauses.map((x,i)=>'<div class="recClause" data-clause="'+i+'"><select aria-label="Condition side" data-clause-field="side">'+opts([['lineup','Lineup'],['opponent','Opponent']],x.side)+'</select><select aria-label="Condition tag" data-clause-field="tag">'+tagOptions(x.tag)+'</select><select aria-label="Condition operator" data-clause-field="op">'+opts([['gte','≥'],['lte','≤']],x.op)+'</select><input aria-label="Tag count" type="number" min="0" max="6" data-clause-field="count" value="'+x.count+'"><button data-delete-clause="'+i+'" aria-label="Remove condition">×</button></div>').join('')+'<button data-add-clause>+ Tag condition</button></details>';
}
function conditionChange(row,item,e){
 const x=e.target,d=x.dataset;
 if(d.cond===undefined&&d.archetypeCondition===undefined&&d.clauseField===undefined)return false;
 const c=item.condition??=newCondition();
 if(d.archetypeCondition!==undefined){const a=d.archetypeCondition;c.archetypes=c.archetypes.filter(v=>v!==a);if(x.checked)c.archetypes.push(a);}
 else if(d.cond!==undefined){if(['mode','statusPolicy'].includes(d.cond))c[d.cond]=x.value;else{const n=Number(x.value);if(!x.value||!Number.isInteger(n)||n<0||n>6||(d.cond==='min'?n>c.max:n<c.min)){x.value=c[d.cond];return true;}c[d.cond]=n;}}
 else{const v=c.clauses[Number(x.closest('[data-clause]').dataset.clause)];if(!v)return true;const f=d.clauseField,n=Number(x.value);if(f==='count'){if(!x.value||!Number.isInteger(n)||n<0||n>6){x.value=v.count;return true;}v.count=n;}else v[f]=x.value;}
 changed();renderSlots();rank();return true;
}
function conditionClick(item,e,render){
 const add=e.target.closest('[data-add-clause]'),del=e.target.closest('[data-delete-clause]');
 if(!add&&!del)return false;
 const c=item.condition??=newCondition();
 if(add){if(c.clauses.length>=12)return true;c.clauses.push({side:'lineup',tag:state.tags[0].id,op:'gte',count:1});}
 else c.clauses.splice(Number(del.dataset.deleteClause),1);
 changed();render();renderSlots();rank();return true;
}
function renderStrategySettings(){
 const p=E.strategyOf(state);
 if(!p)return;
 $('recStrategySettings').innerHTML='<label class="recCheck"><input type="checkbox" data-strategy="roleBalance" '+(p.roleBalance?'checked':'')+'> Weight carry and support skills by squad needs</label><label class="recCheck"><input type="checkbox" data-strategy="stageScaling" '+(p.stageScaling?'checked':'')+'> Apply composition-stage weights</label><table class="recStageTable"><thead><tr><th>Existing characters</th><th>Positive synergy %</th><th>Coverage %</th></tr></thead><tbody>'+p.synergyStage.map((n,i)=>'<tr><td>'+i+'</td><td><input aria-label="Synergy stage '+i+'" data-stage="synergyStage" data-index="'+i+'" type="number" min="0" max="300" value="'+n+'"></td><td><input aria-label="Coverage stage '+i+'" data-stage="coverageStage" data-index="'+i+'" type="number" min="0" max="300" value="'+p.coverageStage[i]+'"></td></tr>').join('')+'</tbody></table><div class="recRuleFields">'+[['horizon','Planning horizon (TU)',100,2400],['spirit','Personal spirit / MP budget',0,20],['activeSlots','Active target slots (all-target skills)',1,6],['conditionalPercent','Conditional skill value (%)',0,100],['triggerPercent','Other event-trigger reliability (%)',0,100],['entryPercent','Reinforcement-entry reliability per use (%)',0,100],['attackProcPercent','Attack-trigger opportunity reliability (%)',0,100],['sleepConflictThresholdPercent','Widespread Poison threshold (% quality; 0 = off)',0,400],['sleepConflictPenalty','Sleep conflict penalty (when inspecting)',0,100],['criticalTargetPercent','Critical HP target availability (%)',0,100],['tuRisk130Percent','Repeatable 130+ TU exposure penalty (%)',0,100],['tuRisk200Percent','Repeatable 200+ TU exposure penalty (%)',0,100],['independentCarryWeight','Independent carry value (points)',0,100],['selfEnablingPercent','Self-enabled carry value (%)',0,100],['poisonRefreshPercent','Poison targets lost per payoff hit (%)',0,100],['stunConversionPercent','Own stun → Time Strike conversion (%)',0,100],['soloConditionPercent','Alone-only ability window (%)',0,100],['balancedStatusCapPercent','Balance blend cap with Poison/Sleep (%)',0,100],['balancedStunCapPercent','Balance blend cap with Stun (%)',0,100],['coreFitRetentionPercent','Preserve core fit minimum (%)',0,100]].map(([k,label,min,max])=>'<label>'+label+'<input data-strategy="'+k+'" type="number" min="'+min+'" max="'+max+'" value="'+p[k]+'"></label>').join('')+'</div><p class="hint">Quality uses targets, casts within a shared TU/spirit budget, reliability and effect magnitude (damage ÷ 4, healing ÷ 50%, stun ÷ 100 TU). Startup TU and finite uses are respected. Sustained Survivor/Killing Spree uses its free repeatable damage rate. Unknown magnitude uses neutral ×1; not an AI simulation. One-use and entry/death abilities have no repeatable TU exposure penalty. Critical HP effects use expected eligible targets. Trigger chance is a separate multiplier; guaranteed effects receive full probability. Independent carry compares unconditional, situational and self-enabled damage plans. Poison persists until lost, Sleep is consumed on damage; Stun has estimated conversion. Setup and payoff share TU/MP. Ally-turn grants reduce carry value. Stage and archetype are fixed while comparing all current candidates. At most two reinforcement entries count; a usable retreat/swap allows three, including a possible second use of its own entry effect. The best allocation is selected by score. Sacrificial openers can accelerate a selected entry, but do not create additional entry slots. Damage scoring discounts SR/R and non-carry SSR investment; status and other support utility retain their normal quality. Polanche Big Bomb is a conditional exception. Swap role priorities and demand targets stay fixed.</p>';
 $('recStrategySettings').innerHTML+='<div class="recRuleFields"><label>Self turn carry bonus (%)<input type="number" min="0" max="100" data-strategy="selfTurnCarryPercent" value="'+p.selfTurnCarryPercent+'"></label><label>Ally turn grant carry penalty (%)<input type="number" min="0" max="100" data-strategy="allyTurnCarryPenaltyPercent" value="'+p.allyTurnCarryPenaltyPercent+'"></label></div><p class="hint">Applies only to carry quality, scaled by skill success chance and quality override. Ally turn grants also retain their separate squad synergy and flat presence bonus.</p>';

}
function rememberOpen(el,attr){return new Set([...el.querySelectorAll('details[open]')].map(d=>d.closest('['+attr+']')?.getAttribute(attr)).filter(Boolean));}
function restoreOpen(el,attr,ids){for(const d of el.querySelectorAll('details.recCondition'))if(ids.has(d.closest('['+attr+']')?.getAttribute(attr)))d.open=true;}
function renderObjectives(){
 const box=$('recObjectives'),open=rememberOpen(box,'data-objective');
 box.innerHTML=(state.objectives||[]).map(o=>'<div class="recRule" data-objective="'+esc(o.id)+'"><div class="recRuleTop"><label class="recCheck"><input aria-label="Enable objective" type="checkbox" data-objective-field="enabled" '+(o.enabled?'checked':'')+'></label><input aria-label="Objective name" maxlength="150" data-objective-field="name" value="'+esc(o.name)+'"><button data-delete-objective aria-label="Delete objective">×</button></div>'+ (o.policy?'<p class="hint">'+esc(({sleep_supply:'Target scales with up to two Dream Hunt users.',sleep_opener:'Best available non-damaging Sleep cast per provider, probability-weighted.',sleep_nuke:'Best single-cast damage, delivery and reliability; only strongest two users count.',sleep_limit:'Penalty per Dream Hunt provider above the target.',poison_targets:'Expected applications over the planning horizon, capped at the target.',stun_payoff:'Second provider only rewarded progressively at 1.2–1.8 repeatable TU quality.'})[o.policy]||'')+'</p>':'')+'<div class="recRuleFields"><label>Coverage tags (select multiple)<select class="recObjectiveTags" multiple size="4" data-objective-field="tags">'+state.tags.map(t=>'<option value="'+esc(t.id)+'" '+(o.tags.includes(t.id)?'selected':'')+'>'+esc(t.name)+'</option>').join('')+'</select></label><label>Tag matching<select data-objective-field="match">'+opts([['any','Any tag on a provider'],['all','All tags on a provider']],o.match)+'</select></label><label>Measure<select data-objective-field="metric">'+opts([['count','Number of providers'],['quality','Skill quality points']],o.metric)+'</select></label><label>Minimum coverage target<input type="number" min="0.1" max="24" step="0.1" data-objective-field="target" value="'+o.target+'"></label>'+('<label>Scale target to lineup tag demand<select data-objective-field="demandTag">'+opts([['','Fixed target'],...state.tags.map(t=>[t.id,t.name])],o.demandTag||'')+'</select></label>'+(o.demandTag?'<label>Demand per provider measured as<select data-objective-field="demandMetric">'+opts([['quality','Skill quality points'],['count','Provider count']],o.demandMetric||'quality')+'</select></label><label>Target per demand unit<input type="number" step="0.05" min="0" max="5" data-objective-field="demandFactor" value="'+(o.demandFactor??1)+'"></label>':'')+'<label>After-target retention (%)<input type="number" step="1" min="0" max="100" data-objective-field="tailPercent" value="'+(o.tailPercent||0)+'"></label>')+'<label>Only while another goal is missing<select data-objective-field="untilCovered" '+(state.objectives.some(x=>x.untilCovered===o.id)?'disabled':'')+'>'+opts([['','Independent objective'],...state.objectives.filter(x=>x.id!==o.id&&!x.untilCovered).map(x=>[x.id,x.name])],o.untilCovered||'')+'</select></label><label>Reward / penalty at full coverage<input type="number" min="-100" max="100" data-objective-field="weight" step="0.1" value="'+o.weight+'"></label></div>'+conditionHTML(o.condition)+'</div>').join('')||'<p class="hint">No objectives defined.</p>';
 restoreOpen(box,'data-objective',open);
}
function flatPresenceMatches(tag){return state.rules.filter(r=>r.a===tag&&E.isFlatPresenceRule(r));}
function renderPresenceStatus(resetWeight=false){
 const select=$('recPresenceTag'),weight=$('recPresenceWeight'),button=$('recPresenceSet'),tag=state.tags.find(t=>t.id===select.value);
 const matches=tag?flatPresenceMatches(tag.id):[];
 if(resetWeight)weight.value=String(matches.length===1?matches[0].weight:5);
 button.disabled=!tag||matches.length>1;
 button.textContent=matches.length===1?'Update priority':'Set priority';
 $('recPresenceStatus').textContent=!tag?'Create a tag first.':matches.length>1?'Multiple flat rules exist for this tag. Edit them individually in Preferences below.':matches.length===1?(matches[0].enabled?'Current priority: ':'Disabled priority: ')+fmt(matches[0].weight)+' points per character. No falloff.':'No flat priority set for '+tag.name+'.';
 $('recPresenceList').innerHTML=state.rules.filter(E.isFlatPresenceRule).map(r=>'<button type="button" class="recPresenceChip '+(r.enabled?color(r.weight):'recMuted')+'" data-presence-tag="'+esc(r.a)+'" title="Edit this priority">'+esc(tagName(r.a))+' '+fmt(r.weight)+(r.enabled?'':' (disabled)')+'</button>').join('');
}
function renderPresence(){
 const el=$('recPresenceTag'),prev=el.value;
 $('recColorDiversityWeight').value=String(state.strategy.colorDiversityWeight??0);
 const sel=state.tags.some(t=>t.id===prev)?prev:state.tags.some(t=>t.id==='endure')?'endure':state.tags[0]?.id||'';
 el.innerHTML=opts([...state.tags].sort((a,b)=>a.name.localeCompare(b.name)).map(t=>[t.id,t.name]),sel);
 el.value=sel;
 renderPresenceStatus(true);
}
function setPresence(){
 const tag=state.tags.find(t=>t.id===$('recPresenceTag').value),input=$('recPresenceWeight'),weight=Number(input.value);
 if(!tag)return;
 if(!input.value.trim()||!Number.isInteger(weight)||weight<-100||weight>100){err('Enter a whole-number flat priority between −100 and +100.');return;}
 const matches=flatPresenceMatches(tag.id);
 if(matches.length>1){err('Multiple flat priorities already exist for this tag. Edit those rules individually.');return;}
 if(matches.length===1){matches[0].weight=weight;matches[0].enabled=true;}
 else{if(state.rules.length>=520){err('Maximum 520 rules.');return;}state.rules.unshift(E.makeFlatPresenceRule(idgen(),tag,weight));}
 err('');changed();renderRules();renderSlots();rank();
}
function renderRules(){
 const open=rememberOpen($('recRules'),'data-rule');
 $('recRules').innerHTML=state.rules.map(r=>{
  const mode=r.repeatMode||'off',individual=r.scope==='individual';
  return '<div class="recRule" data-rule="'+esc(r.id)+'"><div class="recRuleTop"><label class="recCheck" title="Enable rule"><input data-field="enabled" type="checkbox" '+(r.enabled?'checked':'')+' aria-label="Enable rule"></label><input type="text" maxlength="150" data-field="name" value="'+esc(r.name)+'" aria-label="Rule name"><button data-delete-rule aria-label="Remove rule">×</button></div>'+
  '<div class="recRuleFields"><label>'+ (individual?'Character tag':'Tag A / source')+'<select data-field="a">'+tagOptions(r.a)+'</select></label><label '+(individual?'hidden':'')+'>Tag B / recipient<select data-field="b" '+(individual?'disabled':'')+'>'+tagOptions(r.b)+'</select></label><label>Relationship<select data-field="scope">'+opts([['ally','Teammate interactions'],['enemy','Opponent counter (A vs B)'],['individual','Individual character preference']],r.scope)+'</select></label><label>Weight (−100 to +100)<input type="number" data-field="weight" min="-100" max="100" step="1" value="'+r.weight+'"></label></div>'+
  (r.scope==='ally'?'<div class="recRuleFields"><label>Recommendation direction<select data-field="directionMode">'+opts([['both','Both directions'],['candidate_source','Candidate A → lineup B'],['candidate_recipient','Lineup A → candidate B']],r.directionMode||'both')+'</select></label></div>':'')+
  '<div class="recRepeat"><div class="recRuleFields"><label>Diminishing returns<select data-field="repeatMode">'+opts(repeatOptions,mode)+'</select></label><label>Retain per repeat (%)<input type="number" data-field="repeatPercent" min="0" max="100" step="1" value="'+(r.repeatPercent??50)+'" '+(mode==='off'?'disabled':'')+'></label></div><div class="recMuted" data-repeat-preview>'+repeatPreview(r)+'</div></div>'+
  '<div class="recRuleBottom"><span class="recMuted">'+(r.scope==='ally'?'Each distinct A → B assignment; same tag once':individual?'Applies once per character with this tag':'Candidate A against enemy B')+'</span><strong data-rule-weight class="'+color(r.weight)+'">'+fmt(r.weight)+'</strong></div><div class="recRuleFields"><label>Skill quality weighting<select data-field="qualityMode">'+opts([['off','Off — binary tags'],['source','Source capability'],['recipient','Recipient capability'],['both','Both capabilities']],r.qualityMode||'off')+'</select></label><label>Stop once coverage goal is covered<select data-field="stopWhenCovered">'+opts([['','Always eligible'],...state.objectives.map(x=>[x.id,x.name])],r.stopWhenCovered||'')+'</select></label></div>'+conditionHTML(r.condition)+'</div>';
 }).join('')||'<p class="recMuted">No preferences. Add a rule to begin.</p>';
 restoreOpen($('recRules'),'data-rule',open);
 renderPresence();
}
function renderTagPicker(){
 const term=$('recTagSearch').value.trim().toLowerCase();const source=$('recAllCharacters').checked?all:playable;
 const filtered=source.filter(x=>!term||[x.name,x.id].some(v=>v.toLowerCase().includes(term)));
 if(!filtered.some(x=>x.id===tagChar))tagChar=filtered[0]?.id||'';
 $('recTagCharacter').innerHTML=opts(filtered.map(x=>[x.id,x.name+' · '+x.rarity+(x.boss?' · boss':!x.visible?' · hidden':'')]),tagChar);
 renderTagEditor();
}
function renderSkillQuality(c){
 const p=E.strategyOf(state),skills=E.skillsFor(c,state);
 const metrics=[...new Set([...skills.flatMap(s=>[...s.tags,...E.skillCapabilities(s)]),...(E.tagsFor(c,state).has('carry')?['carry']:[])])].filter(t=>!t.startsWith('tu_exposure'));
 const independent=E.independentCarryAssessment(c,scoringState()),kit=E.carryProfile(c,scoringState());
 const paths=independent.routes.map(r=>'<div class="recHit"><span><strong>'+esc(r.payoff)+'</strong><span class="recMuted recPair">'+esc(tagName(r.supplyTag))+' · '+round(r.fundedHits)+' / '+r.potentialHits+' funded target hits · '+r.casts+' planned / '+r.possibleCasts+' available casts · '+r.tu+' TU / '+r.mp+' MP · '+(r.repeatableSupply?'repeatable supply':'limited/event supply')+'</span><span class="recMuted recPair">'+esc(r.setup.map(x=>x.name+' ×'+x.casts).concat(r.passives.map(x=>x.name+' (expected '+round(x.supply)+')')).join(' · ')||'No active setup')+'</span><span class="recMuted recPair">Supply options: '+esc(r.sources.map(x=>x.name+' ('+round(x.supply)+' expected targets/cast'+(x.repeatable?', free repeatable':'')+')').join(' · ')||'event-only')+'</span></span></div>').join('');
 const metricRows=metrics.map(t=>{const a=E.capabilityAssessment(c,t,state);return '<div class="recSkillMetric"><span>'+esc(tagName(t))+'</span><strong>'+ (a.quality==null?'Unknown':round(a.quality)+' quality · '+round(a.opportunities)+' opportunities')+'</strong></div>';}).join('');
 return '<section class="recInvestmentEditor"><h3>Skill quality & delivery</h3><p>Sustained carry quality: <strong>'+round(kit.sustained)+'</strong> · '+esc(kit.role)+'</p><p>Independent sustained quality: '+round(kit.independent)+' · Limited burst quality: '+round(kit.burst)+'</p><p>'+esc(kit.main.map(r=>r.name+' · '+round(r.soloReadiness*100)+'% estimated solo readiness · AI opportunity ×'+round(r.aiFactor)).join(' / ')||'No repeatable high-multiplier main attack')+'</p><p>Finite route research (not carry score): '+round(independent.quality)+' · '+esc(independent.route)+'</p><div class="recSkillMetric"><span>Unconditional / self-starting damage</span><strong>'+round(independent.unconditional)+'</strong></div><div class="recSkillMetric"><span>Own-status enabled damage</span><strong>'+round(independent.selfEnabled)+'</strong></div><div class="recSkillMetric"><span>Situational limited damage</span><strong>'+round(independent.situational)+'</strong></div>'+(independent.situationalSkill?'<p class="hint">'+esc(independent.situationalSkill.name)+' · '+round(independent.situationalSkill.casts)+' expected / '+independent.situationalSkill.possibleCasts+' available casts · '+round(independent.situationalSkill.availablePercent)+'% availability window</p>':'')+(paths?'<details><summary>Self-enabling routes</summary>'+paths+'</details>':'')+'<p class="hint">Editable research assumptions; cached skill definitions stay unchanged. Horizon '+p.horizon+' TU · '+p.spirit+' personal spirit · '+p.activeSlots+' active targets. Zero use limit = uncapped; sustainable = free and uncapped. Opportunities are not guaranteed hits.</p>'+skills.map(s=>{
  const a=E.assessment(s,p),active=s.type==='Active',v=s.original;
  const num=(k,label,min,max,step=1)=>'<label>'+label+'<input type="number" data-skill-field="'+k+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+esc(s[k]??'')+'"></label>';
  return '<details class="recSkill" data-skill="'+esc(s.id)+'"><summary>'+esc(s.name)+' <span class="kitBadge kitSkill">'+esc(E.skillClassLabels[s.classification]||s.type)+'</span>'+(s.overridden?' · Edited':'')+' · '+(a.targetsResolved??'?')+' targets · '+(active?s.tu??'?':'event')+(active?' TU':'')+'</summary><p>'+esc(s.description)+'</p>'+(s.nominalTags?.some(t=>!s.tags.includes(t))?'<p class="hint">Unreliable application (below 50%): excluded from coverage, not removed from the cached skill.</p>':'')+'<div class="recChips">'+[...E.skillCapabilities(s)].map(t=>'<span class="recChip">'+esc(tagName(t))+'</span>').join('')+'</div><p class="hint">Cached: '+esc(v.targets??'unknown')+' targets · '+esc(v.tu??'n/a')+' TU · '+v.spirit+' spirit · '+(v.useLimit||'uncapped')+' use cap. Resource-limited casts: '+(Number.isFinite(a.resourceCasts)?a.resourceCasts:'Unlimited')+' · Horizon casts: '+a.casts+' · Expected reliability: '+round(a.probability*100)+'% · Estimated opportunities: '+(a.opportunities==null?'unknown':round(a.opportunities))+' · Weighted: '+(a.qualityOpportunities==null?'unknown':round(a.qualityOpportunities))+(a.procEstimate?' · Estimated recurrent proc on '+esc(s.trigger==='attack'?'selectable attack opportunity':'incoming attack opportunity'):'')+(a.tuRisk?' · '+esc(a.tuRisk):'')+' · Damage multiplier: '+(s.damageMultiplier==null?'unknown (neutral)':round(s.damageMultiplier)+'×')+(s.damageMultiplierHigh!=null?' (up to '+round(s.damageMultiplierHigh)+'×)':'')+' · Heal: '+(s.healPercent==null?'unknown':round(s.healPercent)+'%')+' · Stun: '+(s.stunTU==null?'unknown':s.stunTU+' TU')+' · AI priority: '+esc(s.aiPriority??'unknown')+' · Unlock: '+s.unlockTU+' TU · Targeting: '+esc(v.rawTargeting||'unknown')+' · Damage: '+esc(v.rawDamageType||'unknown')+'</p><div class="recRuleFields"><label>Targets<select data-skill-field="targets">'+opts([['','Unknown / cached'],['all','All active'],...Array.from({length:6},(_,i)=>[String(i+1),String(i+1)])],String(s.targets??''))+'</select></label><label>Targeting mode<select data-skill-field="targetMode">'+opts([['selective','Selectable enemy target(s)'],['all_enemies','All enemies (unavoidable)'],['forced','Forced / random enemy selection'],['non_enemy','Ally / self'],['unknown','Unknown']],s.targetMode||'unknown')+'</select></label><label>Damage type<select data-skill-field="damageKind">'+opts([['damage','Deals damage'],['no_damage','No damage'],['unknown','Unknown']],s.damageKind||'unknown')+'</select></label>'+(active?num('tu','TU cost',10,1000)+num('spirit','Spirit / MP cost',0,20)+num('useLimit','Use limit (0 = uncapped)',0,30):'')+num('damageMultiplier','Damage multiplier (blank = cached)',0,100,.01)+num('healPercent','Heal % of max HP (blank = cached)',0,300,.01)+num('stunTU','Stun duration TU (blank = cached)',0,1000)+num('unlockTU','Minimum elapsed TU (blank = cached)',0,2400)+num('chance','Application reliability %',0,100)+num('qualityPercent','Relative skill quality %',0,300)+'<label class="recCheck"><input type="checkbox" data-skill-field="conditional" '+(s.conditional?'checked':'')+'> Conditional skill</label></div><label class="recField">Research note<input data-skill-field="note" maxlength="500" value="'+esc(s.note||'')+'"></label><button data-reset-skill>Restore cached skill</button></details>';
 }).join('')+'<details><summary>Aggregated capability estimates</summary>'+metricRows+'</details></section>';
}
function renderTagEditor(){
 const c=C[tagChar];if(!c){$('recTagEditor').innerHTML='<p class="hint">No matching character.</p>';return;}
 const o=state.overrides[c.id]||{add:[],remove:[]};const current=E.tagsFor(c,state);
 const uniques=P.skillsFor(c.id,window.ParanoizeEmbedded.gameData,window.ParanoizeEncyclopediaData,window.ParanoizeSkillIntelligence).filter(x=>x.type==='Unique');
 const uniqueEvidence=uniques.map(x=>'<div class="recInvestmentEvidence"><strong>'+esc(x.name)+'</strong><p>'+esc((x.firstAwakening!=null?'Awakening '+x.firstAwakening+': ':'')+x.description)+'</p>'+(x.lastAwakening!=null&&x.lastDescription?'<p>'+esc('Awakening '+x.lastAwakening+': '+x.lastDescription)+'</p>':'')+'</div>').join('');
 const classifications='<section class="recInvestmentEditor"><h3>Investment classification</h3><p class="hint">Manually curated research tags. Low gear/level investment and full awakening are separate decisions; unclassified has no effect.</p>'+E.investmentGroups.map((g,i)=>'<label>'+esc(g.label)+'<select data-investment-group="'+i+'">'+opts([['','Unclassified'],...g.ids.map(id=>[id,tagName(id)])],g.ids.find(id=>current.has(id))||'')+'</select></label>').join('')+'<details><summary>Unique skill evidence (first / full awakening)</summary>'+(uniqueEvidence||'<p class="hint">No unique skill in the available reference.</p>')+'</details></section>';

 $('recTagEditor').innerHTML='<div class="recTagEditorTitle">'+pic(c.id)+'<div><strong>'+esc(c.name)+'</strong><div class="kitBadges">'+roleBadges(c.id,scoringState())+'</div><div class="recMuted">'+esc(c.rarity)+' · '+esc(element(c.element))+'</div></div></div><p class="hint">Research shows intrinsic skills at the selected budget’s maximum. The lineup and recommendations show the actual allocation. Auto = use skill evidence; Add = force tag; Remove = suppress tag.</p><div class="recChips">'+chipHTML(c.id)+'</div>'+classifications+renderSkillQuality(c)+['role','mechanic','investment'].map(kind=>'<h3>'+ (kind==='role'?'Frontend roles':kind==='mechanic'?'Backend mechanics & custom tags':'Custom investment tags')+'</h3>'+state.tags.filter(t=>t.kind===kind&&!E.investmentIds.includes(t.id)).map(t=>{
 const evidence=c.evidence[t.id]||[],mode=o.add.includes(t.id)?'add':o.remove.includes(t.id)?'remove':'auto';
 return '<div class="recTagRow"><div><strong>'+esc(t.name)+'</strong><small>'+ (current.has(t.id)?'Assigned':'Not assigned')+' · '+(mode==='auto'?'Automatic':mode==='add'?'Manual add':'Manual removal')+'</small>'+(evidence.length?'<details class="recTagEvidence"><summary>'+evidence.length+' source skill(s)</summary>'+evidence.map(e=>'<p><strong>'+esc(e.name)+' · '+esc(e.type)+(e.level>1?' · unlock Lv.'+e.level:'')+'</strong>'+esc(e.description||'No localized description')+'</p>').join('')+'</details>':'')+'</div><select data-override="'+esc(t.id)+'" aria-label="'+esc(t.name)+' override">'+opts([['auto','Auto'],['add','Add'],['remove','Remove']],mode)+'</select></div>';
 }).join('')).join('')+'<button id="recResetCharacter">Reset character overrides</button>';
}
function renderDefinitions(){
 $('recDefinitions').innerHTML=state.tags.map(t=>'<div class="recDef" data-definition="'+esc(t.id)+'"><input type="text" value="'+esc(t.name)+'" maxlength="150" data-def="name" aria-label="Tag name"><select data-def="kind" aria-label="Tag category" '+(E.reservedIds.includes(t.id)?'disabled':'')+'>'+opts([['role','Role'],['mechanic','Mechanic'],['investment','Investment']],t.kind)+'</select><button data-delete-tag aria-label="Delete tag" '+(E.reservedIds.includes(t.id)?'disabled title="Built-in classification"':'')+'>×</button></div>').join('');
}
function renderPresets(){
 for(const [kind,k,el] of [['tags','tagPresets','recTagPreset'],['rules','rulePresets','recRulePreset']]){
  const val=$(el).value;$(el).innerHTML=opts([['','Select a preset…'],...state[k].map(p=>[p.id,p.name])],state[k].some(p=>p.id===val)?val:'');
 }
}
function refresh(allControls=true){
 renderSlots();renderFilter();rank();
 if(allControls){renderRules();renderObjectives();renderStrategySettings();renderTagPicker();renderDefinitions();renderPresets();}
}
function touchAndRefresh(allControls=true){changed();refresh(allControls);}
function tab(which){
 const tags=which==='tags';$('recTagsPanel').hidden=!tags;$('recRulesPanel').hidden=tags;$('recTagsTab').setAttribute('aria-selected',String(tags));$('recRulesTab').setAttribute('aria-selected',String(!tags));
}
function openPicker(key,i){
 picker={key,i};$('recPickerTitle').textContent=key==='squad'?'Select a teammate':'Select an opponent';
 $('recPickerSearch').value='';$('recPicker').hidden=false;renderPicker();$('recPickerSearch').focus();
}
function renderPicker(){
 if(!picker)return;const {key}=picker,search=$('recPickerSearch').value.toLowerCase().trim();
 const pool=key==='opponents'?all.filter(c=>c.visible||c.boss):playable;
 const order={SSR:0,SR:1,R:2,N:3};
 $('recPickerList').innerHTML=pool.filter(c=>!state[key].includes(c.id)&&(!search||[c.name,c.id].some(s=>s.toLowerCase().includes(search)))).sort((a,b)=>(order[a.rarity]??4)-(order[b.rarity]??4)||a.name.localeCompare(b.name)||a.id.localeCompare(b.id)).map(c=>'<button class="recPickCard" data-element="'+esc(element(c.element).toLowerCase())+'" data-pick="'+esc(c.id)+'" aria-label="'+esc(c.name+' · '+c.rarity+' · '+element(c.element))+'" title="'+esc(c.rarity+' · '+element(c.element))+'"><span class="recPickPortrait">'+pic(c.id)+'<span class="recPickRarity" data-rarity="'+esc(c.rarity)+'">'+esc(c.rarity||'?')+'</span></span><strong>'+esc(c.name)+'</strong></button>').join('')||'<p class="hint">No matches.</p>';
}
function closePicker(){picker=null;$('recPicker').hidden=true;}
function referencedTags(d){return new Set([...d.rules.flatMap(r=>[r.a,r.b,...(r.condition?.clauses||[]).map(c=>c.tag)]),...(d.objectives||[]).flatMap(o=>[...o.tags,...(o.demandTag?[o.demandTag]:[]),...o.condition.clauses.map(c=>c.tag)])]);}
function sectionData(kind){return kind==='tags'?clone({tags:state.tags,overrides:state.overrides,includeUnique:state.includeUnique,awakeningBudget:E.awakeningBudget(state),skillOverrides:state.skillOverrides||{}}):clone({rules:state.rules,strategy:state.strategy,objectives:state.objectives});}
function exportSection(kind){const payload={schemaVersion:10,kind:'paranoize-recommender-'+kind,...sectionData(kind)};const u=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)+'\n'],{type:'application/json'}));const a=document.createElement('a');a.href=u;a.download='Paranoize-Recommender-'+kind+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1000);}
$('recExplanationView').onchange=e=>setExplanationView(e.target.value);setExplanationView($('recExplanationView').value);
const legacyArchetypeScopes=[["rules","starter-6",{"a":"poison","b":"poison_eater","scope":"ally"},["balanced","poison","stun"],["balanced","poison","stun","stun_poison"]],["rules","starter-7",{"a":"poison","b":"endure","scope":"enemy"},["balanced","poison","stun"],["balanced","poison","stun","stun_poison"]],["rules","strategy-sleep-poison",{"a":"poison","b":"poison","scope":"individual"},["sleep"],["sleep","stun_sleep"]],["objectives","cov-poison",{"tags":["poison"]},["balanced","poison","stun"],["balanced","poison","stun","stun_poison"]],["objectives","cov-poison-enemy",{"tags":["poison"]},["balanced","poison","stun"],["balanced","poison","stun","stun_poison"]],["objectives","cov-sleep",{"tags":["sleep"]},["sleep"],["sleep","stun_sleep"]],["objectives","cov-poison-burst-dps",{"tags":["poison_eater_limited"]},["poison"],["poison","stun_poison"]],["objectives","cov-poison-sustained-dps",{"tags":["poison_eater_repeatable"]},["poison"],["poison","stun_poison"]],["objectives","cov-sleep-burst",{"tags":["sleep_burst"]},["sleep"],["sleep","stun_sleep"]],["objectives","cov-sleep-sustained",{"tags":["sleep_repeatable"]},["sleep"],["sleep","stun_sleep"]],["objectives","cov-dream-burst",{"tags":["dream_hunt_burst"]},["sleep"],["sleep","stun_sleep"]],["objectives","cov-dream-sustained",{"tags":["dream_hunt_repeatable"]},["sleep"],["sleep","stun_sleep"]],["objectives","cov-stun-burst",{"tags":["stun_burst"]},["stun"],["stun","stun_poison","stun_sleep"]],["objectives","cov-stun-sustained",{"tags":["stun_repeatable"]},["stun"],["stun","stun_poison","stun_sleep"]],["objectives","cov-time-burst",{"tags":["time_strike_burst"]},["stun"],["stun","stun_poison","stun_sleep"]],["objectives","cov-time-sustained",{"tags":["time_strike_repeatable"]},["stun"],["stun","stun_poison","stun_sleep"]],["objectives","cov-poison-burst-core",{"tags":["poison_burst"]},["poison"],["poison","stun_poison"]],["objectives","cov-poison-sustain-core",{"tags":["poison_repeatable"]},["poison"],["poison","stun_poison"]]];
async function loadSection(kind,data){
 if(validating||busy)return;
 validating=true;const before=mutation;err('');
 try{
  const next=clone(state);
  let retained=[];
  if(kind==='tags'){
   if(!Array.isArray(data.tags)||!data.overrides||typeof data.includeUnique!=='boolean')throw Error('Invalid tag configuration.');
   next.tags=clone(data.tags);next.overrides=clone(data.overrides);next.includeUnique=data.includeUnique;next.awakeningBudget=data.awakeningBudget??state.awakeningBudget??6;next.skillOverrides=clone(data.skillOverrides||{});
   const needed=referencedTags(next);const present=new Set(next.tags.map(t=>t.id));
   retained=state.tags.filter(t=>needed.has(t.id)&&!present.has(t.id));next.tags.push(...clone(retained));
   const presentNow=new Set(next.tags.map(t=>t.id));
   // Restore absent built-in definitions in old tag exports, not judgments.
   next.tags.push(...clone(state.tags.filter(t=>E.reservedIds.includes(t.id)&&!presentNow.has(t.id))));
  }else{
   if(!Array.isArray(data.rules))throw Error('Invalid preference configuration.');
   next.rules=E.normalizeRules(clone(data.rules));
   if(data.strategy&&data.objectives){next.strategy=E.strategyOf({strategy:clone(data.strategy)});next.objectives=clone(data.objectives);}
   else for(const r of next.rules){if(['starter-1','starter-2','starter-9','starter-12','starter-13'].includes(r.id)&&r.repeatMode==='off'){const d=state.rulePresets.find(p=>p.id==='research-auto')?.data.rules.find(x=>x.id===r.id);if(d&&d.a===r.a&&d.b===r.b&&d.scope===r.scope){r.repeatMode='rule';r.repeatPercent=50;}}}
   const have=new Set(state.tags.map(t=>t.id)),missing=[...referencedTags(next)].filter(t=>!have.has(t));
   if(missing.length)throw Error('Missing tag definitions: '+missing.join(', ')+'. Restore the required tags first.');
  }
  await api('/api/recommender/validate',next);
  if(before!==mutation)throw Error('Workspace changed during preset loading. Please retry.');
  state=next;touchAndRefresh();status(retained.length?'Loaded · retained '+retained.length+' tags needed by current rules · unsaved':'Loaded · unsaved changes');
 }catch(e){err(e.message);}finally{validating=false;}
}
async function presetAction(kind,action){
 const k=kind==='tags'?'tagPresets':'rulePresets',el=kind==='tags'?'recTagPreset':'recRulePreset';
 const p=state[k].find(p=>p.id===$(el).value);
 if(action==='save'){
  const label=prompt('Name this '+(kind==='tags'?'tag':'preference')+' preset:',p?.name||'');if(!label?.trim())return;
  if(label.trim().length>150){err('Preset name is too long.');return;}
  const old=state[k].find(p=>p.name===label.trim());if(old&&!confirm('Replace preset "'+old.name+'"?'))return;
  if(!old&&state[k].length>=50){err('Maximum 50 presets of each kind.');return;}
  const record={id:old?.id||idgen(),name:label.trim(),data:sectionData(kind)};
  if(old)state[k][state[k].indexOf(old)]=record;else state[k].push(record);
  changed();renderPresets();$(el).value=record.id;await save();
 }else if(action==='load'){if(!p){err('Choose a preset first.');return;}if(confirm('Replace active '+kind+' with "'+p.name+'"? Other settings are preserved.'))await loadSection(kind,p.data);}
 else if(action==='delete'){if(!p){err('Choose a preset first.');return;}if(confirm('Delete saved preset "'+p.name+'"?')){state[k]=state[k].filter(x=>x!==p);changed();renderPresets();await save();}}
 else if(action==='export')exportSection(kind);
}
async function loadFormations(){
 try{const w=await api('/api/workspace');
  for(const t of w.teams||[]){for(const [i,slots] of [t.slots,...(t.extraSquads||[])].entries())formations.push({label:t.name+' · Squad '+(i+1),slots:slots.map(x=>x?.monsterId||null)});}
  for(const p of w.profiles||[]){for(const q of p.pages||[])if(Array.isArray(q.slots))formations.push({label:p.name+' · '+(q.label||'Squad '+q.squad),slots:q.slots.map(x=>typeof x==='string'?x:x?.monsterId||null)});}
  $('recFormation').innerHTML=opts([['','Choose a saved formation…'],...formations.map((f,i)=>[String(i),f.label])],'');
 }catch(e){$('recFormation').innerHTML='<option value="">Saved formation list unavailable</option>';}
}
function bind(){
 renderVIP();$('recExcludeVIP').onchange=e=>{planning.excludeVIP=e.target.checked;savePlanning();limit=30;rank();};
 $('recSquad').addEventListener('change',e=>{const id=e.target.dataset.planRole||e.target.dataset.planTier;if(!id||!state.squad.includes(id))return;const key=e.target.dataset.planRole?'role':'tier',valid=key==='role'?planRoles:planTiers;if(!valid.some(([v])=>v===e.target.value))return;(planning.characters[id]??={})[key]=e.target.value;savePlanning();mutation++;renderSlots();rank();});

 bindPreviews();
 $('recSave').onclick=save;$('recRulesTab').onclick=()=>tab('rules');$('recTagsTab').onclick=()=>tab('tags');
 $('recCoreControls').onchange=e=>{if(e.target.id==='recCoreMode'){ensureCore().mode=e.target.value;touchAndRefresh(false);}};
 $('recCoreControls').onclick=e=>{if(e.target.id==='recCoreReset'){const c=ensureCore();c.origin=c.anchor.slice();touchAndRefresh(false);}};
 $('recClearSquad').onclick=()=>{state.squad.fill(null);state.core={mode:ensureCore().mode,anchor:[],locked:[]};touchAndRefresh(false);};$('recClearOpponents').onclick=()=>{state.opponents.fill(null);touchAndRefresh(false);};
 $('recMainBudget').onchange=e=>{state.strategy.mainBudget=Number(e.target.value);changed();renderSlots();rank();};
 $('recUnique').onchange=e=>{state.includeUnique=e.target.value!=='off';state.awakeningBudget=state.includeUnique?Number(e.target.value):0;changed();renderSlots();rank();renderTagEditor();};
 $('recShowInactive').onchange=renderSlots;
 $('recArchetype').onchange=e=>{state.strategy.archetype=e.target.value;changed();renderSlots();rank();};
 $('recBlendControls').onchange=e=>{const x=e.target,d=x.dataset,p=state.strategy;if(d.blend==='archetypeMin')p.archetypeMin=Number(x.value);else if(d.blend==='blendMode')p.blendMode=x.value;else if(d.blendWeight||d.blend==='blendThreshold'){const n=Number(x.value);if(!x.value||!Number.isInteger(n)||n<0||n>100){renderSlots();return;}if(d.blendWeight)p.blendWeights[d.blendWeight]=n;else p.blendThreshold=n;}else return;changed();renderSlots();rank();};
 $('recStrategySettings').onchange=e=>{const x=e.target,d=x.dataset;if(d.strategy===undefined&&d.stage===undefined)return;const p=state.strategy,k=d.strategy||d.stage,index=Number(d.index),v=x.type==='checkbox'?x.checked:Number(x.value);if(x.type!=='checkbox'&&(!x.value||!Number.isInteger(v)||v<Number(x.min)||v>Number(x.max))){x.value=d.stage?p[k][index]:p[k];return;}if(d.stage)p[k][index]=v;else p[k]=v;changed();renderSlots();rank();renderTagEditor();};
 $('recAddObjective').onclick=()=>{if(state.objectives.length>=110)return;state.objectives.push({id:idgen(),name:'New coverage objective',tags:[state.tags[0].id],target:1,weight:5,enabled:true,metric:'count',match:'any',condition:newCondition()});changed();renderObjectives();renderRules();renderSlots();rank();};
 $('recObjectives').onchange=e=>{const row=e.target.closest('[data-objective]');if(!row)return;const o=state.objectives.find(x=>x.id===row.dataset.objective);if(conditionChange(row,o,e))return;const f=e.target.dataset.objectiveField;if(!f)return;const x=e.target;let v=f==='enabled'?x.checked:f==='tags'?[...x.selectedOptions].map(t=>t.value):['target','weight','demandFactor','tailPercent'].includes(f)?Number(x.value):x.value;if((f==='tags'&&(!v.length||v.length>12))||(f==='name'&&!v.trim())||(['target','weight','demandFactor','tailPercent'].includes(f)&&(!x.value||!Number.isFinite(v)||v<Number(x.min)||v>Number(x.max)))){renderObjectives();return;}if(f==='untilCovered'&&v&&(!state.objectives.some(q=>q.id===v&&q!==o&&!q.untilCovered)||state.objectives.some(q=>q.untilCovered===o.id))){renderObjectives();return;}if(['demandTag','untilCovered'].includes(f)&&!v)delete o[f];else o[f]=v;if(f==='demandTag'&&!v){delete o.demandFactor;delete o.demandMetric;}if(['metric','untilCovered','name','demandTag'].includes(f))renderObjectives();if(f==='name')renderRules();changed();renderSlots();rank();};
 $('recObjectives').onclick=e=>{const row=e.target.closest('[data-objective]');if(!row)return;const o=state.objectives.find(x=>x.id===row.dataset.objective);if(conditionClick(o,e,renderObjectives))return;if(e.target.closest('[data-delete-objective]')&&confirm('Delete this objective?'+((state.objectives.some(x=>x.untilCovered===o.id)||state.rules.some(x=>x.stopWhenCovered===o.id))?' Linked helpers and preference rules will become independent.':''))){state.objectives=state.objectives.filter(x=>x!==o);for(const q of state.objectives)if(q.untilCovered===o.id)delete q.untilCovered;for(const r of state.rules)if(r.stopWhenCovered===o.id)delete r.stopWhenCovered;changed();renderObjectives();renderRules();renderSlots();rank();}};
 $('recFormation').onchange=()=>{$('recLoadFormation').disabled=!$('recFormation').value;};
 $('recLoadFormation').onclick=()=>{const f=formations[Number($('recFormation').value)];if(!f)return;if(state.squad.some(Boolean)&&!confirm('Replace the recommendation lineup? Original saved formation is unchanged.'))return;const seen=new Set();state.squad=Array.from({length:6},(_,i)=>{const id=f.slots[i];if(!C[id]||C[id].boss||!C[id].visible||seen.has(id))return null;seen.add(id);return id;});state.core={mode:ensureCore().mode,anchor:[],locked:[]};touchAndRefresh(false);};
 for(const id of ['recSquad','recOpponents'])$(id).onclick=e=>{const x=e.target.closest('[data-remove],[data-slot],[data-lock]');if(!x)return;if(x.dataset.lock!==undefined){const c=ensureCore(),id=state.squad[Number(x.dataset.lock)];if(c.locked.includes(id))c.locked=c.locked.filter(a=>a!==id);else c.locked.push(id);touchAndRefresh(false);return;}const [k,i]=(x.dataset.remove||x.dataset.slot).split(':');if(x.dataset.remove){if(k==='squad'&&ensureCore().locked.includes(state[k][Number(i)])&&!confirm('Remove this locked character?'))return;if(k==='squad'&&state.core?.origin?.includes(state[k][Number(i)]))state.core.origin=[];state[k][Number(i)]=null;touchAndRefresh(false);}else openPicker(k,Number(i));};
 $('recPickerClose').onclick=closePicker;$('recPickerSearch').oninput=renderPicker;$('recPicker').onclick=e=>{if(e.target===$('recPicker'))closePicker();};
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&picker)closePicker();});
 $('recPickerList').onclick=e=>{const b=e.target.closest('[data-pick]');if(!b||!picker)return;state[picker.key][picker.i]=b.dataset.pick;closePicker();touchAndRefresh(false);};
 for(const id of ['recSearch','recElement','recTagFilter','recInvestmentFilter0','recInvestmentFilter1','recInvestmentFilter2','recShowConflicts','recSwapSlot'])$(id).addEventListener(id==='recSearch'?'input':'change',()=>{limit=30;rank();});
 document.querySelector('.recRarity').onchange=()=>{limit=30;rank();};
 $('recMore').onclick=()=>{limit+=30;rank();};
 $('recUndoSwap').onclick=()=>{if(!lastSwap||!state.squad.every((id,i)=>id===lastSwap.after[i]))return;state.squad=lastSwap.before.slice();state.core=lastSwap.beforeCore;lastSwap=null;$('recSwapSlot').value='';limit=30;touchAndRefresh(false);};
 $('recRank').onclick=e=>{const b=e.target.closest('[data-add],[data-inspect],[data-swap]');if(!b)return;
 if(b.dataset.swap){const r=swapCache?.result.rows.find(x=>x.slot+':'+x.id===b.dataset.swap);if(!r||!state.squad.every(Boolean)||state.squad[r.slot]!==r.outgoing||state.squad.includes(r.id)||!(r.delta>E.SWAP_EPSILON))return;
  if(r.incompatible&&!confirm('This swap creates a new Sleep/Poison conflict. Apply for research anyway?'))return;
  const before=state.squad.slice(),beforeCore=clone(ensureCore());state.squad[r.slot]=r.id;state.core.anchor=state.squad.slice(0,3);lastSwap={before,beforeCore,after:state.squad.slice(),outgoing:r.outgoing,incoming:r.id,delta:r.delta};$('recSwapSlot').value='';limit=30;touchAndRefresh(false);return;
 }
 if(b.dataset.add){const i=state.squad.indexOf(null);if(i!==-1&&!state.squad.includes(b.dataset.add)){state.squad[i]=b.dataset.add;touchAndRefresh(false);}}else{tagChar=b.dataset.inspect;$('recTagSearch').value='';renderTagPicker();tab('tags');$('recTagsPanel').scrollIntoView({block:'nearest',behavior:'smooth'});}};
 $('recTagSearch').oninput=renderTagPicker;$('recAllCharacters').onchange=renderTagPicker;$('recTagCharacter').onchange=e=>{tagChar=e.target.value;renderTagEditor();};
 $('recTagEditor').onchange=e=>{const x=e.target,f=x.dataset.skillField;
 if(f!==undefined){const key=x.closest('[data-skill]').dataset.skill,skill=E.skillsFor(C[tagChar],state).find(s=>s.id===key);if(!skill)return;const magnitude=['damageMultiplier','healPercent','stunTU','unlockTU'].includes(f),decimal=['damageMultiplier','healPercent'].includes(f);let v=magnitude&&!x.value?skill.original[f]:f==='conditional'?x.checked:['note','targetMode','damageKind'].includes(f)?x.value:f==='targets'?(x.value==='all'?'all':x.value?Number(x.value):skill.original.targets):Number(x.value);if(!['conditional','note','targets','targetMode','damageKind'].includes(f)&&!(magnitude&&!x.value)&&(!x.value||!(decimal?Number.isFinite(v):Number.isInteger(v))||v<Number(x.min)||v>Number(x.max))){x.value=skill[f]??'';return;}const rows=(state.skillOverrides[tagChar]??={}),over=(rows[key]??={});if(v===skill.original[f]||v==null||f==='note'&&!v)delete over[f];else over[f]=v;if(!Object.keys(over).length)delete rows[key];if(!Object.keys(rows).length)delete state.skillOverrides[tagChar];changed();renderTagEditor();for(const d of $('recTagEditor').querySelectorAll('[data-skill]'))if(d.dataset.skill===key)d.open=true;renderSlots();rank();return;}
 const group=e.target.dataset.investmentGroup;
 if(group!==undefined){const ids=E.investmentGroups[Number(group)].ids,o=state.overrides[tagChar]||{add:[],remove:[]};o.add=o.add.filter(id=>!ids.includes(id));o.remove=o.remove.filter(id=>!ids.includes(id));if(ids.includes(e.target.value))o.add.push(e.target.value);if(o.add.length||o.remove.length)state.overrides[tagChar]=o;else delete state.overrides[tagChar];changed();renderTagEditor();renderSlots();rank();return;}
 const tag=e.target.dataset.override;if(!tag)return;const o=state.overrides[tagChar]||{add:[],remove:[]};o.add=o.add.filter(x=>x!==tag);o.remove=o.remove.filter(x=>x!==tag);if(e.target.value!=='auto')o[e.target.value].push(tag);if(o.add.length||o.remove.length)state.overrides[tagChar]=o;else delete state.overrides[tagChar];changed();renderTagEditor();renderSlots();rank();};
 $('recTagEditor').onclick=e=>{if(e.target.closest?.('[data-reset-skill]')){const key=e.target.closest('[data-skill]').dataset.skill;delete state.skillOverrides[tagChar]?.[key];if(!Object.keys(state.skillOverrides[tagChar]||{}).length)delete state.skillOverrides[tagChar];changed();renderTagEditor();renderSlots();rank();return;}if(e.target.id==='recResetCharacter'){delete state.overrides[tagChar];changed();renderTagEditor();renderSlots();rank();}};
 $('recPresenceTag').onchange=()=>renderPresenceStatus(true);
 $('recPresenceSet').onclick=setPresence;
 $('recColorDiversityWeight').onchange=e=>{const x=e.target,n=Number(x.value);if(!x.value.trim()||!Number.isInteger(n)||n<0||n>20){x.value=String(state.strategy.colorDiversityWeight);return;}state.strategy.colorDiversityWeight=n;changed();renderSlots();rank();};
 $('recPresenceList').onclick=e=>{const tag=e.target.closest('[data-presence-tag]')?.dataset.presenceTag;if(tag){$('recPresenceTag').value=tag;renderPresenceStatus(true);}};
 $('recAddRule').onclick=()=>{if(!state.tags.length){err('Create a tag first.');return;}if(state.rules.length>=520){err('Maximum 520 rules.');return;}state.rules.push({id:idgen(),name:'New preference',a:state.tags[0].id,b:state.tags[1]?.id||state.tags[0].id,scope:'ally',weight:1,enabled:true,repeatMode:'off',repeatPercent:50,qualityMode:'off',condition:newCondition()});changed();renderRules();renderSlots();rank();};
 $('recRules').oninput=e=>{
  const f=e.target.dataset.field;if(!['weight','repeatPercent'].includes(f))return;
  const row=e.target.closest('[data-rule]'),r=state.rules.find(r=>r.id===row.dataset.rule);
  if(!e.target.value||!e.target.validity.valid)return;const n=Number(e.target.value);
  if(!Number.isInteger(n)||(f==='weight'?n<-100||n>100:n<0||n>100))return;
  r[f]=n;changed();const v=row.querySelector('[data-rule-weight]');v.textContent=fmt(r.weight);v.className=color(r.weight);
  row.querySelector('[data-repeat-preview]').textContent=repeatPreview(r);renderPresenceStatus(true);renderSlots();rank();
 };
 $('recRules').onchange=e=>{
  const row=e.target.closest('[data-rule]');if(!row)return;const r=state.rules.find(r=>r.id===row.dataset.rule);if(conditionChange(row,r,e)){renderPresenceStatus(true);return;}const f=e.target.dataset.field;if(!f)return;
  if(f==='weight'||f==='repeatPercent'){e.target.value=r[f]??50;return;}
  const v=f==='enabled'?e.target.checked:e.target.value;if(f==='name'&&!v.trim()){e.target.value=r.name;return;}
  if(f==='stopWhenCovered'&&v&&!state.objectives.some(o=>o.id===v)){renderRules();return;}
  if(f==='stopWhenCovered'&&!v)delete r[f];else r[f]=v;if(r.scope==='individual')r.b=r.a;if(r.scope!=='ally')delete r.directionMode;
  r.repeatMode??='off';r.repeatPercent??=50;
  changed();if(['scope','repeatMode','a','b'].includes(f))renderRules();else renderPresenceStatus(true);renderSlots();rank();
 };
 $('recRules').onclick=e=>{const row=e.target.closest('[data-rule]');if(!row)return;const id=row.dataset.rule,r=state.rules.find(x=>x.id===id);if(conditionClick(r,e,renderRules))return;if(!e.target.closest('[data-delete-rule]'))return;if(confirm('Delete this preference?')){state.rules=state.rules.filter(r=>r.id!==id);changed();renderRules();renderSlots();rank();}};
 $('recAddTag').onclick=()=>{if(state.tags.length>=370){err('Maximum 370 tags.');return;}const name=prompt('Name of new tag:');if(!name?.trim()||name.length>150)return;state.tags.push({id:idgen(),name:name.trim(),kind:'mechanic'});touchAndRefresh();};
 $('recDefinitions').onchange=e=>{const f=e.target.dataset.def;if(!f)return;const t=state.tags.find(t=>t.id===e.target.closest('[data-definition]').dataset.definition);if(f==='name'&&!e.target.value.trim()){e.target.value=t.name;return;}t[f]=e.target.value;touchAndRefresh();};
 $('recDefinitions').onclick=e=>{if(!e.target.closest('[data-delete-tag]'))return;const id=e.target.closest('[data-definition]').dataset.definition;if(E.reservedIds.includes(id))return;if(referencedTags(state).has(id)){err('This tag is referenced by a rule or objective. Edit that item first.');return;}if(!confirm('Delete this tag and its active overrides? Saved presets remain unchanged.'))return;state.tags=state.tags.filter(t=>t.id!==id);for(const o of Object.values(state.overrides)){o.add=o.add.filter(t=>t!==id);o.remove=o.remove.filter(t=>t!==id);}touchAndRefresh();};
 document.querySelectorAll('[data-preset]').forEach(box=>box.onclick=e=>{const action=e.target.closest('[data-preset-action]')?.dataset.presetAction;if(action)presetAction(box.dataset.preset,action);});
 window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue='';}});
}
(async()=>{try{state=await api('/api/recommender');state.strategy=E.strategyOf(state);ensureCore();state.rules=E.normalizeRules(state.rules);bind();refresh();$('recWorkspace').hidden=false;$('recSave').disabled=false;status('Saved locally · revision '+state.revision);loadFormations();}catch(e){err('Unable to initialize recommender: '+e.message);status('Unavailable');}})();
})();
