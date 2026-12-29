/* Paranoize Lab v0.4 — multi-character UI. Game identifiers are never translated in saved data. */
const E=window.ParanoizeEngine;
const L=window.ParanoizeLocalization||{items:{},characters:{}};
const RESEARCH=window.ParanoizeResearchData||[];
const ART=window.ParanoizeArt||{icons:{}};
const ICON_CATEGORY={Monster:'Character',PostCard:'Memory',Accessory:'MainEquipment',SubAccessory:'SubEquipment',Gem:'Rune',Spirit:'Accessory'};
function iconSrc(kind,id){if(!id)return '';return ART.icons?.[ICON_CATEGORY[kind]||kind]?.[id]||''}
function iconHTML(kind,id,cls='objectIcon'){const src=iconSrc(kind,id);return src?`<img class="${cls}" src="${esc(src)}" alt="" loading="lazy">`:`<span class="${cls} iconFallback" aria-hidden="true">${esc(String(id||'?').slice(0,1))}</span>`;}
let pickerContext=null;
function pickerTitle(ctx){return ctx?.kind==='Monster'?'Choose a character':ctx?.kind==='Gem'?'Choose a Rune':ctx?.kind==='Spirit'?'Choose an Accessory':ctx?.kind==='PostCard'?'Choose a Memory':ctx?.kind==='Accessory'?'Choose main equipment':'Choose sub-equipment'}
function openPicker(ctx){pickerContext=ctx;$('#assetPickerTitle').textContent=pickerTitle(ctx);$('#assetPicker').hidden=false;$('#assetSearch').value='';drawPicker();$('#assetSearch').focus();document.body.classList.add('pickerOpen')}
function closePicker(){pickerContext=null;$('#assetPicker').hidden=true;document.body.classList.remove('pickerOpen')}
function pickerLabel(kind,id){if(kind==='Monster')return humanCharacter(id);if(kind==='Gem')return `${L.items?.Gem?.[id]?.name||id} · +${DB.BattleStatPresets.GemPresets[id]?.Amount??0}`;return displayItem(kind,id)}
function drawPicker(){if(!pickerContext)return;const kind=pickerContext.kind,query=$('#assetSearch').value.trim().toLowerCase();const entries=Object.entries(DB[kind]).filter(([id,o])=>(isSelectable(kind,id,kind==='Spirit'?pickerContext.spirit:pickerContext.slot)||progressionLocked(kind,id,pickerContext.slot))&&(kind!=='Spirit'||o.Stat===spiritCategory(char().spirits[pickerContext.spirit]))).filter(([id])=>[id,pickerLabel(kind,id)].join(' ').toLowerCase().includes(query)).sort((a,b)=>compareItems(kind,a[0],b[0]));
 $('#assetPickerSummary').textContent=`${entries.length} matching ${pickerTitle(pickerContext).replace(/^Choose (a |an )?/,'').toLowerCase()} · click an available icon to select`;
 $('#assetGrid').innerHTML=(kind==='Monster'?'':`<button type="button" class="assetChoice noneChoice" data-iconpick=""><span class="choiceIcon emptyIcon">✕</span><strong>None / unequipped</strong><small>Clear this slot</small></button>`)+entries.map(([id,d])=>`<button type="button" class="assetChoice ${pickerContext.selected===id?'chosen':''}" data-iconpick="${esc(id)}" ${progressionLocked(kind,id,pickerContext.slot)?'disabled':''}>${iconHTML(kind,id,'choiceIcon')}<strong>${kind==='Monster'?colorDot(d.Element):kind==='Accessory'?colorDot(E.WEAPON_ELEMENT[d.Type]):''}${esc(pickerLabel(kind,id))}</strong><small>${esc(progressionLocked(kind,id,pickerContext.slot)?equipmentLockLabel(kind,id):rarityLabel(kind,id))}</small></button>`).join('');
}
function selectFromPicker(id){if(!pickerContext)return;const ctx=pickerContext;closePicker();if(ctx.kind==='Monster'){$('#newMonster').value=id||$('#newMonster').options[0]?.value;drawNewMonsterPreview();return}
 const sel=ctx.rune!==undefined?document.querySelector(`select[data-equip="${ctx.slot}"][data-rune="${ctx.rune}"]`):ctx.spirit!==undefined?document.querySelector(`select[data-spirit="${ctx.spirit}"][data-property="id"]`):document.querySelector(`select[data-equip="${ctx.slot}"][data-property="id"]`);
 if(sel){if(id&&!Array.from(sel.options).some(o=>o.value===id&&!o.disabled))return;sel.value=id;sel.dispatchEvent(new Event('change',{bubbles:true}))}
}
function drawNewMonsterPreview(){const id=$('#newMonster').value;if(!id||!DB.Monster[id])return;const d=DB.Monster[id];$('#newMonsterPreview').innerHTML=`${iconHTML('Monster',id,'newCharIcon')}<div><strong>${colorDot(d.Element)} ${esc(humanCharacter(id))}</strong><small>${esc(d.Rarity)} · ${esc(COLORS[d.Element]?.label||d.Element)}</small></div>`}

