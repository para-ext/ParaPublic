/* Paranoize Lab v0.5 — read-only encyclopedia backed by extracted game data and English localization.
 * No save API calls. It does not require a character build or change the power engine.
 */
(async()=>{
'use strict';
await window.ParanoizeDataReady;
const db=window.ParanoizeEmbedded?.gameData;
const tr=window.ParanoizeLocalization||{items:{},characters:{}};
const assets=window.ParanoizeArt||{icons:{},full:{}};
const reference=window.ParanoizeEncyclopediaData;
const sections=window.ParanoizeEncyclopediaSections;
const bossPortraits=sections.bossPortraits,bossSkills=new Set(sections.bossSkills),bossBuffs=new Set(sections.bossBuffs),buffFamilies=sections.buffFamilies;
const isBoss=(t,id)=>t==='Monster'?window.ParanoizeCharacterReference.isBoss(id):t==='Ability'?bossSkills.has(id):t==='Buff'?bossBuffs.has(id):false;
if(!db||!reference){console.error('Encyclopedia data not loaded');return;}
const $=q=>document.querySelector(q);
const h=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const RE=window.ParanoizeRecommender,rc=RE?RE.buildCatalog(db,reference,sections,tr):{},refState=RE?.referenceState(),roleCache=new Map(),skillCache=new Map();
function roleBadges(id){
 if(!RE||!rc[id])return '';
 if(!roleCache.has(id))roleCache.set(id,RE.presentation(rc[id],refState).roles);
 return '<span class="kitBadges">'+roleCache.get(id).map(t=>'<span class="kitBadge kitRole" data-role="'+h(t.id)+'">'+h(t.label)+'</span>').join('')+'</span>';
}
function skillBadge(id){
 if(!RE)return '';
 if(!skillCache.has(id)){
  const f=reference.abilityFamilies?.[id],skill=(f?.usedBy||[]).map(c=>rc[c]?.skillRecords.find(s=>s.id===id)).find(Boolean);
  if(skill)skillCache.set(id,RE.skillClassLabels[RE.classifySkill(skill)]);
  else if(f&&f.type!=='Active')skillCache.set(id,'Triggered Effect');
  else if(f){const a=reference.abilities[f.memberIds[0]],d=a?.data||{},mag=RE.skillMagnitude(a?.description||f.description||'',d,a?.configComponents||[]);skillCache.set(id,RE.skillClassLabels[RE.classifySkill({type:f.type,tags:[],damageKind:['Physical','Magical'].includes(d.DamageType)?'damage':'no_damage',spirit:d.SpiritCost||0,useLimit:d.UseLimit||0,tu:d.TUCost,...mag})]);}
  else skillCache.set(id,'');
 }
 const label=skillCache.get(id);return label?'<span class="kitBadge kitSkill">'+h(label)+'</span>':'';
}
const number=n=>Number(n).toLocaleString('en-US',{maximumFractionDigits:3});
const statNames={Strength:'Strength',Vitality:'Vitality',WillPower:'Tenacity',Intelligence:'Intelligence',HP:'HP',Atk:'ATK',PAtk:'P ATK',PDef:'P DEF',MAtk:'S ATK',MDef:'S DEF'};
const attackRole=id=>window.ParanoizeAttackRoles?.[id]||'Unknown attack type';
const cName=id=>tr.characters?.[id]?.displayName||'Name unavailable';
const chestRef=window.ParanoizeChestReference||{records:{},localization:{},icons:{}};
const chestName=id=>chestRef.localization[id]?.name||id;
const categoryDefs=[['Monster','Characters'],['PostCard','Memories'],['Accessory','Main equipment'],['SubAccessory','Sub-equipment'],['Gem','Runes'],['Spirit','Accessories'],['Ability','Skills'],['Buff','Buffs'],['Chest','Chests']];
const categoryLabel=Object.fromEntries(categoryDefs);
const iconCategories={Monster:'Character',PostCard:'Memory',Accessory:'MainEquipment',SubAccessory:'SubEquipment',Gem:'Rune',Spirit:'Accessory'};
const src=(type,id)=>type==='Chest'?chestRef.icons[id]||'':assets.icons?.[iconCategories[type]]?.[type==='Monster'?(bossPortraits[id]||id):id]||'';
const col={Water:['Yellow','yellow'],Fire:['Purple','purple'],Earth:['Green','green']};
const color=(v)=>col[v]?`<span class="elementDot ${col[v][1]}" title="${col[v][0]} element" aria-label="${col[v][0]} element"></span>`:'';
const itemNames=type=>tr.items?.[type]||{};
const rarityStar=id=>{
 const x=db.Spirit?.[id];if(!x)return '';
 const matches=Object.entries(db.Spirit).filter(([key,obj])=>obj.FamilyName===x.FamilyName && (itemNames('Spirit')[key]?.name||key)===(itemNames('Spirit')[id]?.name||id)).sort((a,b)=>Number(a[1].Rarity?.slice(1))-Number(b[1].Rarity?.slice(1)));
 const n=matches.findIndex(([key])=>key===id);return n>0?' '+ '★'.repeat(n):'';
};
function name(type,id){
 if(type==='Chest')return chestName(id);
 if(type==='Monster')return cName(id);
 if(type==='Ability')return abilityFamilies[id]?.name||id;
 if(type==='Buff')return buffFamilies[id]?.name||reference.buffs[id]?.name||id;
 let n=itemNames(type)[id]?.name||id;
 n=String(n).replace(/\s*\((Fire|Water|Earth)\)\s*$/,'');
 if(type==='Spirit')n+=rarityStar(id);
 if(type==='Gem')n=n.replace(/\s*Lv\.?\s*\d+$/i,'');
 return n;
}
const abilityFamilies=reference.abilityFamilies||{};
const skillIntel=window.ParanoizeSkillIntelligence?.skills||{};
const intelligence=f=>skillIntel[f?.memberIds?.[0]];
const fullDescription=f=>intelligence(f)?.description||f?.description||f?.summary||'Description not recovered.';
function sourceLabel(f){const x=intelligence(f);return x&&x.descriptionSource!=='Recovered English localization'?`<small class="encyIntelSource">${h(x.descriptionSource)}</small>`:'';}
function quickIntel(f){const x=intelligence(f);return x?.priority!=null?`<div class="encyIntelQuick"><small>AI ${h(x.priority)} · ${h(x.targeting)}</small>${x.profile?`<small>${h(x.preferences.join(' · '))}</small>`:''}</div>`:'';}
function priorityChip(f){const x=intelligence(f);return x?.priority!=null?`<span class="encyPriority" aria-label="AI priority ${h(x.priority)}"><span>AI</span><b>${h(x.priority)}</b></span>`:'<span class="encyPriority encyPriorityPassive" aria-label="Triggered skill; no active priority"><span>AI</span><b>—</b></span>'}
function intelMarkup(id,compact=false){
 const x=skillIntel[id];if(!x)return '<p>Detailed rules unavailable for this definition.</p>';
 const part=(label,lines)=>lines?.length?`<section class="encyIntelPart"><h4>${h(label)}</h4><ul>${lines.map(v=>`<li>${h(v)}</li>`).join('')}</ul></section>`:'';
 return `<div class="encyIntel"><div class="encyIntelTitle"><strong>${h(reference.abilities[id]?.name||id)}</strong>${x.priority!=null?`<span>AI ${h(x.priority)} · ${h(x.tu)} TU</span>`:'<span>Triggered effect</span>'}</div><p class="encyIntelDescription">${h(x.description)}</p><small class="encyIntelSource">${h(x.descriptionSource)}</small><section class="encyIntelPart"><h4>Targeting</h4><p>${h(x.targeting)}${x.selection?` · ${h(x.selection)}`:''}</p></section>${part('Valid when',x.requirements)}${part('Target preferences',x.preferences)}${part('Can reject, defer or redirect',x.invalidators)}${part('How the AI actually selects',x.notes)}${part('Configured effects',x.effects)}${compact?'<small class="encyIntelSource">Click skill for full reference and source fields.</small>':'<small class="encyIntelSource">Data + static native reconstruction, battle engine 0.5.8. Not a guarantee of full live-game parity.</small>'}</div>`;
}
let skillTip=null, tipOwner=null, tipTimer=null;
function hideSkillTip(){clearTimeout(tipTimer);if(tipOwner)tipOwner.removeAttribute('aria-describedby');tipOwner=null;if(skillTip)skillTip.hidden=true;}
function showSkillTip(owner){
 clearTimeout(tipTimer);if(tipOwner===owner&&!skillTip?.hidden)return;
 if(!skillTip){skillTip=document.createElement('div');skillTip.id='encySkillIntelligenceTooltip';skillTip.className='encySkillIntelligenceTooltip';skillTip.setAttribute('role','tooltip');skillTip.hidden=true;document.body.append(skillTip);skillTip.addEventListener('mouseenter',()=>clearTimeout(tipTimer));skillTip.addEventListener('mouseleave',()=>hideSkillTip());}
 if(tipOwner)tipOwner.removeAttribute('aria-describedby');tipOwner=owner;
 const f=abilityFamilies[owner.dataset.encyId];if(!f&&!owner.hasAttribute('data-ai-general'))return;
 const members=owner.dataset.skillMember?[owner.dataset.skillMember]:f?.memberIds||[];
 skillTip.innerHTML=owner.hasAttribute('data-ai-general')?'<div class="encyIntel"><strong>How active skill priority works</strong><p>Lower AI priority numbers are checked earlier. A field-clear opportunity can override this order. The AI checks whether the skill is usable and which targets satisfy its conditions. Select a skill’s question mark for its specific targeting, eligibility, preferences and exceptions.</p></div>':members.map(id=>`<div class="encyIntelTipVariant">${members.length>1?`<strong>Awakening ${h(reference.abilities[id].awakeningVersion||'')}</strong>`:''}${intelMarkup(id,true)}</div>`).join('');
 owner.setAttribute('aria-describedby',skillTip.id);skillTip.hidden=false;skillTip.scrollTop=0;
 const r=owner.getBoundingClientRect(),w=skillTip.offsetWidth,hh=skillTip.offsetHeight;
 const left=r.right+w+12<innerWidth?r.right+8:r.left-w-8>=8?r.left-w-8:Math.max(8,Math.min(innerWidth-w-8,r.left));
 const top=r.right+w+12<innerWidth||r.left-w-8>=8?Math.min(r.top,innerHeight-hh-8):r.bottom+hh+8<innerHeight?r.bottom+6:Math.max(8,r.top-hh-6);
 skillTip.style.left=Math.max(8,left)+'px';skillTip.style.top=Math.max(8,top)+'px';
}
function delayHideTip(){clearTimeout(tipTimer);tipTimer=setTimeout(hideSkillTip,220);}
function installSkillTips(){const panel=$('#encyclopediaPanel');const selector='[data-skill-intel]';
 // Keep right-edge card previews within the viewport without changing document width.
 const placePreview=e=>{const c=e.target.closest('.encyCard');if(!c)return;const r=c.getBoundingClientRect(),w=Math.min(390,innerWidth*.88);c.style.setProperty('--ency-preview-left',Math.min(0,innerWidth-12-w-r.left)+'px');};
 panel.addEventListener('pointerover',placePreview);panel.addEventListener('focusin',placePreview);
 panel.addEventListener('pointerover',e=>{const o=e.target.closest(selector);if(o&&e.pointerType!=='touch'){clearTimeout(tipTimer);showSkillTip(o);}});
 panel.addEventListener('pointerout',e=>{const o=e.target.closest(selector);if(o&&!o.contains(e.relatedTarget))delayHideTip();});
 panel.addEventListener('focusin',e=>{const o=e.target.closest(selector);if(o)showSkillTip(o);});
 panel.addEventListener('focusout',e=>{const o=e.target.closest(selector);if(o)delayHideTip();});
 panel.addEventListener('click',e=>{const o=e.target.closest(selector);if(o){e.preventDefault();showSkillTip(o);}});
 document.addEventListener('pointerdown',e=>{if(tipOwner&&!tipOwner.contains(e.target)&&!skillTip?.contains(e.target))hideSkillTip();});
 document.addEventListener('keydown',e=>{if(e.key==='Escape')hideSkillTip();});
 window.addEventListener('resize',hideSkillTip);window.addEventListener('scroll',()=>{if(tipOwner)hideSkillTip();},{passive:true});
}

const effectDefs=reference.skillEffectCategories||{};
const triggerDefs=reference.skillTriggerCategories||{};
const familyId=id=>reference.abilities[id]?.type==='Unique'?id.replace(/Lv\d+$/,''):id;
const familyIds=ids=>window.ParanoizeCharacterReference.familyIds(ids);
const abilityIds=Object.keys(abilityFamilies).sort((a,b)=>abilityText(a).localeCompare(abilityText(b),undefined,{numeric:true}));
function abilityText(id){return abilityFamilies[id]?.name||reference.abilities[id]?.name||id}
const effectGroups=[
 {label:'Status effects',ids:['poison','sleep','stun','purify']},
 {label:'Conditional damage',ids:['vs_poison','vs_sleep','vs_stun','vs_tu']},
 {label:'Defense & recovery',ids:['protect','survive','heal']},
 {label:'Turn & team control',ids:['turn','swap','spirit']},
];
const quickMechanics=[
 {label:'Purify / cleanse',effect:'purify',trigger:''},
 {label:'Poison on entry',effect:'poison',trigger:'entry'},
 {label:'Poison on attack',effect:'poison',trigger:'attack'},
 {label:'Poison when attacked',effect:'poison',trigger:'attacked'},
 {label:'Poison on death',effect:'poison',trigger:'death'},
 {label:'Damage vs Poisoned',effect:'vs_poison',trigger:''},
 {label:'Sleep on entry',effect:'sleep',trigger:'entry'},
 {label:'Sleep on attack',effect:'sleep',trigger:'attack'},
 {label:'Sleep when attacked',effect:'sleep',trigger:'attacked'},
 {label:'Damage vs Sleeping',effect:'vs_sleep',trigger:''},
 {label:'Stun on entry',effect:'stun',trigger:'entry'},
 {label:'Stun when attacked',effect:'stun',trigger:'attacked'},
 {label:'Healing on entry',effect:'heal',trigger:'entry'},
 {label:'Turn / counter',effect:'turn',trigger:''},
 {label:'Guard / protection',effect:'protect',trigger:''},
 {label:'Endure / survival',effect:'survive',trigger:''},
 {label:'Spirit manipulation',effect:'spirit',trigger:''},
];

const runeGroups={};for(const [id,d] of Object.entries(db.Gem||{}))(runeGroups[d.FamilyName]??=[]).push(id);
for(const ids of Object.values(runeGroups))ids.sort((a,b)=>db.Gem[a].Level-db.Gem[b].Level);
const baseRunes=Object.fromEntries(Object.values(runeGroups).map(ids=>[ids[0],db.Gem[ids[0]]]));
const categories={Monster:db.Monster,PostCard:db.PostCard,Accessory:db.Accessory,SubAccessory:db.SubAccessory,Gem:baseRunes,Spirit:db.Spirit,Ability:abilityFamilies,Buff:buffFamilies,Chest:chestRef.records};
const entries=categoryDefs.flatMap(([t])=>Object.entries(categories[t]||{}).map(([id,data])=>({type:t,id,data,boss:isBoss(t,id),title:name(t,id),search:`${id} ${name(t,id)} ${t} ${(t==='Ability'||t==='Buff')?`${data.description||''} ${data.summary||''} ${(data.memberIds||[]).join(' ')} ${data.memberIds?.map(k=>t==='Buff'?reference.buffs[k]?.description:reference.abilities[k]?.description).join(' ')||''}`:t==='PostCard'?cName(data.LinkTarget):t==='Chest'?chestSearch(data):''}`.toLowerCase()})));
const byKey=new Map(entries.map(x=>[x.type+':'+x.id,x]));
// Legacy deep links to a level resolve to its consolidated family.
for(const e of entries){const ids=e.type==='Gem'?runeGroups[e.data.FamilyName]:e.data.memberIds||[];for(const id of ids)byKey.set(e.type+':'+id,e);}
let filter={type:'Monster',q:'',color:'',rarity:'',abilities:[],mode:'all',mechanics:[],visible:72,seeBosses:false,bossKind:'Monster',character:'',stat:''};
const scopeType=()=>filter.type==='Bosses'?filter.bossKind:filter.type;
const hasSkillFilters=()=>['Monster','Ability','Buff'].includes(scopeType());
const skillLibrary=()=>scopeType()==='Buff'?buffFamilies:abilityFamilies;
const scopeEntry=e=>filter.type==='Bosses'?e.boss&&e.type===filter.bossKind:!e.boss&&(filter.type==='All'||e.type===filter.type);
let currentDetail=null;
let matchingSkillsExpanded=false;
const matchingSkillPreviewLimit=8;
function icon(type,id,cls='encyCardImage'){
 const image=src(type,id);
 if(type==='Monster'&&isBoss(type,id)&&image)return `<span class="encyBossPortrait ${cls}"><img src="${h(image)}" loading="lazy" alt="${h(name(type,id))} — boss portrait"><span class="encyBossLabel">BOSS</span></span>`;
 return image?`<img src="${h(image)}" loading="lazy" alt="${h(name(type,id))}" class="${cls}${type==='Monster'?' encyCharacter':''}">`:`<div class="${cls} encyCardIconFallback" aria-hidden="true">${h(name(type,id).charAt(0)||'?')}</div>`;
}
function skillsOf(id){return reference.characterAbilities?.[id]||{Active:[],Passive:[],Unique:[]};}
function preview(e){
 const {id,type,data}=e;
 if(type==='Monster')return window.ParanoizeCharacterReference.preview(db,id,true);
 if(type==='Chest')return `<strong>${h(chestName(id))}</strong><div>${h(chestRef.localization[id]?.description||'')}</div><div class="previewStats">${data.status==='complete'?(data.definition.PackageOdds.Payouts.length+' weighted outcomes'):'Probability table not captured'}</div>`;
 if(type==='Ability')return `<strong>${h(data.name)}</strong><div>${h(data.type)} · ${data.usedBy?.length||0} character(s)${data.versions>1?' · '+data.versions+' Awakening levels':''}</div><div>${h(fullDescription(data).slice(0,260))}</div><div class="previewStats">${h(data.effects.map(x=>effectDefs[x]?.name||x).join(' · '))}</div>`;
 if(type==='Buff')return `<strong>${h(data.name)}</strong><div>${h(data.description||'Buff definition')}</div><div class="previewStats">${data.data?.Duration!==undefined?'Duration: '+h(data.data.Duration):''}</div>`;
 let label='';const preset=db.BattleStatPresets;
 if(data.PresetTrack){const p=preset.EquipablePresets?.[data.PresetTrack]||[];label=`${h(data.PresetTrack)} · ${p.length} progression rows · first level ${p[0]?.Level??'—'}`;}
 if(type==='Gem'){const p=preset.GemPresets[id],last=preset.GemPresets[runeGroups[data.FamilyName].at(-1)];label=p?`${h(statNames[p.Stat]||p.Stat)} +${number(p.Amount)}–${number(last?.Amount??p.Amount)} · ${runeGroups[data.FamilyName].length} levels`:'No Rune preset';}
 if(type==='Spirit'){const p=preset.SpiritItemPresets[data.Rarity];label=`${h(statNames[data.Stat]||data.Stat)} · ${h(data.Rarity)}${p?` · base ${number(p.BaseStatAmount)} · +${number(100*p.PercentStatAmount)}%`:''}`;}
 return `<strong>${h(name(type,id))}</strong><div>${h(categoryLabel[type])} · ${h(data.Rarity||data.Type||'')}</div><div class="previewStats">${label}</div><div class="encyFootnote">Click for progression and original data.</div>`;
}
function card(e){
 if(e.type==='Ability'||e.type==='Buff'){
   const a=e.data;
   const tags=[...(a.effects||[]).map(t=>effectDefs[t]?.name||t),...(a.triggers||[]).filter(t=>!['active','passive','awakening'].includes(t)).map(t=>triggerDefs[t]?.name||t)];
   return `<button type="button" class="encyAbilityRow" data-ency-open="${h(e.type)}" data-ency-id="${h(e.id)}" aria-label="View ${h(e.title)} skill details"><div class="encyAbilityEmblem">${e.type==='Ability'&&intelligence(a)?.priority!=null?priorityChip(a):h((a.name||'?')[0])}${e.boss?'<small class="encyBossText">BOSS</small>':''}</div><div class="encyAbilityRowBody"><div class="encyAbilityRowHead"><strong>${h(a.name)}</strong>${e.type==='Ability'?skillBadge(e.id):''}<small>${h(a.type)}${a.versions>1?' · Awakening levels '+`${a.awakeningLevels[0]}–${a.awakeningLevels.at(-1)}`:''} · ${a.usedBy.length} character(s)</small></div><p>${h(e.type==='Ability'?fullDescription(a):a.summary||a.description||'English effect description not available in the cached localization.')}</p>${e.type==='Ability'?sourceLabel(a)+quickIntel(a):''}${tags.length?`<div class="encyMechanicTags">${tags.map(t=>`<span>${h(t)}</span>`).join('')}</div>`:''}</div><span class="encyRowArrow">›</span></button>`;
 }
 const d=e.data,mini=e.type==='Chest'?(d.status==='complete'?'Confirmed odds · '+d.definition.PackageOdds.Payouts.length+' rewards':d.status==='partial'?'Observed rewards only':'Odds not captured'):e.type==='Monster'?`${d.Rarity||''} · ${col[d.Element]?.[0]||d.Element} · ${attackRole(e.id)}`:e.type==='Ability'?`${d.type} · ${d.usedBy?.length||0} character(s)`:e.type==='Buff'?'Buff definition':e.type==='Gem'?`Levels ${d.Level}–${db.Gem[runeGroups[d.FamilyName].at(-1)].Level} · ${statNames[db.BattleStatPresets.GemPresets[e.id]?.Stat]||'Rune'}`:e.type==='Spirit'?`${d.Rarity} · ${statNames[d.Stat]||d.Stat}`:`${d.Rarity||d.Type||''} · ${d.PresetTrack||''}`;
 return `<button type="button" class="encyCard" data-ency-open="${h(e.type)}" data-ency-id="${h(e.id)}" aria-label="View ${h(e.title)} reference page">${icon(e.type,e.id)}<strong>${e.type==='Monster'?color(d.Element):''}${h(e.title)}</strong>${e.type==='Monster'?roleBadges(e.id):''}<small>${h(mini)}</small><div class="encyHover" aria-hidden="true">${preview(e)}</div></button>`;
}
const mechanicKey=p=>p.effect+'|'+p.trigger;
const mechanicMatch=(f,p)=>!!f&&(!p.effect||(f.effects||[]).includes(p.effect))&&(!p.trigger||(f.triggers||[]).includes(p.trigger));
const hasMechanic=p=>filter.mechanics.some(x=>mechanicKey(x)===mechanicKey(p));
function toggleMechanic(p){if(!p.effect&&!p.trigger)return;filter.mechanics=hasMechanic(p)?filter.mechanics.filter(x=>mechanicKey(x)!==mechanicKey(p)):[...filter.mechanics,{effect:p.effect,trigger:p.trigger}];}
function familiesMatchMechanics(families){const checks=filter.mechanics.map(p=>families.some(f=>mechanicMatch(f,p)));return !checks.length||(filter.mode==='any'?checks.some(Boolean):checks.every(Boolean));}
function familyHasMechanic(f){return !filter.mechanics.length||filter.mechanics.some(p=>mechanicMatch(f,p));}
function matches(e){
 if(!scopeEntry(e))return false;
 if(filter.q&&!e.search.includes(filter.q)){
   if(e.type!=='Monster'||!familyIds([...(skillsOf(e.id).Active||[]),...(skillsOf(e.id).Passive||[]),...(skillsOf(e.id).Unique||[])]).some(k=>`${k} ${abilityText(k)} ${abilityFamilies[k]?.description||''}`.toLowerCase().includes(filter.q)))return false;
 }
 if(scopeType()==='Monster'&&filter.color&&e.data.Element!==filter.color)return false;
 if(scopeType()==='Monster'&&filter.rarity&&e.data.Rarity!==filter.rarity)return false;
 if(filter.character&&['PostCard','Ability','Buff'].includes(scopeType())){
  if(e.type==='PostCard'?e.data.LinkTarget!==filter.character:!e.data.usedBy?.includes(filter.character))return false;
 }
 if(scopeType()==='Spirit'&&filter.stat&&e.data.Stat!==filter.stat)return false;
 if(hasSkillFilters()&&filter.abilities.length){
  if(e.type==='Monster'){
   const available=new Set(familyIds([...(skillsOf(e.id).Active||[]),...(skillsOf(e.id).Passive||[]),...(skillsOf(e.id).Unique||[])]));
   const yes=filter.abilities.map(id=>available.has(id));
   if(filter.mode==='all'&&!yes.every(Boolean))return false;
   if(filter.mode==='any'&&!yes.some(Boolean))return false;
  }else if(!filter.abilities.includes(e.id))return false;
 }
 if(hasSkillFilters()&&filter.mechanics.length){
  if(e.type==='Monster'){
    const ids=familyIds([...(skillsOf(e.id).Active||[]),...(skillsOf(e.id).Passive||[]),...(skillsOf(e.id).Unique||[])]);
    if(!familiesMatchMechanics(ids.map(id=>abilityFamilies[id])))return false;
  }else if(!familiesMatchMechanics([e.data]))return false;
 }
 return true;
}
function categoryCount(t){return entries.filter(e=>t==='Bosses'?e.boss:!e.boss&&(t==='All'||e.type===t)).length;}
function renderCategories(){
 const defs=[['All','All'],...categoryDefs,...(filter.seeBosses?[['Bosses','Bosses']]:[])];
 $('#encyCategories').innerHTML=defs.map(([t,label])=>`<button type="button" class="encyCategory ${filter.type===t?'active':''}" data-ency-type="${t}">${h(label)} <b>${categoryCount(t)}</b></button>`).join('');
}
function syncScope(){
 const t=scopeType();$('#encySkillFilters').hidden=!hasSkillFilters();$('#encyBossKindField').hidden=filter.type!=='Bosses';$('#encyCharacterField').hidden=!['PostCard','Ability','Buff'].includes(t);$('#encyStatField').hidden=t!=='Spirit';
 $('#encyElement').closest('.field').hidden=t!=='Monster';$('#encyRarity').closest('.field').hidden=t!=='Monster';$('.matchMode').hidden=!hasSkillFilters();
 $('#encyMechanicTitle').textContent=t==='Monster'?'Find characters by skill mechanics':t==='Buff'?'Filter buffs by mechanic':'Filter skills by mechanic';
 const ids=new Set(entries.filter(scopeEntry).flatMap(e=>e.type==='PostCard'?[e.data.LinkTarget].filter(Boolean):e.data.usedBy||[]));
 const valid=[...ids].filter(id=>db.Monster[id]&&(filter.type==='Bosses'?isBoss('Monster',id):!isBoss('Monster',id))).sort((a,b)=>cName(a).localeCompare(cName(b)));
 if(!valid.includes(filter.character))filter.character='';
 $('#encyCharacter').innerHTML='<option value="">All characters</option>'+valid.map(id=>`<option value="${h(id)}">${h(cName(id))}</option>`).join('');$('#encyCharacter').value=filter.character;
 $('#encyStat').value=filter.stat;$('#encyBossKind').value=filter.bossKind;
}
function setCategory(t){filter.type=t;filter.abilities=[];filter.mechanics=[];filter.color='';filter.rarity='';filter.character='';filter.stat='';filter.visible=72;matchingSkillsExpanded=false;$('#encyElement').value='';$('#encyRarity').value='';$('#encyAbilityInput').value='';$('#encyAbilityOptions').hidden=true;showList();}
function skillMatchMarkup(f, id){
 const tags=(f.effects||[]).map(t=>effectDefs[t]?.name||t);
 const trigger=(f.triggers||[]).filter(x=>!['active','passive','awakening'].includes(x)).map(x=>triggerDefs[x]?.name||x);
 return `<button type="button" class="encyAbilityRow encyMatchingSkillRow" data-ency-open="Ability" data-ency-id="${h(id)}"><div class="encyAbilityRowBody"><div class="encyAbilityRowHead"><strong>${h(f.name)}</strong><small>${h(f.type)}${f.versions>1?' · Awakening 1–'+f.versions:''} · ${f.usedBy.length} character(s)</small></div><p>${h(fullDescription(f))}</p>${sourceLabel(f)+quickIntel(f)}${tags.length||trigger.length?`<div class="encyMechanicTags">${[...tags,...trigger].map(x=>`<span>${h(x)}</span>`).join('')}</div>`:''}</div><span class="encyRowArrow">›</span></button>`;
}
function renderEffectGroups(){
 const countFor=id=>Object.entries(skillLibrary()).filter(([k,f])=>f.effects?.includes(id)&&(filter.type==='Bosses'?f.usedBy?.some(mid=>isBoss('Monster',mid)):!isBoss(scopeType()==='Buff'?'Buff':'Ability',k))).length;
 $('#encyEffectGroups').innerHTML=effectGroups.map(group=>`<div class="encyEffectGroup"><h4>${h(group.label)}</h4><div class="encyEffectGroupChips">${group.ids.map(id=>{const d=effectDefs[id];if(!d)return '';const active=hasMechanic({effect:id,trigger:''});return `<button type="button" class="encyEffectChip ${active?'active':''}" data-effect-group="${h(id)}" aria-pressed="${active}" title="${h(d.help||'')}">${h(d.name)} <span>${countFor(id)}</span></button>`}).join('')}</div></div>`).join('');
}
function renderMatchingSkills(matchingCharacters){
 const section=$('#encyMatchingSkills');
 section.hidden=scopeType()!=='Monster';
 if(section.hidden)return;
 const chars=new Set(matchingCharacters.map(e=>e.id));
 const hasFilters=!!(filter.mechanics.length||filter.abilities.length||filter.q||filter.color||filter.rarity);
 const families=Object.entries(abilityFamilies).filter(([id,f])=>{
   if(!f.usedBy?.some(mid=>chars.has(mid)))return false;
   if(filter.type!=='Bosses'&&bossSkills.has(id))return false;
   if(!familyHasMechanic(f))return false;
   if(filter.abilities.length&&!filter.abilities.includes(id))return false;
   // A character name search should still expose that character's full skill list.
   return true;
 }).sort((a,b)=>(hasFilters?0:b[1].usedBy.length-a[1].usedBy.length)||a[1].name.localeCompare(b[1].name));
 const limited=matchingSkillsExpanded?families:families.slice(0,matchingSkillPreviewLimit);
 $('#encyMatchingSkillsCount').textContent=`${families.length} grouped skills on ${chars.size} matching characters`;
 $('#encyMatchingSkillsRows').innerHTML=limited.map(([id,f])=>skillMatchMarkup(f,id)).join('')||'<p class="hint">No matching skill descriptions for these characters and filters.</p>';
 $('#encyMatchingSkillsToggle').hidden=families.length<=matchingSkillPreviewLimit;
 $('#encyMatchingSkillsToggle').textContent=matchingSkillsExpanded?'Show fewer skills':`Show all ${families.length} matching skills`;
 $('#encySkillLibraryBtn').textContent=filter.type==='Bosses'?'Browse boss skills':'Browse all skills';
}
function showList(){
 hideSkillTip();renderCategories();
 syncScope();
 if(hasSkillFilters())renderEffectGroups();
 const results=entries.filter(matches).sort((a,b)=>a.title.localeCompare(b.title,undefined,{numeric:true})||a.id.localeCompare(b.id));
 $('#encyResultsCount').textContent=`${results.length.toLocaleString()} matching ${filter.type==='All'?'entries':filter.type==='Bosses'?'boss '+categoryLabel[scopeType()].toLowerCase():categoryLabel[filter.type]?.toLowerCase()||'entries'}`;
 $('#encyResultHint').textContent=['Ability','Buff'].includes(scopeType())?'Skills and buffs appear in a vertical list with English descriptions. Select a row for the full ability entry.':scopeType()==='Monster'?'Select a character to see stats and the full vertical skill list. Hover or focus a card for a preview.':'Select an object to view its original game-data definition and progression.';
 renderMatchingSkills(results.filter(e=>e.type==='Monster'));
 $('#encyGrid').classList.toggle('encyListMode',['Ability','Buff'].includes(scopeType()));
 $('#encyGrid').innerHTML=results.slice(0,filter.visible).map(card).join('');
 $('#encyEmpty').hidden=results.length!==0;
 $('#encyEmpty').textContent=(filter.abilities.length||filter.mechanics.length)?'No matches for this skill combination. Try another effect or trigger, choose Match any, or clear filters.':'No matching objects in the exported game cache. Try another English name or internal ID.';
 const more=$('#encyLoadMore');more.hidden=results.length<=filter.visible;more.textContent=`Show more (${results.length-filter.visible} remaining)`;
 const count=entries.filter(e=>!e.boss||filter.seeBosses).length;
 $('#encyTotalCount').textContent=`${count.toLocaleString()} browsable entries · ${Object.keys(reference.abilities).length} source skills`;
 renderChips();
}
function renderChips(){
 const chips=filter.abilities.map(id=>`<button type="button" class="encyAbilityChip" data-remove-ability="${h(id)}">${h(skillLibrary()[id]?.name||id)}<span aria-label="remove">✕</span></button>`);
 for(const m of filter.mechanics){const label=[m.effect&&(effectDefs[m.effect]?.name||m.effect),m.trigger&&(triggerDefs[m.trigger]?.name||m.trigger)].filter(Boolean).join(' · ');chips.push(`<button type="button" class="encyAbilityChip" data-remove-mechanic="${h(mechanicKey(m))}">${h(label)}<span aria-label="remove">✕</span></button>`);}
 $('#encyAbilityChips').innerHTML=chips.join('')||'<span class="hint">Choose a game mechanic or select a named skill family. Awakening levels 1–5 count as a single skill.</span>';
 $('#encyEffect').value='';
 $('#encyTrigger').value='';
 $('#encyQuickFilters').querySelectorAll('[data-quick-index]').forEach(b=>{
  const preset=quickMechanics[Number(b.dataset.quickIndex)];
  const active=hasMechanic(preset);
  b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active));
 });
}
function showAbilitySuggestions(){
 const q=$('#encyAbilityInput').value.trim().toLowerCase();
 const library=skillLibrary(),t=scopeType()==='Buff'?'Buff':'Ability';
 const shown=Object.keys(library).sort((a,b)=>library[a].name.localeCompare(library[b].name)).filter(id=>!filter.abilities.includes(id)&&(filter.type==='Bosses'?(isBoss(t,id)||scopeType()==='Monster'&&library[id].usedBy.some(mid=>isBoss('Monster',mid))):!isBoss(t,id))&&`${library[id].name} ${id} ${library[id].description||''} ${(library[id].effects||[]).map(x=>effectDefs[x]?.name||x).join(' ')}`.toLowerCase().includes(q)).slice(0,40);
 const list=$('#encyAbilityOptions');list.hidden=false;
 list.innerHTML=shown.map(id=>{const a=library[id];return `<button class="encyAbilityOption" type="button" data-add-ability="${h(id)}"><strong>${h(a.name)}</strong>${scopeType()!=='Buff'?skillBadge(id):''}<small>${h(a.type)} · ${a.versions>1?a.versions+' Awakening levels · ':''}${a.usedBy.length} character(s)</small><span class="encyOptionDescription">${h((t==='Ability'?fullDescription(a):a.summary||a.description||'Description unavailable.').slice(0,200))}</span></button>`}).join('')||'<div class="encyEmpty">No matching skills or buffs.</div>';

}
function setupMechanicFilters(){
 const effectSelect=$('#encyEffect');const triggerSelect=$('#encyTrigger');
 effectSelect.innerHTML='<option value="">Add effect…</option>'+Object.entries(effectDefs).map(([id,o])=>`<option value="${h(id)}">${h(o.name)}</option>`).join('');
 triggerSelect.innerHTML='<option value="">Add trigger…</option>'+Object.entries(triggerDefs).map(([id,o])=>`<option value="${h(id)}">${h(o.name)}</option>`).join('');
 $('#encyStat').innerHTML='<option value="">All stats</option>'+[...new Set(Object.values(db.Spirit).map(x=>x.Stat))].sort().map(id=>`<option value="${h(id)}">${h(statNames[id]||id)}</option>`).join('');
 $('#encyQuickFilters').innerHTML=quickMechanics.map((p,i)=>`<button type="button" class="encyQuickChip" data-quick-index="${i}" aria-pressed="false">${h(p.label)}</button>`).join('');
}
function niceValue(v){return typeof v==='boolean'?(v?'Yes':'No'):Array.isArray(v)?v.join(', '):typeof v==='object'?JSON.stringify(v):v??'—'}
function metaLine(k,v){return `<div class="encyKeyVal"><span>${h(k)}</span><strong>${h(niceValue(v))}</strong></div>`}
function aiHelp(id='',member=''){return `<button type="button" class="encyIntelHelp" data-skill-intel ${id?`data-ency-id="${h(id)}"${member?` data-skill-member="${h(member)}"`:''}`:'data-ai-general'} aria-label="How the AI selects skills">?</button>`;}
function box(title,content,full=false,help=''){return `<section class="encyDetailBox${full?' encyFullWidth':''}"><h3>${h(title)} ${help}</h3>${content}</section>`;}
function link(type,id,caption=''){
 if(!byKey.has(type+':'+id)||byKey.get(type+':'+id).boss&&!filter.seeBosses)return `<span>${h(name(type,id))}</span>`;
 return `<button type="button" class="encyLink" data-ency-open="${h(type)}" data-ency-id="${h(id)}">${src(type,id)?(type==='Monster'&&isBoss(type,id)?icon(type,id,'encyLinkBossImage'):`<img loading="lazy" src="${h(src(type,id))}" alt="">`):''}<span>${h(name(type,id))}${type==='Monster'?roleBadges(id):type==='Ability'?skillBadge(id):''}<small>${h(caption||"")}</small></span></button>`;
}
function rawBox(){return ""}
function skillHTML(id,mon=null){
 const fam=abilityFamilies[id];if(!fam)return `<div class="encySkill">${h(id)}</div>`;
 const first=reference.abilities[fam.memberIds[0]];
 const requireLvl=mon?.ActiveSkillLevels?.[id]??mon?.ActiveSkillLevels?.[fam.memberIds[0]]??mon?.PassiveSkillLevels?.[id];
 const props=[];
 if(requireLvl!==undefined)props.push(`Unlock level: ${requireLvl}`);
 if(first.data?.TUCost!==undefined)props.push(`${first.data.TUCost} TU`);
 if(first.data?.SpiritCost!==undefined)props.push(`Spirit cost: ${first.data.SpiritCost}`);
 if(intelligence(fam)?.targeting)props.push(intelligence(fam).targeting);
 if(fam.versions>1)props.push(`Awakening levels ${`${fam.awakeningLevels[0]}–${fam.awakeningLevels.at(-1)}`}`);
 const badges=fam.effects.map(t=>`<span>${h(effectDefs[t]?.name||t)}</span>`).join('');
 return `<div class="encySkillGroup"><button type="button" class="encySkill encySkillIntelligenceRow" data-ency-open="Ability" data-ency-id="${h(id)}">${priorityChip(fam)}<div class="encySkillText"><strong>${h(fam.name)} ${skillBadge(id)}</strong><small>${h(fam.type)} · ${h(props.join(' · ')||id)}</small><p>${h(fullDescription(fam))}</p>${sourceLabel(fam)}${badges?`<div class="encyMechanicTags">${badges}</div>`:''}</div></button>${aiHelp(id)}${fam.versions>1?`<details class="encyVersions"><summary>See all ${fam.versions} Awakening levels and effects</summary>${fam.memberIds.map(mid=>{const a=reference.abilities[mid];return `<div><strong>Awakening ${a.awakeningVersion}</strong><p>${h(skillIntel[mid]?.description||a.description||'Description unavailable.')}</p></div>`}).join('')}</details>`:''}</div>`;
}
function monsterDetail(e){
 const d=e.data,abilities=skillsOf(e.id);
 const attrs=['Strength','Vitality','WillPower','Intelligence'];
 let output=box('Original character attributes',`<div class="encyMetricGrid">${attrs.map(s=>`<div class="encyMetric"><span>${statNames[s]}</span><strong>${number(d[s])}</strong></div>`).join('')}</div><p class="encyFootnote">These are the character definition's original values, not a saved loadout or an in-game total. Final attributes, battle stats, and Power depend on level, items, Research, and Synergies.</p>`);
 const meta=[['Attack type',attackRole(e.id)],['Rarity',d.Rarity],['Element color',col[d.Element]?.[0]||d.Element],['Base attribute total',attrs.reduce((sum,x)=>sum+(Number(d[x])||0),0)],].map(([k,v])=>metaLine(k,v)).join('');
 output+=box('Definition',meta);
 for(const type of ['Active','Passive','Unique']){
  const ids=familyIds(abilities[type]||[]);
  if(type==='Active')ids.sort((a,b)=>(intelligence(abilityFamilies[a])?.priority??Infinity)-(intelligence(abilityFamilies[b])?.priority??Infinity));
  output+=box(`${type} skills (${ids.length})`,ids.length?ids.map(id=>skillHTML(id,d)).join(''):'<p>No skills of this type listed in Monster.json.</p>',type==='Unique',type==='Active'?aiHelp():'');
 }
 const linked=Object.keys(db.PostCard).filter(id=>db.PostCard[id].LinkTarget===e.id);
 output+=box('Linked Memories',linked.length?linked.map(id=>link('PostCard',id)).join(''):'<p>No Memory with this character as LinkTarget in the exported cache.</p>',true);
 return output;
}
function trackDetail(type,id,data){
 const rows=db.BattleStatPresets.EquipablePresets[data.PresetTrack]||[];
 if(!rows.length)return '<p>Preset progression track not found in the cached tables.</p>';
 const fields=['Level','Evolution','Set','BaseStat','LinkBaseStat','StatOne','StatTwo','LinkBoost','ExtraBoost'];
 const showVal=(row,k)=>k==='LinkBoost'||k==='ExtraBoost'?`${number(Number(row[k]||0)*100)}%`:row[k]??'—';
 return `<p>${rows.length} progression records. Values are from <code>BattleStatPresets.json</code>; the selected equipped level and Upgrade Rank belong to a saved build, not this encyclopedia entry.</p><div class="encyTrackTableWrap"><table class="encyTrackTable"><thead><tr><th>Track index</th>${fields.map(s=>`<th>${h(s)}</th>`).join('')}</tr></thead><tbody>${rows.map((row,i)=>`<tr><td>${i}</td>${fields.map(k=>`<td>${h(showVal(row,k))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}
function itemDetail(e){
 const d=e.data,p=db.BattleStatPresets;
 let info=[];
 if(d.Rarity!==undefined)info.push(['Rarity / tier',d.Rarity]);
 if(d.Element)info.push(['Element color',col[d.Element]?.[0]||d.Element]);
 if(d.Type)info.push(['Type',d.Type]);
 if(d.Level!==undefined&&e.type!=='Gem')info.push(['Rune level',d.Level]);
 if(d.Stat)info.push(['Target stat',statNames[d.Stat]||d.Stat]);
 let output=box('Game-data definition',info.map(([k,v])=>metaLine(k,v)).join(''));
 if(e.type==='PostCard')output+=box('Linked character',d.LinkTarget?link('Monster',d.LinkTarget):'<p>No linked character recorded.</p>');
 if(['PostCard','Accessory','SubAccessory'].includes(e.type)){
  output+=box('Equipment stat progression',trackDetail(e.type,e.id,d),true);
  const sets=[...new Set((p.EquipablePresets[d.PresetTrack]||[]).map(r=>r.Set).filter(Boolean))];
  let bonuses=[];
  for(const s of sets){const rows=p.EquipableSetScalars?.[s]||{};for(const [count,val] of Object.entries(rows))bonuses.push(`${s}: ${count} equipped → +${number(100*val.Scalar)}% ${statNames[val.Stat]||val.Stat}`)}
  if(bonuses.length)output+=box('Set bonuses available on this progression track',`<p>${h(bonuses.join('\n'))}</p>`,true);
 }
 if(e.type==='Gem'){
  const ids=runeGroups[d.FamilyName],gem=p.GemPresets?.[e.id];
  output+=box('Full Rune level progression',`<p>Flat bonus to ${h(statNames[gem?.Stat]||gem?.Stat||'the listed stat')} before later character multipliers.</p><div class="encyTrackTableWrap"><table class="encyTrackTable"><thead><tr><th>Level</th><th>Stat</th><th>Flat bonus</th></tr></thead><tbody>${ids.map(id=>{const r=p.GemPresets?.[id];return `<tr><td>${db.Gem[id].Level}</td><td>${h(statNames[r?.Stat]||r?.Stat||'—')}</td><td>${r?'+'+number(r.Amount):'—'}</td></tr>`}).join('')}</tbody></table></div>`,true);
 }

 if(e.type==='Spirit'){
  const preset=p.SpiritItemPresets[d.Rarity],levels=preset?p.SpiritItemScalars[String(preset.LevelTrack)]||{}:{};
  output+=box('Accessory stat progression',preset?`<div class="encyMetricGrid"><div class="encyMetric"><span>Target stat</span><strong>${h(statNames[d.Stat]||d.Stat)}</strong></div><div class="encyMetric"><span>Base flat bonus</span><strong>${number(preset.BaseStatAmount)}</strong></div><div class="encyMetric"><span>Percent bonus</span><strong>+${number(100*preset.PercentStatAmount)}%</strong></div></div><p>At each level, flat bonus = base amount × the level scalar. The percent bonus comes from rarity.</p><div class="encyTrackTableWrap"><table class="encyTrackTable"><thead><tr><th>Level</th><th>Scalar</th><th>Flat bonus</th></tr></thead><tbody>${Object.entries(levels).map(([lvl,scalar])=>`<tr><td>${lvl}</td><td>${number(scalar)}</td><td>${number(preset.BaseStatAmount*scalar)}</td></tr>`).join('')}</tbody></table></div>`:'<p>Rarity preset unavailable.</p>',true);
 }
 return output;
}
function abilityDetail(e){
 const f=e.data;
 const first=reference.abilities[f.memberIds[0]];
 const info=[['Type',f.type],['Localized name',f.name],['Characters referencing skill',f.usedBy.length],['Localization',intelligence(f)?.descriptionSource||(f.localized?'Recovered English localization':'Readable fallback')]];
 if(intelligence(f)?.priority!=null)info.push(['AI priority (lower checks first)',intelligence(f).priority]);
 if(first.data?.TUCost!==undefined)info.push(['Time units',first.data.TUCost]);
 if(first.data?.SpiritCost!==undefined)info.push(['Spirit cost',first.data.SpiritCost]);
 let output=box('Skill summary',`<p>${h(fullDescription(f))}</p>${info.map(([k,v])=>metaLine(k,v)).join('')}`,true,aiHelp(e.id));
 const mechanicRows=[...f.effects.map(t=>['Effect',effectDefs[t]?.name||t]),...f.triggers.map(t=>['Trigger',triggerDefs[t]?.name||t])];
 if(mechanicRows.length)output+=box('Effect categories & triggers',mechanicRows.map(([k,v])=>metaLine(k,v)).join(''));
 if(f.memberIds.length>1){
   output+=box(`Awakening progression (${f.memberIds.length} levels)`,f.memberIds.map(id=>{const a=reference.abilities[id];return `<div class="encyVersionDetail"><strong>Awakening ${a.awakeningVersion}</strong><p>${h(skillIntel[id]?.description||a.description||'Description unavailable.')}</p>${aiHelp(e.id,id)}</div>`}).join(''),true);
 }else{
   const d=first.data||{};
   const fields=['TUCost','SpiritCost','Targeting','DamageType','Config','UseLimit','UseCondition','Flags'];
   output+=box('Skill properties',fields.filter(k=>d[k]!==undefined).map(k=>metaLine(k,d[k])).join('')||'<p>No structured properties for this passive.</p>');
   if(first.configComponents?.length)output+=box('Configuration components',`<p>${h(first.configComponents.join(' · '))}</p>`);
 }
 output+=box(`Characters with this skill (${f.usedBy.length})`,f.usedBy.length?f.usedBy.filter(id=>filter.seeBosses||!isBoss('Monster',id)).map(id=>link('Monster',id)).join(''):'<p>No character in this cache references the skill.</p>',true);
 return output;
}
function buffDetail(e){
 const f=e.data;
 let output=box('Buff summary',`<p>${h(f.summary||f.description||'English description unavailable.')}</p>${metaLine('Associated characters',f.usedBy.length)}`,true);
 const tags=[...f.effects.map(t=>['Effect',effectDefs[t]?.name||t]),...f.triggers.map(t=>['Trigger',triggerDefs[t]?.name||t])];if(tags.length)output+=box('Effect categories & triggers',tags.map(([k,v])=>metaLine(k,v)).join(''));
 output+=box(f.versions>1?'Awakening progression ('+f.versions+' levels)':'Buff definition',f.memberIds.map((id,i)=>{const r=reference.buffs[id];return `<div class="encyVersionDetail"><strong>${h(f.versions>1?'Awakening '+f.awakeningLevels[i]:r.name)}</strong><p>${h(r.description||'English description unavailable.')}</p>${Object.entries(r.data||{}).map(([k,v])=>metaLine(k,v)).join('')}${rawBox(r.data)}</div>`}).join(''),true);
 output+=box('Associated characters',f.usedBy.length?'<p class="hint">Direct skill holders and characters whose extracted ability or buff configuration can apply this effect.</p>'+f.usedBy.filter(id=>filter.seeBosses||!isBoss('Monster',id)).map(id=>link('Monster',id)).join(''):'<p>No character association recovered from the current configurations.</p>',true);
 return output;
}

function chestItems(p){return ['Currency','ImproveItems','Chests','Tickets','Gems'].flatMap(group=>Object.entries(p?.[group]||{}).map(([id,quantity])=>({group,id,quantity})));}
function chestSearch(data){return [...(data.definition?.PackageOdds?.Payouts||[]).flatMap(x=>chestItems(x.Payout)),...(data.observations||[]).flatMap(chestItems)].map(x=>`${x.id} ${chestName(x.id)}`).join(' ');}
function rewardIcon(id){const path=chestRef.icons[id]||assets.icons?.Rune?.[id]||'';return path?`<img class="encyRewardIcon" src="${h(path)}" alt="" loading="lazy">`:`<span class="encyRewardIcon encyRewardFallback">◆</span>`;}
function rewardItem(r){const label=chestName(r.id)===r.id?(tr.items?.Gem?.[r.id]?.name||r.id):chestName(r.id);const inner=`${rewardIcon(r.id)}<span><strong>${number(r.quantity)} × ${h(label)}</strong><small>${h(r.id)}</small></span>`;return chestRef.records[r.id]?`<button type="button" class="encyRewardItem encyRewardLink" data-ency-open="Chest" data-ency-id="${h(r.id)}">${inner}</button>`:`<div class="encyRewardItem">${inner}</div>`;}
function chestDetail(e){
 const d=e.data,desc=chestRef.localization[e.id]?.description||'',key=d.definition?.Key;
 let out=box('Chest information',`<p>${h(desc)}</p><p class="hint">${d.status==='complete'?'Complete server-disclosed weight table.':d.status==='partial'?'Some rewards observed; full odds not disclosed.':'Referenced by another chest; reward table not captured.'}</p>${key?'<h4>Required key</h4>'+rewardItem({id:key,quantity:1}):''}`,true);
 if(d.status==='complete'){
 const rows=d.definition.PackageOdds.Payouts,total=rows.reduce((n,r)=>n+r.Odds,0),ev={};
 for(const r of rows)for(const item of chestItems(r.Payout)){const k=item.group+':'+item.id;ev[k]??={...item,quantity:0};ev[k].quantity+=item.quantity*r.Odds/total;}
 out+=box('Rewards & odds',`<p class="hint">Each probability is the listed relative weight divided by the total weight (${number(total)}). Nested chests are rewards themselves, not automatically opened.</p><div class="encyTrackTableWrap"><table class="encyTrackTable encyRewardTable"><thead><tr><th>Reward</th><th>Weight</th><th>Probability</th></tr></thead><tbody>${rows.map(r=>{const p=r.Odds/total*100;return `<tr><td>${chestItems(r.Payout).map(rewardItem).join('')}<small class="encyRewardPackage">${h(r.Payout.RootPackage)}</small></td><td>${number(r.Odds)}</td><td><strong>${number(p)}%</strong><div class="encyOddsTrack"><span style="width:${p}%"></span></div></td></tr>`}).join('')}<tr><td><strong>Total</strong></td><td>${number(total)}</td><td>100%</td></tr></tbody></table></div>`,true);
 out+=box('Expected direct rewards per opening',`<p class="hint">Long-run averages, not guaranteed. Key costs and nested chest payouts excluded.</p><div class="encyRewardGrid">${Object.values(ev).map(rewardItem).join('')}</div>`,true);
 }else if(d.observations?.length){out+=box('Observed opening rewards',`<p class="hint">These are combined opening-batch totals, not a complete list of individual outcomes. Probability and expected value are unknown.</p>${d.observations.map(o=>`<div class="encyRewardGrid">${chestItems(o).map(rewardItem).join('')}</div>${rawBox(o)}`).join('')}`,true);}
 else out+=box('Rewards & odds','<p>No direct reward table was captured. Do not assume the odds match other levels.</p>',true);
 return out;
}

function showDetail(type,id){
 const e=byKey.get(type+':'+id);if(!e){showListPage();return;}
 id=e.id;
 if(e.boss){filter.seeBosses=true;$('#encySeeBosses').checked=true;if(filter.type!=='Bosses'||filter.bossKind!==type){filter.bossKind=type;setCategory('Bosses');}}
 currentDetail={type,id};
 $('#encyResultsPage').hidden=true;$('#encyDetailPage').hidden=false;
 let sub=type==='Monster'?`${e.data.Rarity} · ${col[e.data.Element]?.[0]||e.data.Element} · ${attackRole(id)} · Original definition`:categoryLabel[type];
 const full=(type==='Monster'&&!e.boss||type==='PostCard')&&assets.full?.[id];
 $('#encyDetailContent').innerHTML=`<div class="encyDetailHead">${icon(type,id)}<div><p class="eyebrow">${h(sub)}</p><h1>${type==='Monster'?color(e.data.Element):''}${h(e.title)}</h1>${type==='Monster'?roleBadges(id):type==='Ability'?skillBadge(id):''}<p class="hint">${type==='Chest'?'Source: server chest definitions and recovered English localization.':'Source: extracted game JSON and English localization.'} ${type==='Monster'?'This reference page does not require a saved character.':''}</p>${type==='Monster'&&!e.boss?`<button type="button" id="encyCreateBuild" class="primary encyAction">+ Create saved build</button>`:''}</div>${full?`<button type="button" class="encyArtButton" data-ency-art aria-label="View full artwork"><img class="encyDetailArt" src="${h(full)}" alt=""><span>View full artwork</span></button>`:''}</div><div class="encyDetailSections">${type==='Monster'?monsterDetail(e):type==='Ability'?abilityDetail(e):type==='Buff'?buffDetail(e):type==='Chest'?chestDetail(e):itemDetail(e)}</div>`;
 document.title=`${e.title} — Paranoize Encyclopedia`;
 window.scrollTo(0,0);
}
function showArtwork(button){
 const e=currentDetail&&byKey.get(currentDetail.type+':'+currentDetail.id);const file=e&&assets.full?.[e.id];if(!file)return;
 let dialog=$('#encyArtworkDialog');if(!dialog){dialog=document.createElement('dialog');dialog.id='encyArtworkDialog';dialog.className='encyArtworkDialog';dialog.setAttribute('aria-labelledby','encyArtworkTitle');dialog.innerHTML='<div class="encyArtHeader"><h2 id="encyArtworkTitle"></h2><button type="button" class="ghost" autofocus>Close ✕</button></div><img alt="">';document.body.append(dialog);dialog.querySelector('button').onclick=()=>dialog.close();dialog.addEventListener('click',ev=>{if(ev.target===dialog)dialog.close();});}
 dialog.querySelector('h2').textContent=e.title;dialog.querySelector('img').src=file;dialog.querySelector('img').alt=e.title+' artwork';dialog.showModal();
}
function showListPage(){
 currentDetail=null;$('#encyResultsPage').hidden=false;$('#encyDetailPage').hidden=true;showList();document.title='Paranoize Lab — Encyclopedia';
}
function showMode(mode){
 const encyclopedia=mode==='encyclopedia';
 document.body.classList.toggle('encyclopediaMode',encyclopedia);
 $('#encyclopediaPanel').hidden=!encyclopedia;
 for(const [id,active] of [['#workspaceEncyclopedia',encyclopedia],['#workspaceCalculator',!encyclopedia]]){const b=$(id);b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active));}
 if(!encyclopedia)document.title='Paranoize Lab — Power Calculator';
}
function openHash(hash){if(window.location.hash!==hash)history.pushState(null,'',hash);handleHash();}
function handleHash(){
 hideSkillTip();
 const hash=location.hash||'#calculator';
 if(hash.startsWith('#encyclopedia')){
  showMode('encyclopedia');const bits=hash.slice(1).split('/');
  if(bits.length>=3){const type=decodeURIComponent(bits[1]),id=decodeURIComponent(bits.slice(2).join('/'));showDetail(type,id)}
  else showListPage();
 }else showMode('calculator');
}
function applyEffect(id){
 toggleMechanic({effect:id,trigger:''});
 filter.visible=72;matchingSkillsExpanded=false;showList();
}
function addAbility(id){if(!skillLibrary()[id]||filter.abilities.includes(id))return;filter.abilities.push(id);filter.visible=72;matchingSkillsExpanded=false;$('#encyAbilityInput').value='';$('#encyAbilityOptions').hidden=true;showList();}
function events(){
 $('#workspaceCalculator').addEventListener('click',()=>openHash('#calculator'));
 $('#workspaceEncyclopedia').addEventListener('click',()=>openHash('#encyclopedia'));
 $('#encySearch').addEventListener('input',e=>{filter.q=e.target.value.trim().toLowerCase();filter.visible=72;matchingSkillsExpanded=false;showList()});
 $('#encyElement').addEventListener('change',e=>{filter.color=e.target.value;filter.visible=72;matchingSkillsExpanded=false;showList()});
 $('#encyRarity').addEventListener('change',e=>{filter.rarity=e.target.value;filter.visible=72;matchingSkillsExpanded=false;showList()});
 $('#encyCategories').addEventListener('click',e=>{const b=e.target.closest('[data-ency-type]');if(b)setCategory(b.dataset.encyType)});
 $('#encySeeBosses').addEventListener('change',e=>{filter.seeBosses=e.target.checked;if(!filter.seeBosses&&filter.type==='Bosses')setCategory('Monster');else showList()});
 $('#encyBossKind').addEventListener('change',e=>{filter.bossKind=e.target.value;setCategory('Bosses')});
 $('#encyCharacter').addEventListener('change',e=>{filter.character=e.target.value;filter.visible=72;showList()});
 $('#encyStat').addEventListener('change',e=>{filter.stat=e.target.value;filter.visible=72;showList()});
 $('#encyAbilityInput').addEventListener('focus',showAbilitySuggestions);
 $('#encyAbilityInput').addEventListener('input',showAbilitySuggestions);
 $('#encyAbilityInput').addEventListener('keydown',e=>{if(e.key==='Escape'){$('#encyAbilityOptions').hidden=true;}else if(e.key==='Enter'){const first=$('#encyAbilityOptions [data-add-ability]');if(first){addAbility(first.dataset.addAbility);e.preventDefault();}}});
 $('#encyAbilityOptions').addEventListener('click',e=>{const b=e.target.closest('[data-add-ability]');if(b)addAbility(b.dataset.addAbility)});
 document.addEventListener('click',e=>{if(!e.target.closest('.encyAbilityFilter'))$('#encyAbilityOptions').hidden=true;const remove=e.target.closest('[data-remove-ability]');if(remove){filter.abilities=filter.abilities.filter(x=>x!==remove.dataset.removeAbility);showList()}const tag=e.target.closest('[data-remove-mechanic]');if(tag){filter.mechanics=filter.mechanics.filter(m=>mechanicKey(m)!==tag.dataset.removeMechanic);filter.visible=72;matchingSkillsExpanded=false;showList()}});
 $('#encyMatchMode').addEventListener('change',e=>{filter.mode=e.target.value;showList()});
 $('#encyEffect').addEventListener('change',e=>{if(e.target.value)toggleMechanic({effect:e.target.value,trigger:''});filter.visible=72;matchingSkillsExpanded=false;showList()});
 $('#encyEffectGroups').addEventListener('click',e=>{const b=e.target.closest('[data-effect-group]');if(b)applyEffect(b.dataset.effectGroup)});
 $('#encyTrigger').addEventListener('change',e=>{if(e.target.value)toggleMechanic({effect:'',trigger:e.target.value});filter.visible=72;matchingSkillsExpanded=false;showList()});
 $('#encyQuickFilters').addEventListener('click',e=>{const b=e.target.closest('[data-quick-index]');if(!b)return;const p=quickMechanics[Number(b.dataset.quickIndex)];toggleMechanic(p);filter.visible=72;matchingSkillsExpanded=false;showList();});
 $('#encyClearAbilities').addEventListener('click',()=>{filter.abilities=[];filter.mechanics=[];$('#encyAbilityInput').value='';$('#encyAbilityOptions').hidden=true;showList()});
 $('#encyLoadMore').addEventListener('click',()=>{filter.visible+=72;showList()});
 $('#encyMatchingSkillsToggle').addEventListener('click',()=>{matchingSkillsExpanded=!matchingSkillsExpanded;showList()});
 $('#encySkillLibraryBtn').addEventListener('click',()=>{if(filter.type==='Bosses')filter.bossKind='Ability';else filter.type='Ability';filter.character='';filter.abilities=[];filter.mechanics=[];filter.q='';filter.color='';filter.rarity='';$('#encySearch').value='';$('#encyElement').value='';$('#encyRarity').value='';matchingSkillsExpanded=false;showList();$('#encyResultsCount').scrollIntoView({block:'start',behavior:'smooth'})});
 $('#encyBackBtn').addEventListener('click',()=>openHash('#encyclopedia'));
 $('#encyclopediaPanel').addEventListener('click',e=>{const art=e.target.closest('[data-ency-art]');if(art){showArtwork(art);return;}const b=e.target.closest('[data-ency-open]');if(b)openHash('#encyclopedia/'+encodeURIComponent(b.dataset.encyOpen)+'/'+encodeURIComponent(b.dataset.encyId));});
 $('#encyclopediaPanel').addEventListener('click',e=>{if(e.target.id!=='encyCreateBuild')return;const id=currentDetail?.id;if(!id||!db.Monster[id])return;
  $('#newMonster').value=id;$('#addCharacterBtn').click();openHash('#calculator');window.scrollTo(0,0);
 });
 addEventListener('hashchange',handleHash);addEventListener('popstate',handleHash);
}
setupMechanicFilters();events();installSkillTips();showList();handleHash();
})();
