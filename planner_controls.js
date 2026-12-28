/* Shared equipment and progression controls for Power Analyzer and Squad Builder. */
(()=>{'use strict';
function create({db:DB,engine:E,character,account,localization:L={},art:ART={}}){
const ROSTER={account},char=()=>character,CAPS={...E.NATIVE_CAPS,awakening:4};
const ICON_CATEGORY={Monster:'Character',PostCard:'Memory',Accessory:'MainEquipment',SubAccessory:'SubEquipment',Gem:'Rune',Spirit:'Accessory'};
function iconSrc(kind,id){if(!id)return '';return ART.icons?.[ICON_CATEGORY[kind]||kind]?.[id]||''}
function iconHTML(kind,id,cls='objectIcon'){const src=iconSrc(kind,id);return src?`<img class="${cls}" src="${esc(src)}" alt="" loading="lazy">`:`<span class="${cls} iconFallback" aria-hidden="true">${esc(String(id||'?').slice(0,1))}</span>`;}
const formatPower=x=>E.fmt(x);
const esc=x=>String(x??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const clone=o=>JSON.parse(JSON.stringify(o));
const n=(v,f=0)=>Number.isFinite(Number(v))?Number(v):f;
const COLORS={Water:{label:'Yellow',cls:'yellow'},Fire:{label:'Purple',cls:'purple'},Earth:{label:'Green',cls:'green'}};
const colorDot=(elt)=>COLORS[elt]?`<span class="elementDot ${COLORS[elt].cls}" aria-label="${COLORS[elt].label}"></span>`:'';
const blankEquip=()=>({id:'',trackIndex:0,peculiarity:0,history:0,arcane:0,awakening:0,arcaneStat:'Atk',historyStat:'HP',runes:['','','']});
function itemRows(kind,id){return DB.BattleStatPresets.EquipablePresets[DB[kind]?.[id]?.PresetTrack]||[];}
function rarityRank(kind,id){const d=DB[kind]?.[id]||{},r=d.Rarity;if(kind==='Spirit')return n(String(r).replace(/^R/,''));return typeof r==='number'?r:({SSR:11,SR:10,R:9}[r]||0);}
function spiritMax(id){const d=DB.Spirit[id],p=DB.BattleStatPresets.SpiritItemPresets[d?.Rarity],s=DB.BattleStatPresets.SpiritItemScalars[String(p?.LevelTrack)]||{};return Math.min(CAPS.spirit,Math.max(1,...Object.keys(s).map(Number)));}
function itemName(kind,id){return String(L.items?.[kind]?.[id]?.name||'Name unavailable').replace(/\s*\((Fire|Water|Earth)\)\s*$/,'');}
function compareItems(kind,a,b){return rarityRank(kind,b)-rarityRank(kind,a)||(itemRows(kind,b)[0]?.Level||0)-(itemRows(kind,a)[0]?.Level||0)||itemName(kind,a).localeCompare(itemName(kind,b),undefined,{numeric:true})||a.localeCompare(b);}
function rarityLabel(kind,id){const r=DB[kind]?.[id]?.Rarity;if(kind==='Spirit')return r==='R12'?'SSR · Event':`Tier ${String(r).slice(1)}`;return typeof r==='number'?(['I','H','G','F','E','D','C','B','A','R','SR','SSR'][r]||`Tier ${r}`):r||'';}
const displayItem=(kind,id,item=null)=>{
 if(!id)return 'Unequipped';const d=DB?.[kind]?.[id];if(!d)return id;
 const rows=itemRows(kind,id);
 const level=rows[0]?.Level,rarity=rarityLabel(kind,id),name=itemName(kind,id);
 return [rarity,level!==undefined?`Lv. ${level}`:'',name].filter(Boolean).join(' - ');
};
const spiritCategory=sp=>DB.Spirit[sp?.id]?.Stat||sp?.category||'';
const isSelectable=(kind,id,slot)=>['PostCard','Accessory','SubAccessory'].includes(kind)&&equipTrackCap(kind,id)<0?false:kind==='Monster'?(DB[kind][id].Visible!==false||id==='AliceReg'||id==='AzukiReg'):kind==='PostCard'&&DB.PostCard[id]?.LinkTarget===char().monsterId?true:E.equipmentAllowed(DB,char(),kind,id,slot);
const isGearKind=kind=>['PostCard','Accessory','SubAccessory'].includes(kind);
const compatibleGear=(kind,id,slot)=>isGearKind(kind)&&(kind==='PostCard'&&DB.PostCard[id]?.LinkTarget===char().monsterId||E.equipmentAllowed(DB,char(),kind,id,slot));
const progressionLocked=(kind,id,slot)=>compatibleGear(kind,id,slot)&&equipTrackCap(kind,id)<0;
const equipmentLockLabel=(kind,id)=>{const rows=itemRows(kind,id);return rows.length?`Locked · Requires Leader Lv. ${Math.max(1,Math.min(...rows.map(r=>r.Level))-CAPS.equipmentMargin)}`:'Locked · No equipment level data';};
const options=(kind,item=null,slot=null)=>Object.keys(DB[kind]).filter(id=>isSelectable(kind,id,slot)||id===item?.id||progressionLocked(kind,id,slot)).map(id=>{const allowed=isSelectable(kind,id,slot),locked=progressionLocked(kind,id,slot);return [id,displayItem(kind,id)+(allowed?'':locked?' — '+equipmentLockLabel(kind,id):' [incompatible legacy selection]'),!allowed]}).sort((a,b)=>compareItems(kind,a[0],b[0]));
const selection=(rows,value,attrs,placeholder='None')=>`<select ${attrs}><option value="">${esc(placeholder)}</option>${rows.map(([id,label,disabled])=>`<option value="${esc(id)}" ${id===value?'selected':''} ${disabled?'disabled':''}>${esc(label)}</option>`).join('')}</select>`;
const quickButtons=(zero=true)=>`<div class="quickRow">${(zero?[0,50,100]:[50,100]).map(v=>`<button type="button" class="quickBtn" data-quick="${v}">${v===100?'MAX':v+'%'}</button>`).join('')}</div>`;
const numberInput=(label,value,attrs,min=0,max=280,step=1,quick=true)=>`<div class="field"><label><span>${esc(label)}</span><input type="number" value="${esc(value)}" min="${min}" max="${max}" step="${step}" ${attrs}></label>${quick?quickButtons():''}</div>`;
function starInput(label,value,attrs){return `<div class="field awakeningField"><span class="fieldLabel">${esc(label)} <b>${Math.max(0,Math.min(4,n(value)))}/4</b></span><div class="stars" role="group" aria-label="${esc(label)}">${[1,2,3,4].map(i=>`<button type="button" class="starBtn ${i<=value?'filled':''}" data-star="${i}" ${attrs} aria-label="Awakening ${i}" aria-pressed="${i<=value}">${i<=value?'★':'☆'}</button>`).join('')}<button type="button" class="quickBtn" data-star="0" ${attrs}>0%</button></div></div>`;}
function linkedMemory(id){return Object.keys(DB.PostCard).filter(k=>DB.PostCard[k].LinkTarget===id).sort((a,b)=>compareItems('PostCard',a,b))[0]||'';}
function gemFamilies(){const families={};for(const [id,d] of Object.entries(DB.Gem)){const f=d.FamilyName;(families[f]??=[]).push({id,level:d.Level,stat:DB.BattleStatPresets.GemPresets[id]?.Stat});}for(const [family,rows] of Object.entries(families))families[family]=rows.filter(x=>x.level<=CAPS.rune).sort((a,b)=>a.level-b.level);return families;}
const SET_TIERS={"Divine": "SSS", "Dragon": "SS", "Rune": "S", "Adamantite": "AAA", "Mithril": "AA", "Crystal": "A", "Platinum": "BBB", "Gold": "BB", "Silver": "B", "Steel": "C", "Common": "Common"};
const setTier=id=>SET_TIERS[id]||id||'No set';
function gemFamily(id){return DB.Gem[id]?.FamilyName||'';}
function gemMax(id){return gemFamilies()[gemFamily(id)]?.at(-1)?.id||id;}
function upgradeRankCap(){return Math.max(1,Math.min(CAPS.leader,DB.Peculiarity.length,Math.trunc(n(ROSTER.account.leader,1))));}
function equipTrackCap(kind,id){return E.maxEquipTrack(DB,kind,id,ROSTER.account.leader);}
function clearLockedUpgrades(item){item.trackIndex=0;item.peculiarity=0;item.history=0;item.arcane=0;item.runes=['','',''];}
function maxItem(item,kind){if(!DB[kind]?.[item.id])return;const cap=equipTrackCap(kind,item.id);if(cap<0)return;item.trackIndex=cap;if(!E.equipmentProgressionEligible(DB,item,kind)){clearLockedUpgrades(item);return;}item.peculiarity=upgradeRankCap();item.history=CAPS.history;item.arcane=CAPS.arcane;if(kind==='PostCard')item.awakening=CAPS.awakening;item.runes=E.runeEligible(DB,item,kind)?(item.runes||['','','']).map(id=>id?gemMax(id):''):['','',''];}
function replaceItem(item,id,keepRunes=false){if(item.id===id)return;const runes=keepRunes?clone(item.runes||['','','']):['','',''];Object.assign(item,blankEquip(),{id,runes});}
const shortStat=s=>({Strength:'STR',Vitality:'VIT',WillPower:'TEN',Intelligence:'INT',HP:'HP',Atk:'ATK',PAtk:'P ATK',PDef:'P DEF',MAtk:'S ATK',MDef:'S DEF'}[s]||s);
function itemCard(slot,title,kind,item){
 const def=DB[kind]?.[item.id],rows=itemRows(kind,item.id),trackCap=def?equipTrackCap(kind,item.id):-1,link=kind==='PostCard'?linkedMemory(char().monsterId):'';
 let out=`<div class="itemCard"><div class="itemTop"><div class="itemIdentity">${iconHTML(kind,item.id,'equipIcon')}<div><h3>${esc(title)}</h3>${def?`<small>${esc(rarityLabel(kind,item.id))}</small>`:''}</div></div><div class="actions">${def?`<button type="button" class="quickBtn" data-max-item="${slot}" ${trackCap<0?'disabled':''}>MAX</button>`:''}<button type="button" class="ghost iconBrowse" data-browse-kind="${kind}" data-browse-slot="${slot}">Browse</button></div></div><div class="field"><label><span>${kind==='PostCard'?'Memory':kind==='Accessory'?'Weapon':'Equipment'}</span>${selection(options(kind,item,slot),item.id,`data-equip="${slot}" data-property="id"`,'Unequipped')}</label></div>`;
 if(isGearKind(kind))out+=`<p class="fine">Leader Lv. ${ROSTER.account.leader} · equippable ${kind==='Accessory'?'weapon level':'level'} ${E.equipmentLevelCap(ROSTER.account.leader)}. Locked compatible items show their Leader requirement.</p>`;
 if(kind==='PostCard')out+=`<button type="button" class="ghost linkedMemoryBtn" id="linkedMemoryBtn" ${link&&isSelectable('PostCard',link,slot)?'':'disabled'}>${link?(item.id===link?'Linked Memory · ':'Equip linked Memory · ')+esc(itemName('PostCard',link))+(progressionLocked('PostCard',link,slot)?' — '+equipmentLockLabel('PostCard',link):''):'No linked Memory available'}</button>`;
 if(def&&!isSelectable(kind,item.id,slot))out+=`<p class="hint invalidEquip">${esc(progressionLocked(kind,item.id,slot)?equipmentLockLabel(kind,item.id):'Incompatible item — replace or unequip.')}</p>`;
 if(def){const i=Math.max(0,Math.min(rows.length-1,n(item.trackIndex))),r=rows[i]||{},progressionStats=E.equipmentProgressionStats(DB,kind,item),eligible=E.equipmentProgressionEligible(DB,item,kind),locked=eligible?'':' disabled';
  out+=`<div class="meta"><strong>Lv. ${esc(r.Level)}</strong> · ${esc(setTier(r.Set))}${kind==='PostCard'&&def.LinkTarget===char().monsterId?' · Linked':''}</div>`;
  out+=`<div class="field"><label><span>Item Level</span><select data-equip="${slot}" data-property="trackIndex" data-min="0" data-max="${Math.max(0,trackCap)}" ${trackCap<0||!eligible||rows.length===1?'disabled':''}>${rows.map((r,i)=>`<option value="${i}" ${n(item.trackIndex)===i?'selected':''} ${i>trackCap?'disabled':''}>Lv. ${esc(r.Level)}${r.Evolution?' · Evo '+esc(r.Evolution):''} · ${esc(setTier(r.Set))}${i>trackCap?' — Locked · Requires Leader Lv. '+Math.max(1,r.Level-CAPS.equipmentMargin):''}</option>`).join('')}</select></label>${eligible&&rows.length>1?quickButtons():''}</div>`;
  out+=`<p class="fine">Equippable level cap: ${E.equipmentLevelCap(ROSTER.account.leader)} · Resolve and Aura cap: 40</p>`;
  out+=`<div class="grid2">${numberInput('Upgrade Rank',item.peculiarity,`data-equip="${slot}" data-property="peculiarity"${locked}`,0,eligible?upgradeRankCap():1,1,eligible)}${kind==='PostCard'?starInput('Awakening',item.awakening,`data-equip="${slot}" data-property="awakening"`):'<div></div>'}${numberInput('Resolve'+(progressionStats?' · '+shortStat(progressionStats.history):''),item.history,`data-equip="${slot}" data-property="history"${locked}`,0,eligible?CAPS.history:0,1,eligible)}${numberInput('Aura'+(progressionStats?' · '+shortStat(progressionStats.arcane):''),item.arcane,`data-equip="${slot}" data-property="arcane"${locked}`,0,eligible?CAPS.arcane:0,1,eligible)}</div>`;
  if(n(item.trackIndex)>trackCap)out+=`<p class="hint invalidEquip">Item level exceeds equippable level ${E.equipmentLevelCap(ROSTER.account.leader)}. ${trackCap<0?'Replace or unequip this item.':'Use MAX or lower its level.'}</p>`;
  if(n(item.history)>CAPS.history||n(item.arcane)>CAPS.arcane)out+=`<p class="hint invalidEquip">Resolve and Aura cap at 40. Use MAX or lower the value.</p>`;
  if(n(item.peculiarity)>upgradeRankCap())out+=`<p class="hint invalidEquip">Saved Upgrade Rank exceeds Leader Level ${upgradeRankCap()}. Use MAX or lower the rank.</p>`;
  if(!eligible)out+=`<p class="fine">Equipment leveling, Upgrade Rank, Resolve and Aura locked. Requires R or higher rarity and item level 100 or higher.</p>${n(item.trackIndex)!==0||n(item.peculiarity)>1||n(item.history)!==0||n(item.arcane)!==0?`<p class="hint invalidEquip">Saved upgrades are not eligible on this item.</p><button type="button" class="quickBtn" data-clear-upgrades="${slot}">Clear locked upgrades</button>`:''}`;
  const runeEligible=E.runeEligible(DB,item,kind);
  if(!runeEligible){out+=`<div class="runes"><div class="runeHeading"><h4>Runes</h4><span class="fine">Locked</span></div><p class="fine">Requires R or higher rarity and item level 100 or higher.</p>${(item.runes||[]).some(Boolean)?`<p class="hint invalidEquip">Saved Runes are not eligible on this item.</p><button type="button" class="quickBtn" data-clear-runes="${slot}">Clear Runes</button>`:''}</div>`;}
  else {
  const families=gemFamilies(),familyOptions=Object.entries(families).map(([id,rs])=>[id,shortStat(rs[0].stat)]).sort((a,b)=>a[1].localeCompare(b[1]));
  out+=`<div class="runes"><div class="runeHeading"><h4>Runes</h4><button type="button" class="quickBtn" data-max-runes="${slot}">MAX runes</button></div><div class="runeGrid">${[0,1,2].map(i=>{const id=item.runes?.[i]||'',family=gemFamily(id),rs=families[family]||[],level=DB.Gem[id]?.Level||1;return `<div class="runeSlot"><span class="runeNumber">Rune ${i+1}</span><div class="runeSelectWrap">${iconHTML('Gem',id,'runeIcon')}<div class="field">${selection(familyOptions.filter(([f])=>f===family||E.runeAllowed(DB,item,families[f][0].id,i)),family,`data-equip="${slot}" data-rune-family="${i}" aria-label="Rune ${i+1} type"`,'None')}</div></div>${id&&!E.runeAllowed(DB,item,id,i)?'<small class="invalidEquip">Duplicate rune — replace or clear</small>':''}${family?`<div class="field runeLevel"><label><span>Level · +${formatPower(DB.BattleStatPresets.GemPresets[id]?.Amount||0)}</span><select data-equip="${slot}" data-rune-level="${i}" data-min="${rs[0].level}" data-max="${rs.at(-1).level}">${rs.map(g=>`<option value="${g.level}" ${g.level===level?'selected':''}>Lv. ${g.level}</option>`).join('')}</select></label>${quickButtons()}</div>`:''}</div>`;}).join('')}</div></div>`;
  }
 }
 return out+'</div>';
}
function ssrAccessory(c,i){const stat=spiritCategory(c.spirits[i]);return Object.keys(DB.Spirit).filter(id=>DB.Spirit[id].Stat===stat&&DB.Spirit[id].Rarity==='R12'&&E.equipmentAllowed(DB,c,'Spirit',id,i)).sort((a,b)=>compareItems('Spirit',a,b))[0]||'';}
function statIcon(stat){const id=Object.keys(DB.BattleStatPresets.GemPresets).find(id=>DB.BattleStatPresets.GemPresets[id].Stat===stat&&iconSrc('Gem',id));return id?`<img class="statIcon" src="${esc(iconSrc('Gem',id))}" alt="">`:'';}
function statSelection(rows,value,attrs,placeholder){return `<div class="statSelect">${statIcon(value)}${selection(rows,value,attrs,placeholder)}</div>`;}
function spiritCard(sp,i){const c=char();
  const stat=spiritCategory(sp);
  const cats=Object.entries(E.SPIRIT_CATEGORIES).filter(([k])=>E.spiritCategoryAllowed(DB,c,k,i)||k===stat).map(([k,label])=>[k,label+(E.spiritCategoryAllowed(DB,c,k,i)?'':' [duplicate — replace]')]);
  const opts=options('Spirit',sp,i).filter(([id])=>DB.Spirit[id]?.Stat===stat);
  const ssr=ssrAccessory(c,i);
  return `<div class="spiritCard"><div class="itemTop"><div class="itemIdentity">${iconHTML('Spirit',sp.id,'equipIcon')}<h3>Accessory ${i+1}</h3></div><button type="button" class="iconBrowse ghost" data-browse-kind="Spirit" data-browse-spirit="${i}" ${stat?'':'disabled'}>Browse</button></div><div class="field"><label><span>Buff category</span>${statSelection(cats,stat,`data-spirit="${i}" data-property="category"`,'Choose a category')}</label></div><div class="accessoryPick"><div class="field"><label><span>Accessory item</span>${selection(opts,sp.id,`data-spirit="${i}" data-property="id" ${stat?'':'disabled'}`,'None')}</label></div><button type="button" class="quickBtn accessoryMax" data-max-spirit="${i}" ${ssr?'':'disabled'} title="Equip and maximize SSR accessory for this category">MAX</button></div>${sp.id?`<div class="meta">${esc(displayItem('Spirit',sp.id))}</div>${numberInput('Accessory Level',sp.level,`data-spirit="${i}" data-property="level"`,1,spiritMax(sp.id)).replace('data-quick="100">MAX','data-quick="100">100%')}`:''}</div>`;
}

function slotKind(slot){return slot==='memory'?'PostCard':slot==='main'?'Accessory':'SubAccessory';}
function equipAt(slot){return slot==='memory'?character.memory:slot==='main'?character.main:character.subs[Number(slot.slice(-1))];}
const clamp=(value,min,max)=>Math.max(min,Math.min(max,Math.trunc(n(value,min))));
function setLevel(requested){const maxLB=E.maxLimitBreak(DB,character.monsterId);const level=clamp(requested,1,E.maxCharacterLevel(DB,character.monsterId,maxLB));let lb=clamp(character.limitBreak,0,maxLB);while(lb<maxLB&&level>E.maxCharacterLevel(DB,character.monsterId,lb))lb++;character.limitBreak=lb;character.level=level;}
function setLimitBreak(requested){character.limitBreak=clamp(requested,0,E.maxLimitBreak(DB,character.monsterId));character.level=clamp(character.level,1,E.maxCharacterLevel(DB,character.monsterId,character.limitBreak));}
function change(ds,value){
 if(ds.equip){const item=equipAt(ds.equip),kind=slotKind(ds.equip),key=ds.property;if(!item)return false;
  if(ds.runeFamily!==undefined||ds.runeLevel!==undefined||ds.rune!==undefined){if(!E.runeEligible(DB,item,kind))return false;const i=Number(ds.runeFamily??ds.runeLevel??ds.rune);if(!Number.isInteger(i)||i<0||i>2)return false;const old=item.runes[i];let candidate;
   if(ds.runeFamily!==undefined){const rows=gemFamilies()[value];if(value&&!rows?.length)return false;candidate=rows?.find(x=>x.level===DB.Gem[old]?.Level)?.id||rows?.[0]?.id||'';}
   else if(ds.runeLevel!==undefined){candidate=gemFamilies()[gemFamily(old)]?.find(x=>x.level===Number(value))?.id;if(!candidate)return false;}else candidate=value;
   if(!E.runeAllowed(DB,item,candidate,i,kind))return false;item.runes[i]=candidate;return true;}
  if(key==='id'){if(value&&!isSelectable(kind,value,ds.equip))return false;replaceItem(item,value);return true;}
  if(key==='awakening'&&kind==='PostCard'){item.awakening=clamp(value,0,4);return true;}
  if(!E.equipmentProgressionEligible(DB,item,kind)||equipTrackCap(kind,item.id)<0)return false;
  const caps={trackIndex:equipTrackCap(kind,item.id),peculiarity:upgradeRankCap(),history:CAPS.history,arcane:CAPS.arcane};if(!Object.hasOwn(caps,key))return false;item[key]=clamp(value,0,caps[key]);return true;
 }
 if(ds.spirit!==undefined){const i=Number(ds.spirit),item=character.spirits[i],key=ds.property;if(!item)return false;
  if(key==='category'){if(value&&!E.spiritCategoryAllowed(DB,character,value,i))return false;if(value!==spiritCategory(item)){item.id='';item.level=1;}item.category=value;return true;}
  if(key==='id'){if(value&&(!isSelectable('Spirit',value,i)||DB.Spirit[value].Stat!==spiritCategory(item)))return false;item.category=spiritCategory(item);if(item.id!==value)item.level=1;item.id=value;return true;}
  if(key==='level'&&item.id){item.level=clamp(value,1,spiritMax(item.id));return true;}
 }
 return false;
}
function action(ds,id){if(ds.maxItem){maxItem(equipAt(ds.maxItem),slotKind(ds.maxItem));return true;}if(ds.clearUpgrades){const item=equipAt(ds.clearUpgrades);if(!E.equipmentProgressionEligible(DB,item,slotKind(ds.clearUpgrades)))clearLockedUpgrades(item);return true;}if(ds.clearRunes){equipAt(ds.clearRunes).runes=['','',''];return true;}if(ds.maxRunes){const item=equipAt(ds.maxRunes);if(E.runeEligible(DB,item,slotKind(ds.maxRunes)))item.runes=item.runes.map(id=>id?gemMax(id):'');return true;}if(ds.maxSpirit!==undefined){const i=Number(ds.maxSpirit),id=ssrAccessory(character,i);if(id)Object.assign(character.spirits[i],{id,category:DB.Spirit[id].Stat,level:spiritMax(id)});return true;}if(id==='linkedMemoryBtn'){const link=linkedMemory(character.monsterId);if(link&&isSelectable('PostCard',link,'memory'))replaceItem(character.memory,link,true);return true;}if(ds.star!==undefined)return change(ds,ds.star);return false;}
function quickValue(el,pct){const min=n(el.min||el.dataset.min),max=n(el.max||el.dataset.max);if(el.dataset.property==='trackIndex'&&pct===50){const item=equipAt(el.dataset.equip),kind=slotKind(el.dataset.equip),rs=itemRows(kind,item.id).slice(0,equipTrackCap(kind,item.id)+1);if(rs.length){const target=rs.at(-1).Level/2;return rs.reduce((best,r,i)=>Math.abs(r.Level-target)<Math.abs(rs[best].Level-target)?i:best,0);}}return pct===0?min:Math.max(min,Math.round(max*pct/100));}
function browse(kind,slot,query=''){const selected=kind==='Spirit'?character.spirits[Number(slot)]?.id:equipAt(slot)?.id;const rows=options(kind,{id:selected},slot).filter(([id,label])=>[id,label].join(' ').toLowerCase().includes(query.toLowerCase())&&(kind!=='Spirit'||DB.Spirit[id].Stat===spiritCategory(character.spirits[Number(slot)])));return rows.map(([id,label,disabled])=>({id,label,disabled,selected:id===selected,icon:iconHTML(kind,id,'choiceIcon')}));}
return {itemCard,spiritCard,change,action,quickValue,browse,setLevel,setLimitBreak,linkedMemory,isSelectable,spiritMax,displayItem,numberInput,starInput};
}
// Delegate so dynamically rendered character and leader inputs receive the same behavior.
let firstPointer=null;
function numeric(el){return el?.matches?.('input[type="number"]:not([readonly]):not([disabled])');}
function highlight(el){try{el.select();}catch(_){/* Some user agents do not implement number selection. */}}
if(typeof document!=='undefined')document.addEventListener('focusin',e=>{if(numeric(e.target))highlight(e.target);});
if(typeof document!=='undefined')document.addEventListener('pointerdown',e=>{firstPointer=numeric(e.target)&&document.activeElement!==e.target?e.target:null;});
if(typeof document!=='undefined')document.addEventListener('click',e=>{if(firstPointer===e.target){highlight(e.target);firstPointer=null;}});
function potentialPercent(value,max){return max>0?Math.round(Number(value)/max*10000)/100:0;}
function potentialRaw(percent,max){return Math.round(Math.max(0,Math.min(100,Number(percent)||0))*max/100);}
function potentialPercentField(value,max,attrs,disabled=false){return '<label class="potentialPercentField">Potential (% of leader cap)<input type="number" min="0" max="100" step="0.01" value="'+potentialPercent(value,max)+'" '+attrs+(disabled?' disabled':'')+'><small>Maximum: '+Number(max).toLocaleString('en-US')+'</small></label>';}
window.ParanoizePlannerControls={create,potentialPercent,potentialRaw,potentialPercentField};
})();