const $=selector=>document.querySelector(selector);
const formatPower=x=>E.fmt(x);
const esc=x=>String(x??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const clone=o=>JSON.parse(JSON.stringify(o));
const n=(v,f=0)=>Number.isFinite(Number(v))?Number(v):f;
const COLORS={Water:{label:'Yellow',cls:'yellow'},Fire:{label:'Purple',cls:'purple'},Earth:{label:'Green',cls:'green'}};
const colorDot=(elt)=>COLORS[elt]?`<span class="elementDot ${COLORS[elt].cls}" aria-label="${COLORS[elt].label}"></span>`:'';
const blankEquip=()=>({id:'',trackIndex:0,peculiarity:0,history:0,arcane:0,awakening:0,arcaneStat:'Atk',historyStat:'HP',runes:['','','']});
const blankBase=()=>Object.fromEntries(E.BASE.map(s=>[s,{fixed:0,rankScaled:0,percent:0}]));
const blankDerived=()=>Object.fromEntries(E.DERIVED.map(s=>[s,{fixed:0,rankScaled:0,percent:0,campus:0}]));
const blankResearch=()=>Object.fromEntries(RESEARCH.map(x=>[x.id,{level:0,mode:'auto'}]));
let DB=null, ROSTER=null, ACTIVE=null, RESULT=null, logEntries=[], busyRendering=false, saveTimer=null, saving=Promise.resolve(), localFallback=false;
let seq=1;
function humanCharacter(id){return L.characters?.[id]?.displayName||"Name unavailable";}
function monsterName(id){const m=DB.Monster[id];return `${m?.Rarity||'?'} · ${humanCharacter(id)}${m?.Visible===false&&id!=='AzukiReg'?' · Preview':''}`;}
const CAPS={...E.NATIVE_CAPS,awakening:4,research:840};

function connectionSeeds(){return clone(window.ParanoizeConnectionObservations?.definitions||[]);}
function defaultAccount(){return {connectionMode:'sets',connections:{definitions:E.mergeConnectionSeeds(DB,{definitions:[]},connectionSeeds()).definitions,selected:[]},leader:1,finalBaseScalar:1,research:blankResearch(),baseOverrides:blankBase(),derivedOverrides:blankDerived()};}
function newCharacter(monsterId){return {saveId:`build-${Date.now()}-${seq++}`,monsterId,nickname:'',level:1,limitBreak:0,awakening:0,potential:0,warWins:0,memory:blankEquip(),main:blankEquip(),subs:[blankEquip(),blankEquip()],spirits:[{id:'',level:1},{id:'',level:1},{id:'',level:1}],reference:{}};}
function defaultRoster(){const c=newCharacter('MinamiSwim');return {schemaVersion:1,app:'Paranoize Lab v0.6.7',account:defaultAccount(),characters:[c],activeId:c.saveId};}
function normalizeRoster(roster){if(!roster||roster.schemaVersion!==1||!Array.isArray(roster.characters)||!roster.account)throw Error('Unsupported roster file');
 const a=roster.account,connections=E.mergeConnectionSeeds(DB,a.connections,connectionSeeds());
 const selected=Array.isArray(connections.selected)?connections.selected:E.connectionTotals(DB,connections).active;
 roster.app='Paranoize Lab v0.6.7';
 roster.account={...defaultAccount(),...a,connections:{definitions:connections.definitions,selected},leader:Math.max(1,Math.min(CAPS.leader,n(a.leader,1))),research:Object.fromEntries(RESEARCH.map(r=>[r.id,E.normalizeResearch(DB,r.id,a.research?.[r.id])]))};
 roster.characters=roster.characters.filter(c=>c&&DB.Monster[c.monsterId]&&typeof c.saveId==='string').map(c=>({...newCharacter(c.monsterId),...c,subs:Array.isArray(c.subs)&&c.subs.length===2?c.subs:[blankEquip(),blankEquip()],spirits:Array.isArray(c.spirits)&&c.spirits.length===3?c.spirits:[{id:'',level:1},{id:'',level:1},{id:'',level:1}],nickname:c.nickname==='Verified Minami'?'':c.nickname||'',reference:c.reference||{}}));
 if(!roster.characters.length){const c=newCharacter('MinamiSwim');roster.characters.push(c)}
 if(!roster.characters.some(c=>c.saveId===roster.activeId))roster.activeId=roster.characters[0].saveId;
 return ParanoizeAccountTools.normalize(roster);
}
const char=()=>ROSTER.characters.find(c=>c.saveId===ROSTER.activeId)||ROSTER.characters[0];
const accountFor=c=>c===char()?ROSTER.account:(c.buildAccount||ROSTER.account);
const stateFor=(c)=>({...c,...accountFor(c),monsterId:c.monsterId});
function rememberAccount(){const c=char();if(!c)return;c.buildAccount=clone(ROSTER.account);c.buildLeaderProfileId=ROSTER.leaderProfileId||null;c.buildLeaderName=ROSTER.leaderName||'';}
function restoreAccount(c){ROSTER.account=ParanoizeLeaderProfiles.normalize(DB,E,c.buildAccount||ROSTER.account,connectionSeeds());ROSTER.leaderProfileId=c.buildLeaderProfileId||null;ROSTER.leaderName=c.buildLeaderName||'';}
function initializeBuildAccounts(){
 for(const c of ROSTER.characters){if(!c.buildAccount){c.buildAccount=clone(ROSTER.account);c.buildLeaderProfileId=ROSTER.leaderProfileId||null;c.buildLeaderName=ROSTER.leaderName||'';}}
 restoreAccount(char());
}
let profileMount=0;
function mountBuildAccount(){const stamp=++profileMount;ParanoizeLeaderProfiles.mount(document.getElementById('sharedAccountSetup'),{selected:ROSTER.leaderProfileId||'',getAccount:()=>ROSTER.account,onApply:(a,p)=>{if(stamp!==profileMount)return;ROSTER.account=ParanoizeLeaderProfiles.normalize(DB,E,a,connectionSeeds());ROSTER.leaderProfileId=p.id;ROSTER.leaderName=p.name;renderAll();queueSave();},onSave:p=>{if(stamp!==profileMount)return;ROSTER.leaderProfileId=p.id;ROSTER.leaderName=p.name;renderAll();queueSave();}});}
function selectBuild(id){rememberAccount();ROSTER.activeId=id;restoreAccount(char());renderAll();mountBuildAccount();}
function hashContext(x){const s=JSON.stringify(x,(_key,v)=>v&&typeof v==="object"&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);let hash=2166136261;for(let i=0;i<s.length;i++)hash=Math.imul(hash^s.charCodeAt(i),16777619);return (hash>>>0).toString(36);}
function fingerprint(c){const v=ParanoizeAccounts.cleanBuild(c);delete v.saveId;delete v.nickname;return hashContext(v);}
async function refreshSharedBuilds(){
 ParanoizeAccountTools.normalize(ROSTER);
 const w=await ParanoizeLeaderProfiles.workspace();let added=0;const profileRows=ParanoizeLeaderProfiles.rows(w);for(const c of ROSTER.characters)if(!c.buildLeaderName&&c.buildLeaderProfileId)c.buildLeaderName=profileRows.find(p=>p.id===c.buildLeaderProfileId)?.name||'';
 for(const row of w.characterBuilds||[]){
  if(!DB.Monster[row.character?.monsterId]||!row.account)continue;
  let existing=ROSTER.characters.find(c=>c.sharedBuildId===row.id);
  // Pair a previously exported reusable build with its identical legacy analyzer copy.
  if(!existing){
   const legacy=ROSTER.characters.find(c=>!c.sharedBuildId&&c.saveId===row.character.saveId&&fingerprint(c)===fingerprint(row.character)&&hashContext(c.buildAccount)===hashContext(ParanoizeLeaderProfiles.normalize(DB,E,row.account,connectionSeeds())));
   if(legacy){legacy.sharedBuildId=row.id;legacy.sharedSavedAt=row.savedAt;legacy.sharedFingerprint=fingerprint(legacy);legacy.sharedAccountFingerprint=hashContext(legacy.buildAccount);legacy.buildLeaderProfileId=row.leaderProfileId||legacy.buildLeaderProfileId||null;legacy.buildLeaderName=row.leaderName||legacy.buildLeaderName||'';existing=legacy;}
  }
  if(existing&&existing.sharedSavedAt===row.savedAt)continue;
  let replaceIndex=-1,originalId=existing?.saveId,originalFolder=originalId?ParanoizeAccountTools.folder(ROSTER,originalId):"";
  if(existing){
   // Preserve local edits when an external update arrives.
   if(fingerprint(existing)!==existing.sharedFingerprint||hashContext(existing.buildAccount)!==existing.sharedAccountFingerprint){
    const wasActive=existing.saveId===ROSTER.activeId;
    delete existing.sharedBuildId;delete existing.sharedSavedAt;delete existing.sharedFingerprint;delete existing.sharedAccountFingerprint;existing.nickname=(existing.nickname||humanCharacter(existing.monsterId))+' (local draft)';existing.saveId='draft-'+ParanoizeAccounts.id();ParanoizeAccountTools.move(ROSTER,existing.saveId,originalFolder);delete ROSTER.rosterFolderByBuild?.[originalId];originalId=null;if(wasActive)ROSTER.activeId=existing.saveId;
   }else replaceIndex=ROSTER.characters.indexOf(existing);
  }
  const c={...newCharacter(row.character.monsterId),...ParanoizeAccounts.cleanBuild(row.character),saveId:originalId||'shared-'+row.id,nickname:row.name,buildAccount:ParanoizeLeaderProfiles.normalize(DB,E,row.account,connectionSeeds()),buildLeaderProfileId:row.leaderProfileId||null,buildLeaderName:row.leaderName||profileRows.find(p=>p.id===row.leaderProfileId)?.name||'',sharedBuildId:row.id,sharedSavedAt:row.savedAt};
  c.sharedFingerprint=fingerprint(c);c.sharedAccountFingerprint=hashContext(c.buildAccount);if(replaceIndex>=0)ROSTER.characters[replaceIndex]=c;else ROSTER.characters.push(c);if(originalFolder)ParanoizeAccountTools.move(ROSTER,c.saveId,originalFolder);added++;
 }
 const ids=new Set((w.characterBuilds||[]).map(r=>r.id));
 for(const c of ROSTER.characters)if(c.sharedBuildId&&!ids.has(c.sharedBuildId)){delete c.sharedBuildId;delete c.sharedSavedAt;delete c.sharedFingerprint;delete c.sharedAccountFingerprint;}
 return added;
}
function itemRows(kind,id){return DB.BattleStatPresets.EquipablePresets[DB[kind]?.[id]?.PresetTrack]||[];}
function rarityRank(kind,id){const d=DB[kind]?.[id]||{},r=d.Rarity;if(kind==='Spirit')return n(String(r).replace(/^R/,''));return typeof r==='number'?r:({SSR:11,SR:10,R:9}[r]||0);}
function spiritMax(id){const d=DB.Spirit[id],p=DB.BattleStatPresets.SpiritItemPresets[d?.Rarity],s=DB.BattleStatPresets.SpiritItemScalars[String(p?.LevelTrack)]||{};return Math.min(CAPS.spirit,Math.max(1,...Object.keys(s).map(Number)));}
function itemName(kind,id){return String(L.items?.[kind]?.[id]?.name||id).replace(/\s*\((Fire|Water|Earth)\)\s*$/,'');}
function compareItems(kind,a,b){return rarityRank(kind,b)-rarityRank(kind,a)||(itemRows(kind,b)[0]?.Level||0)-(itemRows(kind,a)[0]?.Level||0)||itemName(kind,a).localeCompare(itemName(kind,b),undefined,{numeric:true})||a.localeCompare(b);}
function rarityLabel(kind,id){const r=DB[kind]?.[id]?.Rarity;if(kind==='Spirit')return r==='R12'?'SSR · Event':`Tier ${String(r).slice(1)}`;return typeof r==='number'?(['I','H','G','F','E','D','C','B','A','R','SR','SSR'][r]||`Tier ${r}`):r||'';}
const displayItem=(kind,id,item=null)=>{
 if(!id)return 'Unequipped';const d=DB?.[kind]?.[id];if(!d)return id;
 const rows=itemRows(kind,id);
 const level=rows[0]?.Level,rarity=rarityLabel(kind,id),name=itemName(kind,id);
 return [rarity,level!==undefined?`Lv. ${level}`:'',name].filter(Boolean).join(' - ');
};
const spiritCategory=sp=>DB.Spirit[sp?.id]?.Stat||sp?.category||'';
const isSelectable=(kind,id,slot)=>['PostCard','Accessory','SubAccessory'].includes(kind)&&equipTrackCap(kind,id)<0?false:kind==='Monster'?(!window.ParanoizeCharacterReference?.isBoss(id)&&(DB[kind][id].Visible!==false||id==='AliceReg'||id==='AzukiReg')):kind==='PostCard'&&DB.PostCard[id]?.LinkTarget===char().monsterId?true:E.equipmentAllowed(DB,char(),kind,id,slot);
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
function validateUpgradeRanks(c){const cap=Math.max(1,Math.min(CAPS.leader,DB.Peculiarity.length,Math.trunc(n(accountFor(c).leader,1))));for(const [label,item] of [['Memory',c.memory],['Weapon',c.main],['Equipment 1',c.subs[0]],['Equipment 2',c.subs[1]]])if(item?.id&&n(item.peculiarity)>cap)throw Error(`${label}: Upgrade Rank ${item.peculiarity} exceeds Leader Level ${cap}. Use MAX or reduce the rank. Existing saved values are preserved.`);}
function equipTrackCap(kind,id){return E.maxEquipTrack(DB,kind,id,ROSTER.account.leader);}
function validateBuildCaps(c){
 validateUpgradeRanks(c);
 const check=(label,value,min,max)=>{if(!Number.isInteger(n(value,NaN))||n(value)<min||n(value)>max)throw Error(`${label}: ${value} is outside ${min}–${max}. Use MAX or adjust the value. Existing saved values are preserved.`);};
 check('Limit Break',c.limitBreak,0,E.maxLimitBreak(DB,c.monsterId));check('Character Level',c.level,1,E.maxCharacterLevel(DB,c.monsterId,c.limitBreak));
 for(const [label,item,kind] of [['Memory',c.memory,'PostCard'],['Weapon',c.main,'Accessory'],['Equipment 1',c.subs[0],'SubAccessory'],['Equipment 2',c.subs[1],'SubAccessory']])if(item?.id){
  const cap=E.maxEquipTrack(DB,kind,item.id,accountFor(c).leader);if(cap<0)throw Error(`${label}: item requires a higher Leader Level. Replace or unequip, or use MAX character.`);
  if(!Number.isInteger(n(item.trackIndex,NaN))||n(item.trackIndex)<0||n(item.trackIndex)>cap)throw Error(`${label}: equipped item level exceeds Leader Level + ${CAPS.equipmentMargin}. Use MAX or reduce the level.`);
  check(`${label} Resolve`,item.history??0,0,CAPS.history);check(`${label} Aura`,item.arcane??0,0,CAPS.arcane);
 }
 for(const [i,sp] of c.spirits.entries())if(sp.id)check(`Accessory ${i+1} level`,sp.level,1,spiritMax(sp.id));
}
function clearLockedUpgrades(item){item.trackIndex=0;item.peculiarity=0;item.history=0;item.arcane=0;item.runes=['','',''];}
function maxItem(item,kind){if(!DB[kind]?.[item.id])return;const cap=equipTrackCap(kind,item.id);if(cap<0)return;item.trackIndex=cap;if(!E.equipmentProgressionEligible(DB,item,kind)){clearLockedUpgrades(item);return;}item.peculiarity=upgradeRankCap();item.history=CAPS.history;item.arcane=CAPS.arcane;if(kind==='PostCard')item.awakening=CAPS.awakening;item.runes=E.runeEligible(DB,item,kind)?(item.runes||['','','']).map(id=>id?gemMax(id):''):['','',''];}
function replaceItem(item,id,keepRunes=false){if(item.id===id)return;const runes=keepRunes?clone(item.runes||['','','']):['','',''];Object.assign(item,blankEquip(),{id,runes});}
function maxCharacter(c){c.limitBreak=E.maxLimitBreak(DB,c.monsterId);c.level=E.maxCharacterLevel(DB,c.monsterId,c.limitBreak);c.awakening=CAPS.awakening;c.potential=E.maxPotential(DB,ROSTER.account.leader,c.monsterId);c.warWins=0;
 const linked=linkedMemory(c.monsterId);if(linked&&equipTrackCap('PostCard',linked)>=0)replaceItem(c.memory,linked,true);
 const choose=(kind,filter)=>Object.keys(DB[kind]).filter(id=>filter(DB[kind][id])&&DB[kind][id].Visible!==false&&equipTrackCap(kind,id)>=0).sort((a,b)=>compareItems(kind,a,b))[0]||'';
 const existing=DB.Accessory[c.main.id],weapon=existing?.PresetTrack==='SSR-ACC'&&equipTrackCap('Accessory',c.main.id)>=0&&E.WEAPON_ELEMENT[existing.Type]===DB.Monster[c.monsterId].Element?c.main.id:choose('Accessory',d=>E.WEAPON_ELEMENT[d.Type]===DB.Monster[c.monsterId].Element);
 if(!weapon)throw Error('No equippable compatible weapon');replaceItem(c.main,weapon,true);
 // Preserve the slot order of existing armor/shield so their Runes remain attached.
 const first=DB.SubAccessory[c.subs[0].id]?.Type==='Shld'?'Shld':'Armr';
 for(const [i,type] of [first,first==='Armr'?'Shld':'Armr'].entries()){const existing=DB.SubAccessory[c.subs[i].id],id=existing?.PresetTrack==='SSR-ACC'&&equipTrackCap('SubAccessory',c.subs[i].id)>=0&&existing.Type===type?c.subs[i].id:choose('SubAccessory',d=>d.Type===type);if(!id)throw Error('No equippable '+type);replaceItem(c.subs[i],id,true);}
 for(const [item,kind] of [[c.memory,'PostCard'],[c.main,'Accessory'],...c.subs.map(x=>[x,'SubAccessory'])])maxItem(item,kind);
 for(const sp of c.spirits)if(sp.id)sp.level=spiritMax(sp.id);
}
function setConnections(all){const c=ROSTER.account.connections;c.selected=all?c.definitions.map(d=>d.id):[];}
function setResearch(level){delete ROSTER.account.capturedCampus;ROSTER.account.research=Object.fromEntries(RESEARCH.map(r=>[r.id,{level,mode:'auto'}]));}
function maxAccount(){ROSTER.account.leader=CAPS.leader;setResearch(CAPS.research);setConnections(true);}
function visibleRoster(){const q=$('#rosterSearch').value.trim().toLowerCase();return ParanoizeAccountTools.visible(ROSTER,c=>[c.nickname,humanCharacter(c.monsterId),c.monsterId].join(' ').toLowerCase().includes(q));}
function drawRoster(){const picked=char();ParanoizeAccountTools.normalize(ROSTER);drawRosterOrganizer();
 $('#rosterList').innerHTML=visibleRoster().map(c=>{
   const folderName=ROSTER.rosterView==='all'?ROSTER.rosterFolders.find(f=>f.id===ParanoizeAccountTools.folder(ROSTER,c.saveId))?.name:null;
   let pow='—';try{validateBuildCaps(c);pow=formatPower(E.core(DB,stateFor(c)).power)}catch(e){pow='Incomplete build'}
   return `<div class="rosterTile" data-roster-id="${esc(c.saveId)}" draggable="true"><button class="rosterEntry ${c.saveId===picked.saveId?'active':''}" data-pick="${esc(c.saveId)}">${iconHTML('Monster',c.monsterId,'rosterPortrait')}<span class="rosterCopy"><strong>${colorDot(DB.Monster[c.monsterId].Element)} ${esc(c.nickname||humanCharacter(c.monsterId))}</strong><small>${c.nickname?esc(humanCharacter(c.monsterId))+' · ':''}Lv.${esc(c.level)} · Leader ${esc(accountFor(c).leader)}</small><small>${esc((c===char()?ROSTER.leaderName:c.buildLeaderName)||"Manual profile")}${c.sharedBuildId?" · Shared build":""}</small><em>${esc(pow)} Power</em>${folderName?`<small class="rosterCardFolder">Folder: ${esc(folderName)}</small>`: ''}</span></button><button type="button" class="quickBtn rosterMax" data-roster-max="${esc(c.saveId)}" title="Maximize this build">MAX</button><span class="rosterDragGrip" title="Drag to a folder or swap with another card" aria-hidden="true">⠿</span></div>`;
 }).join('')||'<p class="hint">'+($('#rosterSearch').value.trim()?'No saved builds match your filter.':ROSTER.rosterView==='all'?'No saved builds.':'This folder is empty. Drag a build onto this folder from All builds, or use Move selected.')+'</p>';
}
// The folder strip is both a navigation control and a drop surface.
let rosterMoveId='',rosterNotice='';
function drawRosterOrganizer(){
 const A=ParanoizeAccountTools,r=ROSTER,active=char(),view=r.rosterView,folder=A.folder(r,active.saveId),rows=visibleRoster(),i=rows.indexOf(active);
 if(rosterMoveId!==active.saveId)rosterMoveId='';
 const counts=new Map();
 for(const c of r.characters){const key=A.folder(r,c.saveId)||'unfiled';counts.set(key,(counts.get(key)||0)+1);}
 const folders=[{id:'all',name:'All builds'},{id:'unfiled',name:'Unfiled'},...r.rosterFolders],isFolder=r.rosterFolders.some(f=>f.id===view);
 const activeName=active.nickname||humanCharacter(active.monsterId),folderName=folders.find(f=>f.id===(folder||'unfiled'))?.name||'Unfiled';
 $('#rosterOrganizer').innerHTML=`<div class="rosterFolderStrip${rosterMoveId?' rosterMoveMode':''}" role="group" aria-label="Roster folders">${folders.map(f=>{const all=f.id==='all',selected=f.id===view,count=all?r.characters.length:counts.get(f.id)||0;return `<button type="button" class="rosterFolder${selected?' active':''}${!all&&rosterMoveId?' moveTarget':''}" data-roster-folder="${esc(f.id)}" ${all?'':'data-roster-drop-folder'} aria-pressed="${selected}" aria-label="${esc(f.name)} (${count} builds)${rosterMoveId&&!all?', move selected build here':''}" title="${esc(all?'Show every saved build':f.name+' · Drop a character here')}"><span class="rosterFolderIcon${all?' rosterAllIcon':''}" aria-hidden="true"></span><span class="rosterFolderName">${esc(f.name)}</span><small>${count} ${count===1?'build':'builds'}</small></button>`;}).join('')}<button type="button" class="rosterFolder rosterNewFolder" data-roster-action="new" title="Create a folder"><span class="rosterFolderIcon" aria-hidden="true"><b>+</b></span><span class="rosterFolderName">New folder</span></button></div>
 <div class="rosterOrganizeRow rosterFolderActions"><button type="button" class="ghost" data-roster-action="rename" ${isFolder?'':'disabled'}>Rename folder</button><button type="button" class="ghost" data-roster-action="remove" ${isFolder?'':'disabled'}>Delete folder</button><button type="button" class="ghost" data-roster-action="move" aria-pressed="${!!rosterMoveId}">${rosterMoveId?'Cancel move':'Move selected'}</button><button type="button" class="ghost" data-roster-action="previous" ${i>0?'':'disabled'}>← Earlier</button><button type="button" class="ghost" data-roster-action="next" ${i>=0&&i<rows.length-1?'':'disabled'}>Later →</button><span class="fine rosterFolderHelp">${rosterMoveId?'Choose a destination folder for '+esc(activeName)+'.':'Drag a build onto a folder to move it, onto Unfiled to take it out, or onto another card to swap.'}</span></div>
 <div class="fine rosterOrganizerStatus" aria-live="polite">${rosterNotice?esc(rosterNotice)+' · ':''}Selected: ${esc(activeName)} · ${esc(folderName)}</div>`;
}
function placeNewRosterBuild(c){const view=ROSTER.rosterView;if(view&&view.startsWith('folder-'))ParanoizeAccountTools.move(ROSTER,c.saveId,view);}
function setupRosterOrganizer(){
 const el=$('#rosterOrganizer'),list=$('#rosterList'),A=ParanoizeAccountTools;let dragging='';
 const changed=()=>{drawRoster();queueSave();};
 const focusFolder=id=>Array.from(el.querySelectorAll('[data-roster-folder]')).find(b=>b.dataset.rosterFolder===id)?.focus({preventScroll:true});
 const focusAction=action=>el.querySelector('[data-roster-action="'+action+'"]')?.focus({preventScroll:true});
 function moveToFolder(id,destination){
  if(destination==='all')return false;
  const c=ROSTER.characters.find(x=>x.saveId===id),f=ROSTER.rosterFolders.find(x=>x.id===destination);
  if(!c||destination!=='unfiled'&&!f)return false;
  if(!A.move(ROSTER,id,f?.id||''))return false;
  rosterNotice='Moved '+(c.nickname||humanCharacter(c.monsterId))+' to '+(f?.name||'Unfiled');
  rosterMoveId='';changed();return true;
 }
 el.addEventListener('click',e=>{
  const folderButton=e.target.closest('[data-roster-folder]');
  if(folderButton){
   const id=folderButton.dataset.rosterFolder;
   if(rosterMoveId&&id!=='all'){moveToFolder(rosterMoveId,id);focusFolder(id);return;}
   rosterMoveId='';rosterNotice='';ROSTER.rosterView=id;changed();focusFolder(id);return;
  }
  const action=e.target.closest('[data-roster-action]')?.dataset.rosterAction;if(!action)return;
  const r=ROSTER,f=r.rosterFolders.find(x=>x.id===r.rosterView);
  if(action==='move'){rosterMoveId=rosterMoveId?'':char().saveId;rosterNotice='';drawRosterOrganizer();focusAction('move');return;}
  if(action==='new'||action==='rename'){
   const name=prompt(action==='new'?'New folder name':'Rename folder',action==='rename'?f?.name||'':'')?.trim();if(!name)return;
   if(action==='new'){const id='folder-'+Date.now()+'-'+seq++;r.rosterFolders.push({id,name});rosterNotice='Created '+name;rosterMoveId='';changed();focusFolder(id);return;}
   if(!f)return;f.name=name;rosterNotice='Renamed folder to '+name;
  }else if(action==='remove'){
   if(!f||!confirm('Delete folder "'+f.name+'"? Its builds will be moved to Unfiled.'))return;
   r.rosterFolders=r.rosterFolders.filter(x=>x!==f);r.rosterView='all';A.normalize(r);rosterNotice='Folder removed; its builds are now Unfiled';
  }else if(action==='previous'||action==='next'){
   const rows=visibleRoster(),i=rows.indexOf(char()),other=rows[i+(action==='previous'?-1:1)];if(i<0||!other||!A.swap(r,char().saveId,other.saveId))return;rosterNotice='';
  }else return;
  rosterMoveId='';changed();if(action==='remove')focusFolder('all');else focusAction(action);
 });
 el.addEventListener('keydown',e=>{if(e.key==='Escape'&&rosterMoveId){rosterMoveId='';drawRosterOrganizer();focusAction('move');}});
 const clearHighlights=()=>{list.querySelectorAll('.rosterDragOver').forEach(x=>x.classList.remove('rosterDragOver'));el.querySelectorAll('.rosterFolderDragOver').forEach(x=>x.classList.remove('rosterFolderDragOver'));};
 const clear=()=>{dragging='';clearHighlights();list.querySelectorAll('.rosterDragging').forEach(x=>x.classList.remove('rosterDragging'));el.classList.remove('rosterDraggingBuild');};
 list.addEventListener('dragstart',e=>{const tile=e.target.closest('[data-roster-id]');if(!tile)return;dragging=tile.dataset.rosterId;e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',dragging);tile.classList.add('rosterDragging');el.classList.add('rosterDraggingBuild');});
 list.addEventListener('dragover',e=>{const tile=e.target.closest('[data-roster-id]');if(!dragging)return;clearHighlights();if(!tile||tile.dataset.rosterId===dragging)return;e.preventDefault();e.dataTransfer.dropEffect='move';tile.classList.add('rosterDragOver');});
 list.addEventListener('dragleave',e=>{const tile=e.target.closest('[data-roster-id]');if(tile&&!tile.contains(e.relatedTarget))tile.classList.remove('rosterDragOver');});
 list.addEventListener('drop',e=>{const tile=e.target.closest('[data-roster-id]');if(!dragging||!tile)return;e.preventDefault();const swapped=A.swap(ROSTER,dragging,tile.dataset.rosterId);clear();if(swapped){rosterMoveId='';rosterNotice='';changed();}});
 el.addEventListener('dragover',e=>{if(!dragging)return;const target=e.target.closest('[data-roster-drop-folder]');clearHighlights();if(!target)return;e.preventDefault();e.dataTransfer.dropEffect='move';target.classList.add('rosterFolderDragOver');});
 el.addEventListener('dragleave',e=>{const target=e.target.closest('[data-roster-drop-folder]');if(target&&!target.contains(e.relatedTarget))target.classList.remove('rosterFolderDragOver');});
 el.addEventListener('drop',e=>{const target=e.target.closest('[data-roster-drop-folder]');if(!dragging||!target)return;e.preventDefault();const id=dragging,destination=target.dataset.rosterFolder;clear();moveToFolder(id,destination);});
 list.addEventListener('dragend',clear);
}
// Native sticky positioning; image participates in grid sizing. No scroll listener.
function setupConfigArt(){
 const img=$('#configArtImage');
 function size(){if(img.naturalWidth&&img.clientHeight)img.style.setProperty('--art-height',`${img.clientHeight}px`);}
 img.addEventListener('load',size);
 if(typeof ResizeObserver!=='undefined')new ResizeObserver(size).observe(img);
 else window.addEventListener('resize',size,{passive:true});
}
function drawCharacter(){const c=char(),m=DB.Monster[c.monsterId];
 $('#characterMeta').innerHTML=`${esc(m.Rarity)} · ${colorDot(m.Element)} ${esc(COLORS[m.Element]?.label||m.Element)}`;
 $('#characterName').textContent=humanCharacter(c.monsterId);
 const art=ART.full?.[c.monsterId],img=$('#configArtImage');$('#configArt').hidden=!art;if(art){if(img.getAttribute('src')!==art)img.src=art;}else img.removeAttribute('src');
 const portrait=iconSrc('Monster',c.monsterId);$('#heroPortrait').hidden=!portrait;$('#heroPortraitFallback').hidden=!!portrait;if(portrait)$('#heroPortrait').src=portrait;
 $('#viewFullArtBtn').hidden=!ART.full?.[c.monsterId];
 $('#characterSubtitle').textContent=(c.nickname?'Saved build: '+c.nickname:'Character build')+' · '+(ROSTER.leaderName?ROSTER.leaderName+' (snapshot)':'Manual profile')+' · Leader Lv. '+ROSTER.account.leader;
 $('#saveNickname').value=c.nickname||'';
 $('#baseStats').innerHTML=`<span class="baseStatHeading">Base attributes</span>${E.BASE.map(k=>`<div class="baseStatRow">${statLabel(k)}<b>${formatPower(m[k])}</b></div>`).join('')}`;
 const role=$('#attackRole');if(role)role.textContent=window.ParanoizeAttackRoles?.[c.monsterId]||'';
 $('#progressionFields').innerHTML=numberInput('Character Level',c.level,'data-character="level"',1,E.maxCharacterLevel(DB,c.monsterId,E.maxLimitBreak(DB,c.monsterId)))+numberInput('Limit Break',c.limitBreak,'data-character="limitBreak"',0,E.maxLimitBreak(DB,c.monsterId))+starInput('Awakening',c.awakening,'data-character="awakening"')+numberInput('Potential',c.potential,'data-character="potential"',0,E.maxPotential(DB,ROSTER.account.leader,c.monsterId))+ParanoizePlannerControls.potentialPercentField(c.potential,E.maxPotential(DB,ROSTER.account.leader,c.monsterId),'data-character="potentialPercent"')+numberInput('Fatigue (Yakuza Royale wins)',c.warWins,'data-character="warWins"',0,100,1,false)+`<p class="fine">${esc(m.Rarity)} Limit Break cap: ${E.maxLimitBreak(DB,c.monsterId)} · Current character level cap: ${E.maxCharacterLevel(DB,c.monsterId,c.limitBreak)}. Increasing character level automatically raises Limit Break when required.</p>`;

}
function drawAccount(refreshConnections=true){const a=ROSTER.account;
 $('[data-account="leader"]').value=a.leader;$('#leaderSlider').value=a.leader;
 const research=RESEARCH.map(r=>E.normalizeResearch(DB,r.id,a.research[r.id]));
 $('#researchSummary').textContent=`${research.filter(x=>x.level===CAPS.research).length}/${RESEARCH.length} maxed`;
 $('#accountOverview').innerHTML=`<div><small>Research levels</small><strong>${research.reduce((s,x)=>s+x.level,0).toLocaleString()}</strong></div><div><small>Connections</small><strong>${a.connections.selected.length} / ${a.connections.definitions.length}</strong></div>`;
 $('#researchControls').innerHTML=`<div class="researchGrid">${RESEARCH.map((r,i)=>{const x=research[i];return `<article class="researchCard"><div><strong>${esc(r.name)}</strong><small>${esc(r.building)} · ${esc(E.labels[r.stat])}${r.stat2?' & '+esc(E.labels[r.stat2]):''}</small></div>${numberInput('Level',x.level,`data-research="${r.id}" data-research-key="level"`,0,CAPS.research)}<div class="researchColors">${['purple','yellow','green'].map(k=>`<span><i class="elementDot ${k}"></i>${n(x[k]).toFixed(2)}%</span>`).join('')}</div>${x.mode==='manual'?'<small>Custom bonus · changing the level switches to automatic</small>':''}</article>`;}).join('')}</div>`;
 if(refreshConnections)drawConnections();
}
function connectionName(d){return window.ParanoizeConnectionNames?.[d.id]||d.name||"Unnamed connection";}
const shortStat=s=>({Strength:'STR',Vitality:'VIT',WillPower:'TEN',Intelligence:'INT',HP:'HP',Atk:'ATK',PAtk:'P ATK',PDef:'P DEF',MAtk:'S ATK',MDef:'S DEF'}[s]||s);
function statIcon(stat){const id=Object.keys(DB.BattleStatPresets.GemPresets).find(id=>DB.BattleStatPresets.GemPresets[id].Stat===stat&&iconSrc('Gem',id));return id?`<img class="statIcon" src="${esc(iconSrc('Gem',id))}" alt="">`:'';}
function statLabel(stat,label=shortStat(stat)){return `<span class="statLabel">${statIcon(stat)}<span>${esc(label)}</span></span>`;}
function statSelection(rows,value,attrs,placeholder){return `<div class="statSelect">${statIcon(value)}${selection(rows,value,attrs,placeholder)}</div>`;}
function connectionRewardText(d,leader){return d.rewards.map(t=>`${shortStat(t.stat)} +${t.amount}${t.type==='percent'?'%':t.type==='rankScaled'?' × Leader Lv. (= '+formatPower(t.amount*leader)+')':''}`).join(' · ');}
function visibleProgression(r){return r.progression.filter(x=>x.key!=='warWins'||x.current>0).map(x=>({...x,next:x.next!==null&&x.next>x.current&&(x.key!=='warWins'||x.current<100)?x.next:null}));}
function progressionNextText(x,signed){if(x.next===null)return '';const offset=x.key==='awakening'?1:0;return `${formatPower(x.current+offset)} → ${formatPower(x.next+offset)}: ${signed(x.delta)} Power${x.key==='leader'&&x.potentialCapDelta?'; Potential cap change: '+signed(x.potentialCapDelta):''}`;}
function drawConnections(){const c=ROSTER.account.connections,query=$('#connectionSearch').value.trim().toLowerCase();
 $('#connectionSummary').textContent=`${c.selected.length} / ${c.definitions.length} active`;
 $('#connectionCards').innerHTML=ParanoizeAccountTools.groups(DB,c,{attribute:'data-connection-select',query});
}
const sharedControls=()=>window.ParanoizePlannerControls.create({db:DB,engine:E,character:char(),account:ROSTER.account,localization:L,art:ART});
function itemCard(slot,title,kind,item){return sharedControls().itemCard(slot,title,kind,item);}
function ssrAccessory(c,i){const stat=spiritCategory(c.spirits[i]);return Object.keys(DB.Spirit).filter(id=>DB.Spirit[id].Stat===stat&&DB.Spirit[id].Rarity==='R12'&&E.equipmentAllowed(DB,c,'Spirit',id,i)).sort((a,b)=>compareItems('Spirit',a,b))[0]||'';}

// Build tools: fixed gear and account, role-aware rune recipes; no inventory assumptions beyond planner catalog.
const loadoutPieces=c=>[['PostCard',c.memory],['Accessory',c.main],['SubAccessory',c.subs[0]],['SubAccessory',c.subs[1]]];
const runeTargets=(c,goal)=>{
 const role=window.ParanoizeAttackRoles?.[c.monsterId];
 if(goal==='Atk')return role==='Physical attacker'?['Atk','PAtk','Strength']:role==='Special attacker'?['Atk','MAtk','Intelligence']:['Atk','Strength','Intelligence'];
 return {HP:['HP','Vitality','WillPower'],PAtk:['PAtk','Strength'],MAtk:['MAtk','Intelligence'],PDef:['PDef','Vitality'],MDef:['MDef','WillPower']}[goal]||[];
};
const optimizationGoals=c=>['Atk',...(window.ParanoizeAttackRoles?.[c.monsterId]==='Physical attacker'?['PAtk']:window.ParanoizeAttackRoles?.[c.monsterId]==='Special attacker'?['MAtk']:[]),'HP','PDef','MDef'];
function runeIdsForStats(stats,level){
 if(!Number.isInteger(level)||level<1||level>CAPS.rune)throw Error('Choose a Rune level from 1 to 15.');
 const chosen=stats.filter(Boolean);if(chosen.length>3||new Set(chosen).size!==chosen.length)throw Error('Choose up to three different Rune stats.');
 const ids=stats.map(stat=>{if(!stat)return '';const match=Object.keys(DB.Gem).filter(id=>DB.Gem[id].Level===level&&E.runeStat(DB,id)===stat).sort((a,b)=>DB.BattleStatPresets.GemPresets[b].Amount-DB.BattleStatPresets.GemPresets[a].Amount||a.localeCompare(b))[0];if(!match)throw Error(`No ${shortStat(stat)} Rune at level ${level}.`);return match;});
 return [...ids,'','',''].slice(0,3);
}
function applyRuneLoadout(c,stats,level){
 const ids=runeIdsForStats(stats,level);let applied=0,skipped=0;
 for(const [kind,item] of loadoutPieces(c)){
  if(item.id&&equipTrackCap(kind,item.id)>=Number(item.trackIndex||0)&&E.runeEligible(DB,item,kind)){item.runes=ids.slice();applied++;}else skipped++;
 }
 return {applied,skipped};
}
function optimizeLoadout(c,goal){
 if(!optimizationGoals(c).includes(goal))throw Error('This optimization is unavailable for the selected character.');
 const recipe=runeTargets(c,goal),result=applyRuneLoadout(c,recipe,CAPS.rune);
 const desired=goal==='Atk'?recipe.filter(s=>['Atk','PAtk','MAtk'].includes(s)):[goal];
 // Evaluate every legal accessory at its maximum supported level using the existing engine.
 // Strict improvement only; never fill unused slots with unrelated accessories.
 c.spirits=Array.from({length:3},()=>({id:'',level:1}));
 const score=r=>desired.reduce((total,stat)=>total+r.derived[stat],0);
 for(const stat of desired){
  const i=c.spirits.findIndex(sp=>!sp.id);if(i<0)break;
  let best=null,bestScore=score(E.calculate(DB,stateFor(c),false));
  for(const id of Object.keys(DB.Spirit).sort())if(DB.Spirit[id].Stat===stat&&E.equipmentAllowed(DB,c,'Spirit',id,i)){
   c.spirits[i]={id,level:spiritMax(id)};const value=score(E.calculate(DB,stateFor(c),false));
   if(value>bestScore){bestScore=value;best={...c.spirits[i]};}
  }
  c.spirits[i]=best||{id:'',level:1};
 }
 return {...result,recipe,desired};
}
function drawBuildTools(){
 $('#buildToolStatus').textContent='';const goal=$('#optimizeGoal'),previous=goal.value;const goals=optimizationGoals(char());
 goal.innerHTML=goals.map(stat=>`<option value="${stat}">${shortStat(stat)}${stat==='Atk'?' · role-aware':''}</option>`).join('');goal.value=goals.includes(previous)?previous:'Atk';
 for(let i=0;i<3;i++){const el=$('#bulkRune'+i),old=el.value;el.innerHTML='<option value="">None</option>'+E.STAT_KEYS.map(s=>`<option value="${s}">${shortStat(s)}</option>`).join('');el.value=E.STAT_KEYS.includes(old)?old:'';}
}
function commitBuildTool(mode){
 const current=char(),next=clone(current),status=$('#buildToolStatus');
 try{
  let result,goal=$('#optimizeGoal').value;
  if(mode==='optimize')result=optimizeLoadout(next,goal);
  else result=applyRuneLoadout(next,[0,1,2].map(i=>$('#bulkRune'+i).value),Number($('#bulkRuneLevel').value));
  next.buildAccount=clone(ROSTER.account);validateBuildCaps(next);const calculated=E.calculate(DB,stateFor(next),false);
  Object.assign(current,next);drawEquipment();paint();queueSave();
  status.textContent=(mode==='optimize'?`Optimized ${shortStat(goal)} · ${result.recipe.map(shortStat).join(' / ')} · ${next.spirits.filter(x=>x.id).length} accessories. `:'Rune loadout applied. ')+`${result.applied} eligible pieces updated; ${result.skipped} empty or locked pieces skipped. Power ${formatPower(calculated.power)}.`;
  record(status.textContent);
 }catch(e){status.textContent=e.message;}
}

function drawEquipment(){const c=char();drawBuildTools();const panel=$('#investmentPresets');if(panel&&!panel.innerHTML)panel.innerHTML=ParanoizeInvestmentPresets.markup(c);
 $('#itemCards').innerHTML=[itemCard('memory','Memory','PostCard',c.memory),itemCard('main','Weapon','Accessory',c.main),itemCard('sub0','Armor / shield 1','SubAccessory',c.subs[0]),itemCard('sub1','Armor / shield 2','SubAccessory',c.subs[1])].join('');
 $('#spirits').innerHTML=c.spirits.map((sp,i)=>sharedControls().spiritCard(sp,i)).join('');
}
function itemSourceName(text){const match=text.match(/^(.*?) · (.+)$/);if(!match)return text;
 const label=match[1],id=match[2],kind=id.startsWith('PC')?'PostCard':id.startsWith('MACC')?'Accessory':id.startsWith('SACC')?'SubAccessory':id.startsWith('SP')?'Spirit':id.includes('Gem')?'Gem':null;
 if(!kind||!DB[kind]?.[id])return text;
 const c=char();let item=kind==='PostCard'?c.memory:kind==='Accessory'?c.main:kind==='SubAccessory'?c.subs.find(s=>s.id===id):null;
 return `${label.replace('Spirit','Accessory')} · ${displayItem(kind,id,item)}`;
}
function showError(err){$('#error').hidden=false;$('#error').textContent=String(err?.message||err);console.error(err)}
function paint(){try{const c=char();validateBuildCaps(c);const s=stateFor(c),r=E.calculate(DB,s);RESULT=r;$('#error').hidden=true;
 $('#power').textContent=formatPower(r.power);
 $('#sidePower').textContent=formatPower(r.power);
 $('#potentialText').textContent=`${formatPower(c.potential)} / ${formatPower(r.pMax)} (${(100*r.pRatio).toFixed(1)}%)`;
 $('#potentialBar').style.width=Math.min(100,100*r.pRatio)+'%';
 $('#linkStatus').textContent=c.memory.id?`Memory link: ${DB.PostCard[c.memory.id]?.LinkTarget===c.monsterId?'active':'inactive'}`:'Memory: none';
 $('#basePower').textContent=formatPower(r.baseline.power);
 $('#gearDelta').textContent=(r.power-r.baseline.power>=0?'+':'')+formatPower(r.power-r.baseline.power);
 const el=COLORS[DB.Monster[c.monsterId].Element]?.label||'Unknown';
 const researchSigned=v=>(v>=0?'+':'')+formatPower(v);
 const researchStatChanges=values=>Object.entries(values).filter(([,v])=>v).map(([k,v])=>`<span class="researchStatChange">${statLabel(k)} <b>${researchSigned(v)}</b></span>`).join('')||'<span class="muted">No stat change</span>';
 $('#researchAudit').innerHTML=`<div class="researchTotal"><div class="progressionTop"><span>${esc(el)} · All research</span><strong>${researchSigned(r.researchImpact.delta)} Power</strong></div><details class="statdetails"><summary>Combined stat changes</summary><div class="researchStatChanges">${researchStatChanges(r.researchImpact.stats)}</div></details></div>`+RESEARCH.map(d=>{
  const x=r.researchImpacts.find(v=>v.id===d.id);
  return `<div class="researchImpactRow"><div class="progressionTop"><span>${esc(d.building)} <small>Lv. ${x.level}</small></span><strong>${researchSigned(x.delta)} Power</strong></div><div class="researchDirect"><span class="muted">${esc(d.name)} · </span>${x.directStats.map(k=>`${statLabel(k)} +${E.fmt(x.percent)}%`).join(' · ')}</div><div class="researchStatChanges">${researchStatChanges(x.stats)}</div></div>`;
 }).join('')+'<p class="fine">Each building is compared with that research disabled. Individual effects may overlap; the combined total is calculated separately.</p>';
 const max=Math.max(1,...r.attribution.map(x=>Math.abs(x.delta)));
 $('#sourceEffects').innerHTML=r.attribution.map(x=>`<div class="source"><div class="sourceHeader"><small>${esc(itemSourceName(x.label))}</small><strong>${x.delta>=0?'+':''}${formatPower(x.delta)}</strong></div><div class="bar"><div style="width:${Math.abs(x.delta)/max*100}%"></div></div>${x.stats?`<details class="statdetails"><summary>Power impact by stat</summary><div class="tracegrid">${Object.entries(x.stats).map(([key,val])=>`<span>${statLabel(key)}</span><span>${val>=0?'+':''}${formatPower(val)}</span>`).join('')}</div></details>`:''}</div>`).join('');
 const signed=v=>(v>=0?'+':'')+formatPower(v);
 $('#progressionImpact').innerHTML=visibleProgression(r).map(x=>`<div class="progressionRow"><div class="progressionTop"><span>${esc(x.label)}</span><strong>${signed(x.fromMinimum)} Power</strong></div>${x.next!==null?`<small>${esc(progressionNextText(x,signed))}</small>`:''}</div>`).join('');
 $('#connectionImpact').innerHTML=`<div class="setTotal"><span>${r.connections.active.length} active</span><strong>${signed(r.connectionImpact)} Power</strong></div>`+r.connectionImpacts.map(x=>{const d=s.connections.definitions.find(d=>d.id===x.id);return `<div class="connectionImpactRow"><div class="progressionTop"><span>${esc(connectionName(d))}</span><strong>${signed(x.delta)} Power</strong></div><small>${d.rewards.map(t=>`${statLabel(t.stat)} +${esc(t.amount)}${t.type==='percent'?'%':t.type==='rankScaled'?' × Leader Lv. (= '+formatPower(t.amount*s.leader)+')':''}`).join(' · ')}</small></div>`}).join('')+(r.connectionImpacts.length>1?'<p class="fine">Individual removal impacts overlap; the total is calculated separately.</p>':'');
 $('#baseTrace').innerHTML=E.BASE.map(k=>{const p=r.baseSteps[k];return `<div class="statline"><span>${statLabel(k)}</span><span class="muted">Original ${formatPower(p.raw)}</span><b>${formatPower(Math.ceil(p.final))}</b></div><details class="statdetails"><summary>Expand ${esc(E.labels[k])}</summary><div class="tracegrid"><span>Level / Potential / Limit Break</span><span>${formatPower(p.intrinsic)}</span><span>Equipment + Runes</span><span>+${formatPower(p.itemBaseTotal)}</span>${Object.entries(p.itemParts).map(([name,v])=>`<span>${esc(name)}</span><span>+${formatPower(v.value)}</span>`).join('')}<span>${esc(el)} Research</span><span>+${(p.researchPct*100).toFixed(2)}%</span><span>Final attribute</span><span>${formatPower(p.final)}</span></div></details>`}).join('');
 $('#statTrace').innerHTML=E.DERIVED.map(k=>{const p=r.statSteps[k];return `<div class="statline"><span>${statLabel(k)}</span><span class="muted">×${p.lastScalar.toFixed(3)}</span><b>${formatPower(p.final)}</b></div><details class="statdetails"><summary>Expand ${esc(E.labels[k])} calculation</summary><div class="tracegrid"><span>Attribute combination</span><span>${formatPower(p.combo)}</span><span>Equipment + Rune + Accessory flat</span><span>+${formatPower(p.flat)}</span><span>Equipment, Accessories + sets scalar</span><span>×${p.percentEquip.toFixed(5)}</span><span>After equipment</span><span>${formatPower(p.afterEquip)}</span><span>Fixed + per-level Connection bonus</span><span>${formatPower(p.afterFixed)}</span><span>Character progression scalar</span><span>${p.charScalar.toFixed(5)}</span><span>Connection bonus</span><span>+${(p.relationshipPct*100).toFixed(2)}%</span><span>Additional research %</span><span>+${(p.campusPct*100).toFixed(2)}%</span><span>${esc(el)} Research %</span><span>+${(p.researchPct*100).toFixed(2)}%</span><span>Final character scalar</span><span>×${p.lastScalar.toFixed(5)}</span>${c.warWins>0?`<span>Fatigue</span><span>×${p.fatigue.toFixed(5)}</span>`:''}<span>Before upward rounding</span><span>${p.preInt.toFixed(4)}</span><span>Displayed stat</span><span>${formatPower(p.final)}</span></div></details>`}).join('');
 $('#setBreakdown').innerHTML=r.setImpacts.length?`<div class="setTotal"><span>Total set effect</span><strong>${signed(r.setImpact)} Power</strong></div>`+r.setImpacts.map(x=>`<div class="setCard"><div class="sourceHeader"><strong>Tier ${esc(setTier(x.id))} · ${x.count}/4</strong><b>${signed(x.delta)} Power</b></div>${x.thresholds.map(t=>`<div class="setThreshold ${t.active?'active':'inactive'}"><span>${t.active?'✓':'○'} ${t.pieces} equipped</span><span>${statLabel(t.stat)} +${E.fmt(t.percent)}%</span></div>`).join('')}<small>Impact: ${Object.entries(x.stats).filter(([,v])=>v).map(([k,v])=>`${esc(shortStat(k))} ${signed(v)}`).join(' · ')||'No active bonus'}</small></div>`).join(''):'<div class="hint">No active equipment sets</div>';
 $('#leaderEffect').textContent=`Leader Level caps equipment Upgrade Rank and contributes through Limit Break, linked Memory and Connections. Potential cap: ${formatPower(r.pMax)}; current Potential stays fixed when Leader Level changes.`;
 $('#comparisonTable').innerHTML=`<div class="statSummary">${E.STAT_KEYS.map(k=>`<div><span>${statLabel(k)}</span><strong>${formatPower(k in r.base?Math.ceil(r.base[k]):r.derived[k])}</strong></div>`).join('')}</div>`;
 drawRoster();
 }catch(e){RESULT=null;$('#power').textContent='Invalid build';$('#sidePower').textContent='—';for(const id of ['progressionImpact','researchAudit','sourceEffects','baseTrace','statTrace','setBreakdown','comparisonTable','connectionImpact'])$('#'+id).textContent='—';$('#basePower').textContent='—';$('#gearDelta').textContent='—';showError(e);drawRoster()}
}
function record(message){const stamp=new Date().toLocaleTimeString();logEntries.unshift({stamp,message});logEntries=logEntries.slice(0,90);$('#eventLog').innerHTML=logEntries.map(x=>`<div><time>${esc(x.stamp)}</time> ${esc(x.message)}</div>`).join('')}
function saveStatus(message,type=''){$('#saveStatus').textContent=message;$('#saveStatus').className='saveStatus '+type}
function queueSave(){saveStatus('Changes not yet saved');clearTimeout(saveTimer);saveTimer=setTimeout(()=>writeSave(),700)}
async function writeSave(){clearTimeout(saveTimer);rememberAccount();const payload=clone(ROSTER);saveStatus('Saving…');saving=saving.catch(()=>{}).then(async()=>{
  const resp=await fetch('/api/roster',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
  const body=await resp.json();if(!resp.ok)throw Error(body.error||`HTTP ${resp.status}`);
  saveStatus('Saved in this browser','good');localFallback=false;
 }).catch(err=>{saveStatus('Save failed — export backup','bad');showError(err);try{localStorage.setItem(PublicLab.prefix+'roster-backup',JSON.stringify(payload))}catch(e){}});
 return saving;}
function renderAll(){busyRendering=true;try{drawAccount();drawCharacter();drawEquipment();paint()}finally{busyRendering=false}}
function slotKind(slot){return slot==='memory'?'PostCard':slot==='main'?'Accessory':'SubAccessory';}
function equipAt(which){const c=char();return which==='memory'?c.memory:which==='main'?c.main:c.subs[n(which.slice(-1))]}
function changeControl(el){if(busyRendering)return;
 if(el.type==='number'){let value=n(el.value,n(el.min));value=Math.max(el.min===''?-Infinity:n(el.min),Math.min(el.max===''?Infinity:n(el.max),value));el.value=String(value);}

 const c=char(),a=ROSTER.account,old=RESULT?.power;
 if(el.dataset.account){a.leader=Math.max(1,Math.min(CAPS.leader,n(el.value,1)));$('#leaderSlider').value=a.leader;drawCharacter();drawEquipment();}
 else if(el.dataset.character){const key=el.dataset.character;if(key==='potentialPercent'){c.potential=ParanoizePlannerControls.potentialRaw(el.value,E.maxPotential(DB,a.leader,c.monsterId));drawCharacter();}else c[key]=n(el.value);if(key==='potential'){c.potential=Math.round(c.potential);drawCharacter();}if(key==='limitBreak'){c.limitBreak=Math.max(0,Math.min(E.maxLimitBreak(DB,c.monsterId),Math.trunc(c.limitBreak)));c.level=Math.min(c.level,E.maxCharacterLevel(DB,c.monsterId,c.limitBreak));drawCharacter();}else if(key==='level'){sharedControls().setLevel(c.level);drawCharacter();}else if(key==='awakening')drawCharacter();}
 else if(el.dataset.equip||el.dataset.spirit!==undefined){
  if(!sharedControls().change(el.dataset,el.value)){drawEquipment();return;}drawEquipment();
 }
 else if(el.dataset.research){const id=el.dataset.research,row=E.normalizeResearch(DB,id,a.research[id]);const key=el.dataset.researchKey;
  if(key==='level'){row.level=n(el.value);row.mode='auto';}else if(key==='mode')row.mode=el.value;else if(row.mode==='manual')row[key]=n(el.value);
  a.research[id]=E.normalizeResearch(DB,id,row);ParanoizeLeaderProfiles.clearCapturedResearch(a,id);drawAccount(false);
 }
 else return;
 paint();queueSave();if(RESULT)record(`Updated ${el.dataset.character||el.dataset.property||el.dataset.account||el.dataset.research||el.dataset.stat||'Rune'}: ${el.value} → Power ${formatPower(RESULT.power)} (${RESULT.power-(old??0)>=0?'+':''}${formatPower(RESULT.power-(old??0))})`);
}
function buildTextReport(c=char(),r=E.calculate(DB,stateFor(c))){
 const a=ROSTER.account,sign=v=>(v>=0?'+':'')+formatPower(v),pct=v=>E.fmt(v*100)+'%',stats=values=>Object.entries(values||{}).filter(([,v])=>v).map(([k,v])=>`${shortStat(k)} ${sign(v)}`).join(', ')||'None';
 const lines=[`PARANOIZE LAB — BUILD SUMMARY`,`${humanCharacter(c.monsterId)}${c.nickname?' | '+c.nickname:''}`,`Total Power: ${formatPower(r.power)}`,'','CHARACTER & ACCOUNT',`Leader Level: ${a.leader} | Character Level: ${c.level} | Limit Break: ${c.limitBreak} | Awakening: ${c.awakening+1}/5`,`Potential: ${formatPower(c.potential)} / ${formatPower(r.pMax)} (${pct(r.pRatio)})${c.warWins>0?` | Fatigue: ${pct(1-r.fatigue)}`:''}`,`Power without equipped items: ${formatPower(r.baseline.power)}`,`Combined equipment effect: ${sign(r.power-r.baseline.power)} Power`,'','FINAL STATS',...E.STAT_KEYS.map(k=>`${shortStat(k)}: ${formatPower(k in r.base?Math.ceil(r.base[k]):r.derived[k])}`),'','PROGRESSION IMPACT (vs minimum, other inputs unchanged)',...visibleProgression(r).map(x=>`${x.label}: ${sign(x.fromMinimum)} Power${x.next!==null?'; '+progressionNextText(x,sign):''}`),'','CONNECTIONS',`${r.connections.active.length} active | ${sign(r.connectionImpact)} Power`];
 for(const x of r.connectionImpacts){const d=a.connections.definitions.find(d=>d.id===x.id);lines.push(`${connectionName(d)}: ${sign(x.delta)} Power | ${connectionRewardText(d,a.leader)}`);}
 if(r.connectionImpacts.length>1)lines.push('Individual Connection removal impacts overlap; combined impact is calculated separately.');
 lines.push('','RESEARCH',`Combined research impact: ${sign(r.researchImpact.delta)} Power | ${stats(r.researchImpact.stats)}`);
 for(const d of RESEARCH){const x=r.researchImpacts.find(v=>v.id===d.id);lines.push(`${d.building} — ${d.name} (Lv. ${x.level}): ${sign(x.delta)} Power`,`  Direct bonus: ${x.directStats.map(k=>`${shortStat(k)} +${E.fmt(x.percent)}%`).join(', ')}`,`  Stat impact: ${stats(x.stats)}`);}
 lines.push('Individual research removal impacts may overlap; combined impact is calculated separately.','','EQUIPMENT & ACCESSORIES');
 const items=[['Memory','PostCard',c.memory,'Memory','Memory'],['Weapon','Accessory',c.main,'Main','Main equipment'],['Equipment 1','SubAccessory',c.subs[0],'Sub 1','Sub-equipment 1'],['Equipment 2','SubAccessory',c.subs[1],'Sub 2','Sub-equipment 2'],...c.spirits.map((x,i)=>[`Accessory ${i+1}`,'Spirit',x,`Spirit ${i+1}`,`Spirit ${i+1}`])];
 for(const [title,kind,item,key,source] of items){if(!item.id){lines.push(`${title}: Unequipped`);continue;}const row=itemRows(kind,item.id)[item.trackIndex];const progressionStats=E.equipmentProgressionStats(DB,kind,item);const impact=r.attribution.find(x=>x.label===`${source} · ${item.id}`);lines.push('',`${title}: ${displayItem(kind,item.id)}`,kind==='Spirit'?`Level ${item.level}`:`Current level ${row?.Level} | Tier ${setTier(row?.Set)} | Upgrade Rank ${item.peculiarity} | Resolve ${item.history}${progressionStats?' '+shortStat(progressionStats.history):''} | Aura ${item.arcane}${progressionStats?' '+shortStat(progressionStats.arcane):''}${kind==='PostCard'?' | Awakening '+(item.awakening+1)+'/5 | '+(DB.PostCard[item.id].LinkTarget===c.monsterId?'Linked':'Not linked'):''}`);
  if(impact)lines.push(`Removal impact: ${sign(impact.delta)} Power | ${stats(impact.stats)}`);
  for(const k of E.BASE){const x=r.baseSteps[k].itemParts[key];if(x?.value)lines.push(`  ${shortStat(k)} base contribution: ${sign(x.value)} (${x.parts.join('; ')})`);}
  for(const k of E.DERIVED){const x=r.statSteps[k].components[key];if(x&&(x.flat||x.scalar))lines.push(`  ${shortStat(k)}: ${[x.flat?sign(x.flat)+' flat':'',x.scalar?'+'+pct(x.scalar)+' equipment multiplier':''].filter(Boolean).join(', ')}`);}
  (item.runes||[]).forEach((id,i)=>{if(!id)return;const g=DB.BattleStatPresets.GemPresets[id];lines.push(`  Rune ${i+1}: ${shortStat(g.Stat)} Lv. ${DB.Gem[id].Level} (+${formatPower(g.Amount)})`);});
 }
 lines.push('','SET BONUSES',`Combined set impact: ${sign(r.setImpact)} Power`);
 for(const x of r.setImpacts){lines.push(`Tier ${setTier(x.id)} (${x.count}/4): ${sign(x.delta)} Power | ${stats(x.stats)}`);for(const t of x.thresholds)lines.push(`  [${t.active?'Active':'Inactive'}] ${t.pieces} equipped: ${shortStat(t.stat)} +${E.fmt(t.percent)}%`);}
 lines.push('','RUNE REMOVAL IMPACTS',...r.attribution.filter(x=>x.category==='Rune').map(x=>`${itemSourceName(x.label)}: ${sign(x.delta)} Power | ${stats(x.stats)}`),'','BASE ATTRIBUTE BREAKDOWN');
 for(const k of E.BASE){const x=r.baseSteps[k];lines.push(`${shortStat(k)}: Original ${formatPower(x.raw)}; level contribution ${formatPower(x.levelPart)}; Limit Break ${sign(x.limitBreakPart)}; Potential ${sign(x.potentialPart)}; equipment + runes ${sign(x.itemBaseTotal)}; Connection flat ${sign(x.relationshipFixed+x.relationshipRankScaled)} / ${pct(x.relationshipPct)}; Research ${pct(x.researchPct)}; final ${formatPower(Math.ceil(x.final))}`);}
 lines.push('','BATTLE STAT BREAKDOWN');for(const k of E.DERIVED){const x=r.statSteps[k];lines.push(`${shortStat(k)}: Attribute combination ${formatPower(x.combo)} + equipment / runes / accessories ${formatPower(x.flat)}; equipment multiplier ×${x.percentEquip.toFixed(5)} (set bonus +${pct(x.setCalc.value)}); after equipment ${formatPower(x.afterEquip)}; after fixed Connections ${formatPower(x.afterFixed)}; character multiplier ${x.charScalar.toFixed(5)} + Connections ${pct(x.relationshipPct)} + research ${pct(x.researchPct+x.campusPct)}; final multiplier ×${x.lastScalar.toFixed(5)}${c.warWins>0?`; fatigue ×${x.fatigue.toFixed(5)}`:''}; final ${formatPower(x.final)}`);}
 lines.push('','Note: removal impacts and progression deltas overlap and must not be summed. The combined equipment and set impacts are separate full-build comparisons.');return lines.join('\r\n');
}
function downloadFile(name,contents,type='application/json'){const blob=new Blob([contents],{type}),url=URL.createObjectURL(blob),tag=document.createElement('a');tag.href=url;tag.download=name;document.body.appendChild(tag);tag.click();tag.remove();setTimeout(()=>URL.revokeObjectURL(url),2000)}
async function saveReusableBuild(){const c=char();if(!c)return;const name=prompt('Name this shared character build',c.nickname||humanCharacter(c.monsterId));if(name===null)return;try{
  rememberAccount();validateBuildCaps(c);E.calculate(DB,stateFor(c),false);
  const w=await ParanoizeLeaderProfiles.workspace(),previous=(w.characterBuilds||[]).find(r=>r.id===c.sharedBuildId);
  if(previous&&previous.savedAt!==c.sharedSavedAt&&!confirm('This shared build changed on another page. Overwrite the newer shared version?'))return;
  const row=ParanoizeAccounts.makeBuild(name,c,ROSTER.account,ROSTER.leaderProfileId||null,ROSTER.leaderName||'');if(previous)row.id=previous.id;
  const next=await fetch('/api/workspace',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...w,characterBuilds:[...(w.characterBuilds||[]).filter(r=>r.id!==row.id),row]})});const j=await next.json();if(!next.ok||j.error)throw Error(j.error||next.status);
  c.sharedBuildId=row.id;c.sharedSavedAt=row.savedAt;c.sharedFingerprint=fingerprint(c);c.sharedAccountFingerprint=hashContext(c.buildAccount);c.nickname=row.name;renderAll();await writeSave();saveStatus('Shared build saved to Squad Library','good');
 }catch(e){showError(e);saveStatus('Reusable build not saved','bad');}}
function setupEvents(){
 $('#refreshSharedBuilds').addEventListener('click',async()=>{try{rememberAccount();const added=await refreshSharedBuilds();if(!ROSTER.characters.some(c=>c.saveId===ROSTER.activeId))ROSTER.activeId=ROSTER.characters[0].saveId;restoreAccount(char());renderAll();mountBuildAccount();queueSave();record('Refreshed shared builds: '+added);}catch(e){showError(e);}});
 $('#investmentPresets').addEventListener('click',e=>{const b=e.target.closest('[data-invest-preset],[data-apply-rune-preset]');if(!b)return;
  const choice=ParanoizeInvestmentPresets.selection(b),out=choice.panel.querySelector('[data-preset-status]');try{
   if(!confirm(b.dataset.investPreset?'Replace progression and gear on this character?':'Replace runes on all eligible gear?'))return;
   const c=char(),next=clone(c);let msg;
   if(b.dataset.investPreset){const r=ParanoizeInvestmentPresets.apply(DB,E,next,ROSTER.account,b.dataset.investPreset,choice.mode,choice.stars,undefined,choice.accessories);Object.assign(next,r.character);msg='Applied '+b.dataset.investPreset+' preset. '+r.notes.join(' · ');}
   else{const r=ParanoizeInvestmentPresets.runes(DB,E,next,ROSTER.account,choice.mode,choice.level);msg=r.applied+' eligible pieces updated; '+r.skipped+' skipped.';}
   next.buildAccount=clone(ROSTER.account);validateBuildCaps(next);E.calculate(DB,{...next,...ROSTER.account},false);Object.assign(c,next);renderAll();queueSave();out.textContent=msg;record(msg);
  }catch(e){out.textContent=e.message;}
 });
$('#leaderSlider').addEventListener('input',e=>{$('[data-account="leader"]').value=e.target.value;});$('#leaderSlider').addEventListener('change',()=>changeControl($('[data-account="leader"]')));setupConfigArt();$("#saveReusableBuild").addEventListener("click",saveReusableBuild);$('#optimizeBtn').addEventListener('click',()=>commitBuildTool('optimize'));$('#bulkRuneApply').addEventListener('click',()=>commitBuildTool('runes'));document.addEventListener('change',e=>{if(e.target.matches('input[data-account],input[data-character],input[data-equip],select[data-equip],input[data-spirit],select[data-spirit],input[data-research],select[data-research]'))changeControl(e.target)});
 $('#rosterList').addEventListener('click',e=>{const max=e.target.closest('[data-roster-max]');if(max){const c=ROSTER.characters.find(x=>x.saveId===max.dataset.rosterMax);if(c){selectBuild(c.saveId);maxCharacter(c);renderAll();queueSave();record('Maximized '+humanCharacter(c.monsterId));}return;}const btn=e.target.closest('[data-pick]');if(!btn)return;selectBuild(btn.dataset.pick);queueSave();record('Selected '+humanCharacter(char().monsterId))});
 setupRosterOrganizer();
 $('#rosterSearch').addEventListener('input',drawRoster);
 $('#newMonster').addEventListener('change',drawNewMonsterPreview);
 $('#browseCharactersBtn').addEventListener('click',()=>openPicker({kind:'Monster',selected:$('#newMonster').value}));
 document.addEventListener('click',e=>{const btn=e.target.closest('[data-browse-kind]');if(!btn)return;openPicker({kind:btn.dataset.browseKind,slot:btn.dataset.browseSlot,rune:btn.dataset.browseRune!==undefined?Number(btn.dataset.browseRune):undefined,spirit:btn.dataset.browseSpirit!==undefined?Number(btn.dataset.browseSpirit):undefined,selected:''})});
 $('#closeAssetPicker').addEventListener('click',closePicker);
 $('#viewFullArtBtn').addEventListener('click',()=>{const id=char().monsterId,src=ART.full?.[id];if(!src)return;$('#fullArtTitle').textContent=humanCharacter(id);$('#fullArtImage').src=src;$('#fullArtOverlay').hidden=false;document.body.classList.add('pickerOpen')});
 function closeFullArt(){$('#fullArtOverlay').hidden=true;document.body.classList.remove('pickerOpen')}
 $('#closeFullArt').addEventListener('click',closeFullArt);
 $('#fullArtOverlay').addEventListener('click',e=>{if(e.target.id==='fullArtOverlay')closeFullArt()});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#fullArtOverlay').hidden)closeFullArt()});
 $('#assetPicker').addEventListener('click',e=>{if(e.target.id==='assetPicker')closePicker();const btn=e.target.closest('[data-iconpick]');if(btn)selectFromPicker(btn.dataset.iconpick)});
 $('#assetSearch').addEventListener('input',drawPicker);
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#assetPicker').hidden)closePicker()});
 $('#addCharacterBtn').addEventListener('click',()=>{const id=$('#newMonster').value;if(!DB.Monster[id])return;const c=newCharacter(id);rememberAccount();c.buildAccount=clone(ROSTER.account);c.buildLeaderProfileId=ROSTER.leaderProfileId||null;c.buildLeaderName=ROSTER.leaderName||'';ROSTER.characters.push(c);placeNewRosterBuild(c);selectBuild(c.saveId);queueSave();record('Added '+humanCharacter(id))});
 $('#duplicateBtn').addEventListener('click',()=>{rememberAccount();const c=clone(char());for(const k of ['sharedBuildId','sharedSavedAt','sharedFingerprint','sharedAccountFingerprint'])delete c[k];c.saveId=`copy-${Date.now()}-${seq++}`;c.nickname=(c.nickname||humanCharacter(c.monsterId))+' (copy)';ROSTER.characters.push(c);placeNewRosterBuild(c);selectBuild(c.saveId);queueSave();record('Duplicated build')});
 $('#deleteBtn').addEventListener('click',async()=>{if(ROSTER.characters.length===1)return alert('Keep at least one saved character. Add another before deleting this one.');const c=char();if(!confirm('Delete saved build '+(c.nickname||humanCharacter(c.monsterId))+'?'))return;if(c.sharedBuildId){if(!confirm('Also delete this reusable build from the shared Squad Builder roster? Saved squads are not changed.'))return;try{const w=await ParanoizeLeaderProfiles.workspace();const row=(w.characterBuilds||[]).find(r=>r.id===c.sharedBuildId);if(row&&row.savedAt!==c.sharedSavedAt)throw Error('Shared build changed. Refresh before deleting.');const r=await fetch('/api/workspace',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...w,characterBuilds:(w.characterBuilds||[]).filter(r=>r.id!==c.sharedBuildId)})});if(!r.ok)throw Error((await r.json()).error||'Shared deletion failed');}catch(e){showError(e);return;}}ROSTER.characters=ROSTER.characters.filter(x=>x.saveId!==c.saveId);ROSTER.activeId=ROSTER.characters[0].saveId;restoreAccount(char());renderAll();mountBuildAccount();queueSave();record('Deleted build')});
 $('#saveNickname').addEventListener('input',e=>{char().nickname=e.target.value;drawRoster();queueSave()});
 $('#saveNowBtn').addEventListener('click',async()=>{await writeSave();record('Saved to this browser')});
 $('#connectionSearch').addEventListener('input',e=>ParanoizeLeaderProfiles.filterConnections($('#connectionCards'),e.target.value));
 $('#connectionCards').addEventListener('click',e=>{const b=e.target.closest('[data-connection-group]');if(!b)return;ParanoizeAccountTools.bulk(DB,ROSTER.account.connections,b.dataset.connectionGroup,b.dataset.groupOn==='1');drawAccount();paint();queueSave();});
 $('#researchSetAll').addEventListener('click',()=>{try{ParanoizeAccountTools.research(ROSTER.account,$('#researchBulkLevel').value);renderAll();queueSave();}catch(e){alert(e.message);}});
 $('#connectionCards').addEventListener('change',e=>{const id=e.target.dataset.connectionSelect;if(!id)return;const c=ROSTER.account.connections;c.selected=e.target.checked?[...new Set([...c.selected,id])]:c.selected.filter(x=>x!==id);drawAccount();paint();queueSave();});
 for(const [id,all] of [['connectionNone',false],['connectionAll',true]])$('#'+id).addEventListener('click',()=>{setConnections(all);drawAccount();paint();queueSave();});
 for(const [id,level] of [['researchZeroBtn',0],['researchHalfBtn',420],['researchMaxBtn',840]])$('#'+id).addEventListener('click',()=>{setResearch(level);renderAll();queueSave();});
 $('#accountMaxBtn').addEventListener('click',()=>{maxAccount();renderAll();queueSave();record('Maximized selected build account');});
 $('#characterMaxBtn').addEventListener('click',()=>{maxCharacter(char());renderAll();queueSave();record('Maximized character build');});
 document.addEventListener('click',e=>{
  const quick=e.target.closest('[data-quick]');if(quick){const el=quick.closest('.field')?.querySelector('input[type="number"],select');if(!el||el.disabled)return;const pct=n(quick.dataset.quick)/100,min=n(el.min||el.dataset.min),max=n(el.max||el.dataset.max);let v=pct===0?min:Math.max(min,Math.round(max*pct));if(el.dataset.property==='trackIndex'&&pct===.5){const item=equipAt(el.dataset.equip),kind=slotKind(el.dataset.equip),rs=itemRows(kind,item.id).slice(0,equipTrackCap(kind,item.id)+1),target=rs.at(-1).Level/2;v=rs.reduce((best,r,i)=>Math.abs(r.Level-target)<Math.abs(rs[best].Level-target)?i:best,0);}el.value=String(v);changeControl(el);return;}
  const star=e.target.closest('[data-star]');if(star){const ds=star.dataset,v=n(ds.star);changeControl({dataset:{...ds},value:String(v)});return;}
  const spMax=e.target.closest('[data-max-spirit]');if(spMax){const i=n(spMax.dataset.maxSpirit),c=char(),id=ssrAccessory(c,i);if(id){Object.assign(c.spirits[i],{id,category:DB.Spirit[id].Stat,level:spiritMax(id)});drawEquipment();paint();queueSave();}return;}
  const max=e.target.closest('[data-max-item]');if(max){const slot=max.dataset.maxItem;maxItem(equipAt(slot),slotKind(slot));drawEquipment();paint();queueSave();return;}
  const clearUpgrades=e.target.closest('[data-clear-upgrades]');if(clearUpgrades){const slot=clearUpgrades.dataset.clearUpgrades,item=equipAt(slot);if(!E.equipmentProgressionEligible(DB,item,slotKind(slot))){clearLockedUpgrades(item);drawEquipment();paint();queueSave();}return;}
  const clearRunes=e.target.closest('[data-clear-runes]');if(clearRunes){equipAt(clearRunes.dataset.clearRunes).runes=['','',''];drawEquipment();paint();queueSave();return;}
  const runes=e.target.closest('[data-max-runes]');if(runes){const item=equipAt(runes.dataset.maxRunes);if(!E.runeEligible(DB,item,slotKind(runes.dataset.maxRunes)))return;item.runes=item.runes.map(id=>id?gemMax(id):'');drawEquipment();paint();queueSave();return;}
  if(e.target.closest('#linkedMemoryBtn')){const c=char(),id=linkedMemory(c.monsterId);if(id&&isSelectable('PostCard',id,'memory')){replaceItem(c.memory,id,true);drawEquipment();paint();queueSave();}}
 });
 $('#exportRosterBtn').addEventListener('click',()=>{rememberAccount();downloadFile('paranoize_roster.json',JSON.stringify(ROSTER,null,2));});
 $('#exportTextBtn').addEventListener('click',()=>{if(RESULT)downloadFile('paranoize_'+char().monsterId+'_build.txt',buildTextReport(char(),RESULT),'text/plain;charset=utf-8');});
}
(async function init(){try{
 const loaded=await window.ParanoizeDataReady; const data=loaded?.data||window.ParanoizeEmbedded; if(!data?.gameData||!data?.peculiarity)throw Error(loaded?.error||'Embedded game data was not loaded');
 DB={...data.gameData,Peculiarity:data.peculiarity.scalar_by_rank};
 $('#newMonster').innerHTML=Object.keys(DB.Monster).filter(id=>isSelectable('Monster',id)).sort((a,b)=>rarityRank('Monster',b)-rarityRank('Monster',a)||humanCharacter(a).localeCompare(humanCharacter(b))).map(id=>`<option value="${esc(id)}" ${id==='MinamiSwim'?'selected':''}>${esc(monsterName(id))}</option>`).join('');
 let response;try{response=await fetch('/api/roster');if(!response.ok)throw Error(`HTTP ${response.status}`);const saved=await response.json();ROSTER=saved.roster?normalizeRoster(saved.roster):defaultRoster()}catch(e){ROSTER=defaultRoster();localFallback=true;saveStatus('Browser save unavailable — export JSON','bad');showError(new Error('Browser storage is unavailable. '+e.message))}
 if(!localFallback)saveStatus('Ready — changes auto-save');
 initializeBuildAccounts();try{await refreshSharedBuilds();if(!ROSTER.characters.some(c=>c.saveId===ROSTER.activeId))ROSTER.activeId=ROSTER.characters[0].saveId;restoreAccount(char());}catch(e){console.warn('Shared roster unavailable',e);}
 renderAll();setupEvents();mountBuildAccount();drawNewMonsterPreview();$('#loadStatus').hidden=true;record(`Loaded ${ROSTER.characters.length} saved build(s)`);
 }catch(e){$('#loadStatus').textContent='Unable to initialize calculator';showError(e)}})();
