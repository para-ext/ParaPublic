/* Static edition: all personal state is in this browser, separated by deployment path. */
(()=>{'use strict';
const root=new URL('.',location.href);
const prefix='paranoize-public:v1:'+root.pathname+':';
const nativeFetch=window.fetch.bind(window);
const defaults={workspace:{schemaVersion:1,revision:0,profiles:[],teams:[],folders:[],leaderProfiles:[],characterBuilds:[]},roster:null,squads:{schemaVersion:1,squads:[]},war:{workspaces:{}}};
const copy=x=>JSON.parse(JSON.stringify(x));
const read=(key,fallback)=>{const raw=localStorage.getItem(prefix+key);return raw===null?copy(fallback):JSON.parse(raw)};
const write=(key,data)=>{const raw=JSON.stringify(data);if(raw.length>4*1024*1024)throw Error('Browser save is too large. Reduce saved builds before saving.');localStorage.setItem(prefix+key,raw);return data};
const response=(obj,status=200)=>new Response(JSON.stringify(obj),{status,headers:{'Content-Type':'application/json'}});
let recDefault,recPrevious,recAlpha9,banners;
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function migrateRows(values,oldRows,newRows){
 const old=new Map(oldRows.map(x=>[x.id,x])),next=new Map(newRows.map(x=>[x.id,x]));
 const rows=values.map(r=>{const a=old.get(r.id),b=next.get(r.id);if(!a||!b)return r;
  const out={...r};for(const [k,v] of Object.entries(b))if(same(r[k],a[k]))out[k]=copy(v);return out;});
 for(const b of newRows)if(!old.has(b.id)&&!rows.some(x=>x.id===b.id))rows.push(copy(b));return rows;
}
function migratePrefs(x,a,b){
 const strategy={...x.strategy};for(const [k,v] of Object.entries(b.strategy))if(same(strategy[k],a.strategy[k]))strategy[k]=copy(v);
 return {...x,strategy,rules:migrateRows(x.rules,a.rules,b.rules),objectives:migrateRows(x.objectives,a.objectives,b.objectives)};
}
function migrateRecommender(x,a,b){
 
 const out=migratePrefs(x,a,b),appendTags=tags=>[...tags,...b.tags.filter(t=>!a.tags.some(q=>q.id===t.id)&&!tags.some(q=>q.id===t.id)).map(copy)];
 out.tags=appendTags(x.tags);
 out.rulePresets=(x.rulePresets||[]).map(p=>{
  const prev=a.rulePresets.find(q=>q.id===p.id),next=b.rulePresets.find(q=>q.id===p.id);
  return prev&&next?{...p,data:migratePrefs(p.data,prev.data,next.data)}:p;
 });
 out.tagPresets=(x.tagPresets||[]).map(p=>({...p,data:{...p.data,tags:appendTags(p.data.tags)}}));
 out.core=x.core||copy(b.core);out.researchVersion=b.researchVersion;return out;
}
async function getData(path){const r=await nativeFetch(new URL(path,root));if(!r.ok)throw Error('Reference data unavailable');return r.json()}
function valid(key,d){
 if(!d||typeof d!=='object'||Array.isArray(d))throw Error('Invalid save');
 if(key==='workspace'){
  if(d.schemaVersion!==1||!Number.isInteger(d.revision)||!Array.isArray(d.teams)||d.profiles?.length||!Array.isArray(d.characterBuilds)||!Array.isArray(d.leaderProfiles)||!Array.isArray(d.folders))throw Error('Invalid manual workspace');
  const limits={unassigned:1,war:1,arena:4,ruins:4};
  for(const t of d.teams){if(t.mode!=='theory'||t.profileId||!limits[t.format||'unassigned']||!Array.isArray(t.slots)||t.slots.length!==6||!Array.isArray(t.extraSquads||[])||1+(t.extraSquads||[]).length>limits[t.format||'unassigned']||(t.extraSquads||[]).some(s=>!Array.isArray(s)||s.length!==6))throw Error('Invalid manual formation');}
 }else if(key==='recommender'){if(d.schemaVersion!==10||!Number.isInteger(d.revision)||!Array.isArray(d.rules)||!Array.isArray(d.tags)||!Array.isArray(d.squad)||d.squad.length!==6||!Array.isArray(d.objectives))throw Error('Invalid recommender settings');}
 else if(key==='roster'){if(d.schemaVersion!==1||!d.account||!Array.isArray(d.characters))throw Error('Invalid character builds');}
 else throw Error('Read-only feature');
}
async function api(path,options={}){
 const method=(options.method||'GET').toUpperCase();
 const key=path.slice(5);
 try{
  if(key==='banners'&&method==='GET')return response(banners??=await getData('assets/public_banners.json?v=pa1017'));
  if(key==='recommender'||key==='recommender/validate')recDefault??=await getData('assets/recommender_defaults.json?v=pa1017');
  if(method==='GET'){
   if(key==='roster')return response({roster:read(key,null)});
   if(key==='recommender'){const x=read(key,recDefault);if((x.researchVersion||0)>=13){x.strategy.archetypeMin??=2;x.strategy.mainBudget??=2;for(const p of x.rulePresets||[])if(p.data?.strategy){p.data.strategy.archetypeMin??=2;if(recDefault.rulePresets.some(q=>q.id===p.id)&&p.data.strategy.mainBudget===3)p.data.strategy.mainBudget=2;p.data.strategy.mainBudget??=2;}return response(x);}const v12=await getData('assets/recommender_alpha1011_defaults.json');if((x.researchVersion||0)>=12)return response(migrateRecommender(x,v12,recDefault));const prev=await getData('assets/recommender_alpha11_defaults.json');let y=x;if((x.researchVersion||0)<10){recAlpha9??=await getData('assets/recommender_alpha9_defaults.json');if((x.researchVersion||0)<8){recPrevious??=await getData('assets/recommender_alpha7_defaults.json');y=migrateRecommender(x,recPrevious,recAlpha9);}y=migrateRecommender(y,recAlpha9,prev);}return response(migrateRecommender(migrateRecommender(y,prev,v12),v12,recDefault));}
   if(key==='workspace'||key==='squads')return response(read(key,defaults[key]));
   if(key==='opponents')return response({revision:0,opponents:[],fixtures:[],warSquads:{}});
   return response({error:'Feature unavailable'},404);
  }
  if(method!=='POST')return response({error:'Unsupported operation'},405);
  const d=JSON.parse(options.body||'null');
  if(key==='recommender/validate'){valid('recommender',d);return response({ok:true})}
  valid(key,d);
  if(key==='workspace'||key==='recommender'){
   const old=read(key,key==='workspace'?defaults.workspace:recDefault);
   if(d.revision!==old.revision)return response({error:'Changed in another tab. Reload before saving.'},409);
   return response(write(key,{...d,revision:old.revision+1}));
  }
  write(key,d);return response({ok:true});
 }catch(e){return response({error:e.message},400)}
}
// Compatibility bridge: no request to an API endpoint ever leaves the browser.
window.fetch=(input,opt)=>typeof input==='string'&&input.startsWith('/api/')?api(input,opt):nativeFetch(input,opt);
window.PublicLab={read,write,root,prefix};
})();
