/* v0.9.3: Offline account snapshot conversion and independent theory teams. */
(function(root){'use strict';
const clone=x=>JSON.parse(JSON.stringify(x)), vals=x=>Object.values(x||{}), entries=x=>Object.entries(x||{}), own=(o,k)=>Object.hasOwn(o||{},k), id=()=>globalThis.crypto?.randomUUID?.()||`${Date.now()}-${Math.random().toString(36).slice(2)}`;
const count=(o,k,n=1)=>{o[k]=(o[k]||0)+n;};
const integer=(v,label,min=0,max=Number.MAX_SAFE_INTEGER)=>{if(!Number.isSafeInteger(v)||v<min||v>max)throw Error(`${label}: invalid integer ${v}`);return v};
const blankEquip=()=>({id:'',trackIndex:0,peculiarity:0,history:0,arcane:0,awakening:0,runes:['','','']});
const blankSpirit=()=>({id:'',level:1});
function level(xp,table){integer(xp,'XP');if(!Array.isArray(table)||!table.length)throw Error('Missing native XP table');let i=0;while(i+1<table.length&&table[i+1]<=xp)i++;return i+1;}
function emptyAccount(db,E,defs){return {leader:1,connectionMode:'sets',connections:E.mergeConnectionSeeds(db,{definitions:[],selected:[]},defs),research:Object.fromEntries(Object.keys(db.Campus.Reports).map(k=>[k,{level:0,mode:'auto'}])),finalBaseScalar:1,baseOverrides:{},derivedOverrides:{}};}
function blankCharacter(model){return {saveId:'build-'+id(),monsterId:model,nickname:'',level:1,limitBreak:0,awakening:0,potential:0,warWins:0,memory:blankEquip(),main:blankEquip(),subs:[blankEquip(),blankEquip()],spirits:[blankSpirit(),blankSpirit(),blankSpirit()],reference:{}};}
const FORMATS=Object.freeze({unassigned:{label:'Unassigned',limit:1},war:{label:'Yakuza Royale',limit:1},arena:{label:'Arena',limit:4},ruins:{label:'Ruins',limit:4}});
const formatOf=t=>Object.hasOwn(FORMATS,t?.format)?t.format:'unassigned';
const teamSquads=t=>[t.slots,...(t.extraSquads||[])];
const teamFormation=(t,i=0)=>({...t,slots:teamSquads(t)[i],warWins:['arena','ruins'].includes(formatOf(t))?0:t.warWins});
function setFormat(t,format){if(!Object.hasOwn(FORMATS,format))throw Error('Unknown format');if(teamSquads(t).length>FORMATS[format].limit)throw Error('Remove extra formations before changing to '+FORMATS[format].label);t.format=format;return t;}
function addSquad(t){if(teamSquads(t).length>=FORMATS[formatOf(t)].limit)throw Error('Formation limit reached');(t.extraSquads??=[]).push(Array(6).fill(null));}
function removeSquad(t,i){if(!Number.isInteger(i)||i<1||i>=teamSquads(t).length)throw Error('Only additional formations can be removed');t.extraSquads.splice(i-1,1);}
function groupReport(db,E,S,t,p){
 const squads=teamSquads(t),reports=squads.map((slots,i)=>validateTeam(db,E,S,teamFormation(t,i),p));
 const errors=reports.flatMap((r,i)=>r.errors.map(e=>squads.length>1?'Squad '+(i+1)+': '+e:e));
 if(squads.length>FORMATS[formatOf(t)].limit)errors.push('Too many formations for '+FORMATS[formatOf(t)].label);
 if(formatOf(t)==='arena'&&squads.length>1){const all=squads.flat().filter(Boolean).map(c=>c.monsterId);if(new Set(all).size!==all.length)errors.push('Arena formations must use distinct characters for a combined lineup.');}
 if(t.mode==='owned'&&squads.length>1&&p){
  const used=new Set(),runes={};
  for(const c of squads.flat().filter(Boolean))for(const [kind,v] of slotsOf(c)){if(!v?.id)continue;if(v.itemKey){if(used.has(v.itemKey))errors.push('Owned item reused across formations: '+v.id);used.add(v.itemKey);}if(kind!=='Spirit')for(const r of v.runes||[])if(r)count(runes,r);}
  for(const [k,n] of entries(runes))if(n>(p.runeTotal[k]||0))errors.push('Across formations, rune '+k+': '+n+' used, '+(p.runeTotal[k]||0)+' owned');
 }
 return {errors:[...new Set(errors)],reports,power:reports.reduce((n,x)=>n+x.power,0)};
}
function tags(value){const seen=new Set();return String(value||'').split(',').map(s=>s.trim()).filter(s=>s&&!seen.has(s.toLowerCase())&&seen.add(s.toLowerCase())).map(s=>s.slice(0,40)).slice(0,20);}
function cleanBuild(c){const x=clone(c);delete x.capturedAccount;delete x.nativeXp;for(const k of ["buildAccount","buildLeaderProfileId","buildLeaderName","sharedBuildId","sharedSavedAt","sharedFingerprint","sharedAccountFingerprint","reusableBuildId"])delete x[k];for(const [,v] of slotsOf(x))if(v)delete v.itemKey;return x;}
function makeBuild(name,c,account,leaderProfileId=null,leaderName=""){const label=String(name||'').trim().slice(0,100);if(!label)throw Error('Name the build');return {id:id(),name:label,character:cleanBuild(c),account:clone(account),leaderProfileId,leaderName,savedAt:new Date().toISOString()};}
function makeLeader(name,account){const label=String(name||'').trim().slice(0,100);if(!label)throw Error('Name the leader profile');return {id:id(),name:label,account:clone(account),savedAt:new Date().toISOString()};}
function scopedFolder(folder,format,profileId){return folder&&folder.format===format&&(folder.profileId||null)===(profileId||null);}
function newTeam(db,E,defs,profile=null,mode='theory',page=null){const team={id:id(),name:'New squad',mode,profileId:profile?.id||null,profileImportedAt:profile?.importedAt||null,account:profile?clone(profile.account):emptyAccount(db,E,defs),slots:Array(6).fill(null),warWins:0,format:'unassigned',extraSquads:[],folderId:null,tags:[],leaderProfileId:null};if(page&&profile){team.name=page.label;team.slots=page.slots.map(k=>k?clone(profile.characters.find(c=>c.monsterId===k)||null):null);}return team;}
function chooseCharacter(team,slot,model,profile){if(!model){team.slots[slot]=null;return;}const actual=profile?.characters.find(c=>c.monsterId===model);if(team.mode!=='theory'&&!actual)throw Error('Character not owned');team.slots[slot]=actual?clone(actual):blankCharacter(model);}
const slotsOf=c=>[['PostCard',c.memory,'memory'],['Accessory',c.main,'main'],...c.subs.map((v,i)=>['SubAccessory',v,'sub'+i]),...c.spirits.map((v,i)=>['Spirit',v,'spirit'+i])];
function validateTeam(db,E,S,team,profile){const errors=[],fighters=[],used=new Set(),runes={},monsters=new Set();if(!['theory','progression','owned'].includes(team.mode)||!Array.isArray(team.slots)||team.slots.length!==6||!Number.isInteger(team.warWins)||team.warWins<0||team.warWins>10000)return {errors:['Invalid squad structure or fatigue'],fighters:[],power:0,runes:{}};const constrained=team.mode!=='theory',inventoryOnly=team.mode==='owned';if(constrained&&(!profile||!profile.complete))errors.push('Account-restricted mode requires complete, reconciled account data');if(constrained&&profile&&team.profileImportedAt!==profile.importedAt)errors.push('Profile was refreshed; rebase or clone the team before validating against new inventory');if(constrained&&profile&&JSON.stringify(team.account)!==JSON.stringify(profile.account))errors.push('Account progression differs from profile');
 if(team.slots.some((c,i)=>c&&team.slots.slice(0,i).some(v=>!v)))errors.push('Fill slots consecutively; the battle engine compacts empty positions');
 for(const [i,c] of team.slots.entries()){if(!c)continue;if(monsters.has(c.monsterId))errors.push('Duplicate character '+c.monsterId);monsters.add(c.monsterId);const original=profile?.characters.find(x=>x.monsterId===c.monsterId);
  if(constrained){if(!original)errors.push('Not owned: '+c.monsterId);else for(const k of ['level','limitBreak','awakening','potential'])if(c[k]>original[k]||c[k]<0)errors.push(`${c.monsterId}: ${k} exceeds owned progression`);}
  for(const [kind,v,label] of slotsOf(c)){if(!v?.id)continue;if(inventoryOnly){const item=profile?.inventory.find(x=>x.key===v.itemKey&&x.kind===kind);if(!item||item.value.id!==v.id)errors.push(`${c.monsterId} ${label}: item not owned`);else{if(used.has(item.key))errors.push('Item used twice: '+item.value.id);used.add(item.key);for(const k of kind==='Spirit'?['level']:['trackIndex','peculiarity','history','arcane','awakening'])if(v[k]!==item.value[k])errors.push(`${c.monsterId} ${label}: owned item upgrades must match capture`);}}if(kind!=='Spirit')for(const r of v.runes||[])if(r)count(runes,r);}
  try{if(!Number.isInteger(c.awakening)||c.awakening<0||c.awakening>4||!Number.isInteger(c.potential)||c.potential<0||c.potential>E.maxPotential(db,team.account.leader,c.monsterId))throw Error('Invalid progression');for(const [kind,v] of slotsOf(c))if(kind!=='Spirit'&&v?.id&&(!Number.isInteger(v.awakening)||v.awakening<0||v.awakening>4))throw Error('Invalid item awakening');fighters.push(S.fighter(db,E,team.account,c,i+1,team.warWins,c.monsterId));}catch(e){errors.push(`Slot ${i+1}: ${e.message}`);}}
 if(inventoryOnly&&profile)for(const [k,n] of entries(runes))if(n>(profile.runeTotal[k]||0))errors.push(`Rune ${k}: ${n} used, ${profile.runeTotal[k]||0} owned`);
 if(!fighters.length)errors.push('Select at least one character');return {errors:[...new Set(errors)],fighters,power:fighters.reduce((n,x)=>n+x.power,0),runes};}
function roster(profileOrTeam){const chars=profileOrTeam.characters||profileOrTeam.slots.filter(Boolean);const clean=chars.map(c=>{const x=clone(c);delete x.nativeXp;for(const [,v] of slotsOf(x))if(v)delete v.itemKey;return x;});return {schemaVersion:1,app:'Paranoize Lab v0.9.3',account:clone(profileOrTeam.account),characters:clean,activeId:clean[0]?.saveId};}
function transfer(team){const r=roster(team);return {schemaVersion:1,roster:r,squad:{id:team.id,name:team.name,slots:team.slots.map(c=>c?.saveId||''),warWins:team.warWins}};}
root.ParanoizeAccounts={clone,level,emptyAccount,blankCharacter,blankEquip,blankSpirit,newTeam,chooseCharacter,validateTeam,roster,transfer,slotsOf,FORMATS,formatOf,teamSquads,teamFormation,setFormat,addSquad,removeSquad,groupReport,tags,cleanBuild,makeBuild,makeLeader,scopedFolder,id};
})(typeof window!=='undefined'?window:globalThis);
