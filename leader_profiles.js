/* Named account setups use the existing revision-checked workspace in both editions. */
((root,factory)=>{const api=factory(root);if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ParanoizeLeaderProfiles=api;})(typeof window!=='undefined'?window:globalThis,root=>{
'use strict';
const clone=x=>JSON.parse(JSON.stringify(x));
const escape=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const shortStat=s=>({Strength:'STR',Vitality:'VIT',WillPower:'TEN',Intelligence:'INT',HP:'HP',Atk:'ATK',PAtk:'P ATK',PDef:'P DEF',MAtk:'S ATK',MDef:'S DEF'}[s]||s);
function connectionCards(db,connections,{attribute='data-connection',disabled=false,query=''}={}){
 const loc=root.ParanoizeLocalization||{},art=root.ParanoizeArt?.icons||{},selected=new Set(connections?.selected||[]);
 const member=id=>db.Monster[id]?loc.characters?.[id]?.displayName||'Name unavailable':loc.items?.PostCard?.[id]?.name||'Name unavailable';
 return (connections?.definitions||[]).map(d=>{
  const name=root.ParanoizeConnectionNames?.[d.id]||d.name||'Unnamed connection',reward=d.rewards.map(r=>shortStat(r.stat)+' +'+r.amount+(r.type==='percent'?'%':r.type==='rankScaled'?' × Leader Lv.':'')).join(' · ')||'Collection reward',search=[name,reward,...d.members.map(member)].join(' ').toLowerCase();
  const thumbs=d.members.map(id=>{const src=art[db.Monster[id]?'Character':'Memory']?.[id];return '<span title="'+escape(member(id))+'">'+(src?'<img class="connectionIcon" src="'+escape(src)+'" alt="" loading="lazy">':'<span class="connectionIcon iconFallback">?</span>')+'</span>';}).join('')+(d.unreleasedMember?'<span class="connectionIcon iconFallback" title="Unreleased character">?</span>':'');
  return '<label class="connectionCard '+(selected.has(d.id)?'checked':'')+'" data-connection-search-text="'+escape(search)+'" '+(search.includes(query.toLowerCase().trim())?'':'hidden')+'><input type="checkbox" '+attribute+'="'+escape(d.id)+'" '+(selected.has(d.id)?'checked':'')+' '+(disabled?'disabled':'')+'><div class="connectionText"><strong>'+escape(name)+'</strong><span>'+escape(reward)+'</span></div><div class="connectionThumbs">'+thumbs+'</div></label>';
 }).join('')||'<p class="hint">No known Connections available.</p>';
}
function connectionPicker(db,connections,options={}){
 return '<div class="sharedConnectionPicker"><div class="connectionToolbar"><label>Find a Connection<input type="search" data-connection-query placeholder="Name, character or bonus" value="'+escape(options.query||'')+'"></label><div class="actions"><button type="button" data-connection-bulk="none" '+(options.disabled?'disabled':'')+'>No Connections</button><button type="button" data-connection-bulk="all" '+(options.disabled?'disabled':'')+'>All Connections</button></div></div><p class="hint" data-connection-count>'+ (connections?.selected?.length||0)+' / '+(connections?.definitions?.length||0)+' active</p><div class="connectionCards">'+connectionCards(db,connections,options)+'</div></div>';
}
function filterConnections(el,query){for(const row of el.querySelectorAll('[data-connection-search-text]'))row.hidden=!row.dataset.connectionSearchText.includes(query.toLowerCase().trim());}
function bulkConnections(connections,which){connections.selected=which==='all'?(connections.definitions||[]).map(d=>d.id):[];}
function rows(w){return [...(w.leaderProfiles||[]).map(p=>({...p,kind:'named'})),...(w.profiles||[]).filter(p=>p.account).map(p=>({...p,id:'capture:'+p.id,kind:'captured'}))].sort((a,b)=>a.name.localeCompare(b.name)||a.id.localeCompare(b.id));}
function options(w,selected=''){return '<option value="">Manual / current settings</option>'+rows(w).map(p=>'<option value="'+escape(p.id)+'" '+(p.id===selected?'selected':'')+'>'+escape(p.name+' · Lv '+p.account.leader+(p.kind==='captured'?' · captured':''))+'</option>').join('');}
function normalize(db,E,a,seeds){
 const copy=clone(a||{}),existing=copy.connections||{definitions:[],selected:[]},merged=E.mergeConnectionSeeds(db,existing,seeds||[]);
 // Old claim-based saves retain their active set; omitted catalog entries are never automatically activated.
 const selected=Array.isArray(merged.selected)?merged.selected:E.connectionTotals(db,merged).active;
 return {connectionMode:'sets',finalBaseScalar:1,baseOverrides:{},derivedOverrides:{},...copy,leader:Math.max(1,Math.min(200,Math.trunc(Number(copy.leader)||1))),connections:{...merged,selected},research:Object.fromEntries(Object.keys(db.Campus.Reports).map(k=>[k,E.normalizeResearch(db,k,copy.research?.[k])]))};
}
function clearCapturedResearch(a,id){if(!a.capturedCampus)return;const r=(root.ParanoizeResearchData||[]).find(r=>r.id===id);if(r){delete a.capturedCampus[r.stat];if(r.stat2)delete a.capturedCampus[r.stat2];}}
function researchLabel(id){const r=(root.ParanoizeResearchData||[]).find(r=>r.id===id);return r?r.name+' · '+r.building:'Research';}
async function workspace(){const r=await root.fetch('/api/workspace'),w=await r.json();if(!r.ok||w.error)throw Error(w.error||'Workspace unavailable');return w;}
function upsert(w,label,account,overwrite=false){
 label=String(label||'').trim();if(!label||label.length>100)throw Error('Enter an account name (1–100 characters).');
 const old=(w.leaderProfiles||[]).find(p=>p.name.toLowerCase()===label.toLowerCase());
 if(old&&!overwrite)throw Error('A named account already exists. Confirm update to replace its settings.');
 const id=old?.id||root.crypto?.randomUUID?.()||'leader-'+Date.now()+'-'+Math.random().toString(36).slice(2);
 const row={id,name:label,account:clone(account),savedAt:new Date().toISOString()};
 return {row,next:{folders:[],characterBuilds:[],profiles:[],teams:[],...w,leaderProfiles:[...(w.leaderProfiles||[]).filter(p=>p.id!==id),row]}};
}
async function saveNamed(label,account,confirmUpdate=()=>false){
 const w=await workspace(),old=(w.leaderProfiles||[]).find(p=>p.name.toLowerCase()===String(label).trim().toLowerCase());
 if(old&&!confirmUpdate(old))return null;
 const {row,next}=upsert(w,label,account,!!old),r=await root.fetch('/api/workspace',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(next)}),saved=await r.json();
 if(!r.ok||saved.error)throw Error(saved.error||'Unable to save account');return {row,workspace:saved};
}
// Optional profile picker. A load explicitly copies a snapshot. It never mutates another saved team.
async function mount(el,{onApply,onSave,getAccount,selected='',label='Saved account setup',onError=()=>{}}={}){
 if(!el?.querySelector)return;
 el.innerHTML='<div class="sharedAccountBar"><label>'+escape(label)+'<select data-account-picker aria-label="'+escape(label)+'"><option>Loading saved accounts…</option></select></label><button type="button" data-account-apply disabled>Apply</button>'+(getAccount?'<button type="button" data-account-save>Save / update named setup</button>':'')+'<button type="button" data-account-refresh>Refresh</button></div><p class="hint" data-account-message>Optional. Applying copies the saved settings; edits do not alter the named setup until saved explicitly.</p>';
 const sel=el.querySelector('[data-account-picker]'),apply=el.querySelector('[data-account-apply]'),msg=el.querySelector('[data-account-message]');let w=null;
 async function refresh(keep=sel.value){try{w=await workspace();sel.innerHTML=options(w,keep);apply.disabled=!sel.value;msg.textContent='Optional. Applying copies the saved settings; edits do not alter the named setup until saved explicitly.';}catch(e){sel.innerHTML='<option value="">Manual / current settings</option>';apply.disabled=true;msg.textContent='Saved accounts unavailable. Manual settings remain available.';}}
 sel.onchange=()=>apply.disabled=!sel.value;
 apply.onclick=async()=>{try{const id=sel.value;w=await workspace();const p=rows(w).find(p=>p.id===id);if(!p)throw Error('Account no longer available. Refresh the list.');onApply?.(clone(p.account),p);msg.textContent='Applied '+p.name+' · Leader Lv '+p.account.leader+'.';}catch(e){msg.textContent=e.message;onError(e);}};
 el.querySelector('[data-account-refresh]').onclick=()=>refresh();
 const save=el.querySelector('[data-account-save]');if(save)save.onclick=async()=>{try{const found=rows(w||{}).find(p=>p.id===sel.value&&p.kind==='named'),name=root.prompt('Name this account setup',found?.name||'Leader '+getAccount().leader);if(name===null)return;const result=await saveNamed(name,getAccount(),p=>root.confirm('Update saved account "'+p.name+'"? Existing saved squads retain their snapshots.'));if(!result)return;w=result.workspace;sel.innerHTML=options(w,result.row.id);apply.disabled=false;msg.textContent='Saved '+result.row.name+'. Available on other pages.';onSave?.(result.row);}catch(e){msg.textContent=e.message;onError(e);}};
 await refresh(selected);
}
return {connectionCards,connectionPicker,filterConnections,bulkConnections,rows,options,normalize,researchLabel,clearCapturedResearch,workspace,upsert,saveNamed,mount};
});
