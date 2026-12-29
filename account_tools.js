/* Shared account bulk editing and roster organization. */
(function(root){
'use strict';
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const rank=r=>({SSR:3,SR:2,R:1,11:3,10:2,9:1}[r]||0);
function group(db,d){
 const ranks=(d.members||[]).map(id=>rank(db.Monster?.[id]?.Rarity??db.PostCard?.[id]?.Rarity));
 if(ranks.includes(3))return 'SSR';
 if(!ranks.length||ranks.includes(0))return 'Unknown';
 return ranks.includes(2)?'SR':'R';
}
function bulk(db,c,rarity,on){
 const ids=new Set(c.definitions.filter(d=>group(db,d)===rarity).map(d=>d.id));
 c.selected=on?[...new Set([...(c.selected||[]),...ids])]: (c.selected||[]).filter(id=>!ids.has(id));
}
function groups(db,c,options={}){
 const selected=new Set(c.selected||[]),labels={SSR:'Requires SSR',SR:'Requires SR (no SSR)',R:'R only',Unknown:'Unclassified requirements'};
 return Object.keys(labels).map(key=>{
 const definitions=(c.definitions||[]).filter(d=>group(db,d)===key);if(!definitions.length)return '';
 const disabled=options.disabled?'disabled':'';
 return '<section class="connectionRaritySection"><div class="connectionRarityHead"><strong>'+labels[key]+' <small>'+definitions.filter(d=>selected.has(d.id)).length+' / '+definitions.length+'</small></strong><div class="actions"><button type="button" class="ghost" data-connection-group="'+key+'" data-group-on="0" '+disabled+'>All off</button><button type="button" class="ghost" data-connection-group="'+key+'" data-group-on="1" '+disabled+'>All on</button></div></div><div class="connectionCards">'+root.ParanoizeLeaderProfiles.connectionCards(db,{...c,definitions},options)+'</div></section>';
 }).join('');
}
function picker(db,c,options={}){
 const disabled=options.disabled?'disabled':'';
 return '<div class="sharedConnectionPicker"><div class="connectionToolbar"><label>Find a Connection<input type="search" data-connection-query value="'+esc(options.query||'')+'" placeholder="Name, character or bonus"></label><div class="actions"><button type="button" class="ghost" data-connection-bulk="none" '+disabled+'>No Connections</button><button type="button" class="primary" data-connection-bulk="all" '+disabled+'>All Connections</button></div></div><div class="fine">'+(c.selected?.length||0)+' / '+(c.definitions?.length||0)+' active · Groups use the highest required rarity (five copies per required character).</div><div data-connection-groups>'+groups(db,c,{...options,attribute:'data-connection'})+'</div></div>';
}
function research(account,level){
 if(level===''||!Number.isInteger(Number(level))||Number(level)<0||Number(level)>840)throw Error('Enter a whole research level from 0 to 840.');
 delete account.capturedCampus;
 for(const id of Object.keys(account.research||{}))account.research[id]={level:Number(level),mode:'auto'};
}
function normalize(r){
 const ids=new Set(r.characters.map(c=>c.saveId)), seen=new Set();
 r.rosterFolders=(Array.isArray(r.rosterFolders)?r.rosterFolders:[]).filter(f=>f&&typeof f.id==='string'&&f.id.startsWith('folder-')&&typeof f.name==='string'&&f.name.trim()&&!seen.has(f.id)&&seen.add(f.id));
 r.rosterFolderByBuild=Object.fromEntries(Object.entries(r.rosterFolderByBuild||{}).filter(([id,f])=>ids.has(id)&&seen.has(f)));
 if(!seen.has(r.rosterView)&&r.rosterView!=='unfiled')r.rosterView='all';
 return r;
}
function folder(r,id){return Object.hasOwn(r.rosterFolderByBuild||{},id)?r.rosterFolderByBuild[id]:'';}
function move(r,id,to){
 if(!r.characters.some(c=>c.saveId===id))return false;
 if(to&&!r.rosterFolders.some(f=>f.id===to))return false;
 if(to)r.rosterFolderByBuild={...r.rosterFolderByBuild,[id]:to};else delete r.rosterFolderByBuild[id];return true;
}
function swap(r,a,b){
 const i=r.characters.findIndex(c=>c.saveId===a),j=r.characters.findIndex(c=>c.saveId===b);
 if(i<0||j<0||i===j)return false;
 [r.characters[i],r.characters[j]]=[r.characters[j],r.characters[i]];return true;
}
function visible(r,match=()=>true){return r.characters.filter(c=>(r.rosterView==='all'||(folder(r,c.saveId)||'unfiled')===r.rosterView)&&match(c));}
root.ParanoizeAccountTools={group,bulk,groups,picker,research,normalize,folder,move,swap,visible};
})(typeof window!=='undefined'?window:globalThis);
