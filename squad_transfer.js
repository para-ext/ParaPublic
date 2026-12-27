/* Portable manual squad JSON. No account identity, inventory keys, or raw responses. */
(function(root){'use strict';
const P=()=>root.ParanoizeAccounts;
const obj=(x,label)=>{if(!x||typeof x!=='object'||Array.isArray(x))throw Error('Invalid '+label);return x};
const str=(x,label,max=100)=>{if(typeof x!=='string'||x.length>max)throw Error('Invalid '+label);return x};
const int=(x,label,min,max)=>{if(!Number.isSafeInteger(x)||x<min||x>max)throw Error('Invalid '+label);return x};
const number=(x,label)=>{if(typeof x!=='number'||!Number.isFinite(x))throw Error('Invalid '+label);return x};
function array(x,n,label){if(!Array.isArray(x)||x.length!==n)throw Error('Expected '+n+' '+label);return x;}
function account(db,E,a){
 obj(a,'leader profile');
 const o=P().emptyAccount(db,E,[]);
 o.leader=int(a.leader,'leader level',1,200);
 if(!['sets','manual'].includes(a.connectionMode))throw Error('Invalid connection mode');
 o.connectionMode=a.connectionMode;
 const c=obj(a.connections||{definitions:[]},'connections');
 const definitions=(c.definitions||[]).map(d=>({id:str(d.id,'connection ID',200),members:d.members.map(m=>str(m,'connection member',200)),rewards:d.rewards.map(r=>({stat:r.stat,type:r.type,amount:r.amount}))}));
 o.connections=E.validateConnections(db,{definitions,owned:c.owned,progress:c.progress,claimed:c.claimed,...(c.selected!==undefined?{selected:c.selected}:{})});
 for(const [k,v] of Object.entries(a.research||{})){if(!Object.hasOwn(o.research,k))throw Error('Unknown research');o.research[k]={level:int(v.level,'research level',0,840),mode:v.mode==='auto'?'auto':str(v.mode,'research mode',40)};for(const color of ['purple','yellow','green'])if(v[color]!==undefined)o.research[k][color]=number(v[color],'research percent');}
 o.finalBaseScalar=number(a.finalBaseScalar??1,'base scalar');
 for(const key of ['baseOverrides','derivedOverrides'])for(const [s,v] of Object.entries(a[key]||{})){if(!E.STAT_KEYS.includes(s))throw Error('Unknown stat override');o[key][s]={};for(const prop of ['fixed','rankScaled','percent','campus'])if(v[prop]!==undefined)o[key][s][prop]=number(v[prop],prop);}
 if(a.capturedCampus){o.capturedCampus={};for(const [stat,colors] of Object.entries(a.capturedCampus)){if(!E.STAT_KEYS.includes(stat))throw Error('Unknown campus stat');o.capturedCampus[stat]={};for(const color of ['Fire','Water','Earth'])if(colors[color]!==undefined)o.capturedCampus[stat][color]=number(colors[color],'campus bonus');}}
 return o;
}
function item(db,kind,x){
 obj(x,'equipment');const id=str(x.id??'','item ID',200);
 if(id&&!Object.hasOwn(db[kind],id))throw Error('Unknown catalog item '+id);
 if(kind==='Spirit'){const r={id,level:int(x.level??1,'accessory level',1,20)};if(x.category!==undefined)r.category=str(x.category,'accessory category',40);return r;}
 const r={id};for(const k of ['trackIndex','peculiarity','history','arcane','awakening'])r[k]=int(x[k]??0,k,0,k==='awakening'?4:['history','arcane'].includes(k)?40:280);
 r.runes=array(x.runes??['','',''],3,'runes').map(v=>{if(v&&!Object.hasOwn(db.Gem,v))throw Error('Unknown rune '+v);return str(v,'rune',200)});return r;
}
function member(db,E,c){
 if(c===null)return null;obj(c,'character');
 const id=str(c.monsterId,'character ID',200);if(!Object.hasOwn(db.Monster,id)||db.Monster[id].Visible===false||root.ParanoizeEncyclopediaSections?.bossPortraits?.[id])throw Error('Unknown or unavailable character '+id);
 const x={monsterId:id,nickname:str(c.nickname??'','nickname'),level:int(c.level,'level',1,200),limitBreak:int(c.limitBreak,'limit break',0,7),awakening:int(c.awakening,'awakening',0,4),potential:int(c.potential,'potential',0,1000000000),warWins:int(c.warWins??0,'fatigue wins',0,10000),memory:item(db,'PostCard',c.memory),main:item(db,'Accessory',c.main),subs:array(c.subs,2,'sub-equipment slots').map(v=>item(db,'SubAccessory',v)),spirits:array(c.spirits,3,'accessories').map(v=>item(db,'Spirit',v))};
 if(c.capturedAccount)x.capturedAccount=account(db,E,c.capturedAccount);
 return x;
}
function encode(db,E,t){
 const format=P().formatOf(t),formations=P().teamSquads(t).map(s=>array(s,6,'slots').map(c=>member(db,E,c)));
 return {schema:'paranoize-team',schemaVersion:1,name:str(t.name,'team name'),format,tags:P().tags((t.tags||[]).join(',')),warWins:int(t.warWins??0,'fatigue wins',0,10000),account:account(db,E,t.account),formations};
}
function decode(db,E,S,input){
 if(typeof input==='string'){if(input.length>2000000)throw Error('Squad JSON exceeds 2 MB');try{input=JSON.parse(input)}catch(e){throw Error('Invalid JSON: '+e.message)}}
 obj(input,'team JSON');
 // Accept older single-squad roster downloads and old transfer envelopes.
 if(input.schema!=='paranoize-team'&&input.schemaVersion===1){
  const roster=input.roster||input;
  if(!Array.isArray(roster.characters))throw Error('Expected a portable team or squad roster JSON');
  const members=input.squad?.slots?input.squad.slots.map(id=>{if(!id)return null;const c=roster.characters.find(x=>x.saveId===id);if(!c)throw Error('Missing roster member');return c;}):roster.characters;
  if(members.length>6)throw Error('Legacy roster exceeds six characters; export one squad at a time');
  input={schema:'paranoize-team',schemaVersion:1,name:input.squad?.name||'Imported squad',format:'unassigned',tags:[],warWins:input.squad?.warWins??0,account:roster.account,formations:[[...members,...Array(6-members.length).fill(null)]]};
 }
 if(input.schema!=='paranoize-team'||input.schemaVersion!==1)throw Error('Unsupported team JSON version');
 const f=input.format;if(!Object.hasOwn(P().FORMATS,f))throw Error('Unknown team format');
 if(!Array.isArray(input.formations)||!input.formations.length||input.formations.length>P().FORMATS[f].limit)throw Error('Formation count exceeds format limit');
 const t=P().newTeam(db,E,[]);t.name=str(input.name,'team name').trim();if(!t.name)throw Error('Name the team');t.format=f;t.tags=P().tags((input.tags||[]).map(v=>str(v,'tag',40)).join(','));t.warWins=int(input.warWins??0,'fatigue wins',0,10000);t.account=account(db,E,input.account);
 const formations=input.formations.map(s=>array(s,6,'slots').map(c=>c===null?null:{...member(db,E,c),saveId:'build-'+P().id(),reference:{}}));t.slots=formations[0];t.extraSquads=formations.slice(1);
 const report=P().groupReport(db,E,S,t,null);const errors=report.errors.filter(x=>!x.endsWith('Select at least one character'));if(errors.length)throw Error(errors.join('; '));return {team:t,report};
}
// Folder-scoped portable backup. Paths are display labels, never private account or folder IDs.
const LIBRARY_LIMIT=16*1024*1024;
function validScope(store,s){
 if(!s||!['all','format','account','folder'].includes(s.kind))throw Error('Select a saved squad folder, not an external source.');
 if(s.kind==='all')return;
 if(!Object.hasOwn(P().FORMATS,s.format))throw Error('Unknown destination format');
 if(s.kind==='format')return;
 if(s.profileId&&!store.profiles.some(p=>p.id===s.profileId))throw Error('Destination account is missing');
 if(s.kind==='folder'&&!store.folders.some(f=>f.id===s.folderId&&P().scopedFolder(f,s.format,s.profileId)))throw Error('Destination folder is missing');
}
function inScope(row,s,format){return s.kind==='all'||(format===s.format&&(s.kind==='format'||((row.profileId||null)===(s.profileId||null)&&(s.kind==='account'||(Object.hasOwn(row,'folderId')?row.folderId:row.id)===s.folderId))));}
function backupPath(store,format,profileId,folderId){
 const profile=store.profiles.find(p=>p.id===profileId),folder=store.folders.find(f=>f.id===folderId);
 return {format,account:profileId?(profile?.name||'Missing account'):null,folder:folderId?(folder?.name||'Missing folder'):null};
}
function encodeLibrary(db,E,store,scope){
 validScope(store,scope);
 const rows=store.teams.filter(t=>inScope(t,scope,P().formatOf(t)));
 const folders=store.folders.filter(f=>inScope(f,scope,f.format)).map(f=>backupPath(store,f.format,f.profileId,f.id));
 return {schema:'paranoize-squad-library',schemaVersion:1,scope:{kind:scope.kind,...(scope.kind==='all'?{}:backupPath(store,scope.format,scope.profileId,scope.folderId))},folders,teams:rows.map(t=>({path:backupPath(store,P().formatOf(t),t.profileId,t.folderId),team:encode(db,E,t)}))};
}
function readPath(x){obj(x,'library path');if(!Object.hasOwn(P().FORMATS,x.format))throw Error('Unknown library format');const label=(v,k)=>{if(v===null)return null;const n=str(v,k).trim();if(!n)throw Error('Empty '+k);return n};return {format:x.format,account:label(x.account,'account name'),folder:label(x.folder,'folder name')};}
function decodeLibrary(db,E,S,store,scope,input){
 validScope(store,scope);
 if(typeof input==='string'){if(input.length>LIBRARY_LIMIT)throw Error('Library JSON exceeds 16 MB');try{input=JSON.parse(input)}catch(e){throw Error('Invalid JSON: '+e.message)}}
 obj(input,'library JSON');
 // A single portable team can also be imported directly into the current scope.
 if(input.schema==='paranoize-team')input={schema:'paranoize-squad-library',schemaVersion:1,folders:[],teams:[{path:{format:input.format,account:null,folder:null},team:input}]};
 if(input.schema!=='paranoize-squad-library'||input.schemaVersion!==1||!Array.isArray(input.teams)||!Array.isArray(input.folders)||input.teams.length>200||input.folders.length>200)throw Error('Expected a supported squad library JSON (up to 200 teams and folders).');
 if(store.teams.length+input.teams.length>200)throw Error('Import would exceed the 200-team workspace limit. Remove or export existing teams first.');
 const folders=store.folders.slice(),teams=[],warnings=new Set();
 const fold=n=>n.toLowerCase();
 function destination(path){
  if(scope.kind!=='all'&&path.format!==scope.format)throw Error('Archive contains '+P().FORMATS[path.format].label+'; select All squads or the matching game mode.');
  let profileId=null,folder=path.folder;
  if(scope.kind==='account'||scope.kind==='folder')profileId=scope.profileId||null;
  else if(path.account){
   const matches=store.profiles.filter(p=>fold(p.name)===fold(path.account));
   if(matches.length===1)profileId=matches[0].id;
   else{folder=(path.account+(folder?' / '+folder:'')).slice(0,100);warnings.add('Account "'+path.account+'" is missing or ambiguous; its teams use a named folder under No account.');}
  }
  if(scope.kind==='folder')return {profileId,folderId:scope.folderId};
  let folderId=null;
  if(folder){
   let found=folders.find(f=>P().scopedFolder(f,path.format,profileId)&&fold(f.name)===fold(folder));
   if(!found){if(folders.length>=200)throw Error('Import would exceed the 200-folder workspace limit.');found={id:P().id(),name:folder,format:path.format,profileId};folders.push(found);}
   folderId=found.id;
  }
  return {profileId,folderId};
 }
 for(const f of input.folders){const path=readPath(f);if(!path.folder)throw Error('Missing folder name');destination(path);}
 for(const [i,row] of input.teams.entries()){
  obj(row,'library team');const path=readPath(row.path);
  try{const t=decode(db,E,S,row.team).team;if(t.format!==path.format)throw Error('Team format differs from folder path');const d=destination(path);Object.assign(t,d,{profileImportedAt:store.profiles.find(p=>p.id===d.profileId)?.importedAt||null});teams.push(t);}catch(e){throw Error('Team '+(i+1)+': '+e.message);}
 }
 return {teams,folders,newFolders:folders.length-store.folders.length,warnings:[...warnings]};
}
root.ParanoizeSquadTransfer={encode,decode,encodeLibrary,decodeLibrary,LIBRARY_LIMIT};
})(typeof window!=='undefined'?window:globalThis);
