'use strict';
(async()=>{
const $=id=>document.getElementById(id),NS='http://www.w3.org/2000/svg',svg=$('mapSvg');let maps={},store={workspaces:{}},mapId='0',workspace='',selected=null,view=[],highlight=null;
const el=(tag,attrs,parent=svg)=>{const e=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));parent.append(e);return e};
const html=(tag,text,parent,cls)=>{let e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;if(parent)parent.append(e);return e};
const name=(id,w)=>id===null?'Unassigned':id===''?'Unoccupied':w?.cache?.guilds?.[id]?.Name||'Guild name unavailable';
const color=id=>{if(id===null)return '#65747e';if(!id)return '#8e949a';let h=0;for(const c of id)h=(h*31+c.charCodeAt(0))>>>0;return `hsl(${h%360} 72% 49%)`};
const current=()=>{let w=store.workspaces[workspace];return w&&String(w.map)===mapId?w:null};
const nodes=()=>maps[mapId].territories;
const point=(id,w)=>w?.cache?.points?.[id]??nodes()[id].points;
const state=(id,w)=>w?.state?.Castles?.find(t=>t.Name===id);
const owner=(id,w)=>w?.state?state(id,w)?.Owner??null:null;
function updateView(){svg.setAttribute('viewBox',view.join(' '))}
function fit(){let m=maps[mapId];view=[0,0,m.width,m.height];updateView()}
function setMap(k){mapId=String(k);selected=null;highlight=null;$('mapQuickSelect').value=mapId;fit();render()}
function tabs(){let p=$('mapTabs');p.replaceChildren();for(const [id,m] of Object.entries(maps)){let b=html('button',undefined,p,'yr-tab'+(id===mapId?' active':''));b.type='button';b.setAttribute('aria-pressed',String(id===mapId));let im=html('img',undefined,b);im.src=m.art;im.alt='';im.loading='lazy';html('strong',m.name,b);html('small',`${Object.keys(m.territories).length} territories · ${m.render_errors?'Partial art':'Original assets'}`,b);b.onclick=()=>setMap(id)}}
function refreshWorkspace(){let p=$('workspace');p.replaceChildren(new Option('None — map reference',''));for(const k of Object.keys(store.workspaces).sort())p.add(new Option(k,k));p.value=workspace}
function label(g,x,y,s,size,fill='#f2f7f5'){let t=el('text',{x,y,fill,'font-size':size,'font-weight':700,'text-anchor':'middle','paint-order':'stroke','stroke':'#101c23','stroke-width':6,'stroke-linejoin':'round','pointer-events':'none'},g);t.textContent=s;return t}
function render(){let m=maps[mapId],w=current(),ts=nodes(),graph=$('graph').checked;tabs();$('mapCode').textContent='';$('mapTitle').textContent=m.name;$('mapMeta').textContent=`${Object.keys(ts).length} territories · ${m.edges.length} connections · ${Object.keys(ts).reduce((n,id)=>n+point(id,w),0)} points${w?.cache?' (manual/reference values)':' (reference estimates)'}`;svg.replaceChildren();el('rect',{width:m.width,height:m.height,fill:'#172b2b'});if(!graph&&m.art){let image=el('image',{href:m.art,width:m.width,height:m.height});image.addEventListener('error',()=>{$('graph').checked=true;render()},{once:true})}
if(graph||!m.art){for(const [a,b] of m.edges){if(!ts[a]||!ts[b])continue;let [x1,y1]=ts[a].pixel,[x2,y2]=ts[b].pixel;el('line',{x1,y1,x2,y2,stroke:'#a7b5a0','stroke-width':14,'stroke-linecap':'round'})}}
for(const [id,t] of Object.entries(ts)){let [x,y]=t.pixel,k=owner(id,w),p=point(id,w),g=el('g',{class:'yr-node',role:'button',tabindex:0,'aria-label':`${t.name}, ${p} points, ${name(k,w)}`,opacity:highlight===null||k===highlight?1:.35});let isSelected=id===selected;
// Actual terrain stays unchanged. Selection marker is at the serialized territory position.
el('circle',{cx:x,cy:y,r:35,fill:'transparent',stroke:isSelected?'#ffe6a5':(k===null?'#e0e6e1':color(k)),'stroke-width':isSelected?8:5,class:'yr-hit'},g);el('circle',{cx:x,cy:y,r:19,fill:color(k),stroke:'#111c21','stroke-width':3},g);label(g,x,y+10,String(p),27);if($('labels').checked){label(g,x,y+61,t.name.trim(),36);if(k!==null)label(g,x,y+94,name(k,w),29,color(k)==='#8e949a'?'#d6dde0':'#fff')};let tt=el('title',{},g);tt.textContent=`${t.name} · ${p} points · ${name(k,w)}`;g.onclick=()=>{selected=id;render()};g.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();selected=id;render()}}}
updateView();details();tables();drawManual();$('mapNote').textContent=(m.render_errors?`Some map art is incomplete. `:'Region map reference. ')+ 'Paths-only mode shows recorded connections. League layouts have not been independently verified.'}
function details(){let m=maps[mapId],w=current(),t=nodes()[selected];$('territoryCode').textContent='';$('territoryTitle').textContent=t?t.name.trim():'Select a territory';let d=$('territoryDetail');d.replaceChildren();let a=$('adjacent');a.replaceChildren();if(t){let s=state(selected,w);html('div',`${point(selected,w)} points · ${w?.cache?'Manual value':'Reference estimate'}`,d);html('div','Owner: '+name(owner(selected,w),w),d);if(s?.PreviousOwner)html('div','Previous owner: '+name(s.PreviousOwner,w),d);if(s?.BeingAttackedBy)html('div','Attacking guild: '+name(s.BeingAttackedBy,w),d);for(let e of m.edges.filter(e=>e.includes(selected))){let k=e.find(x=>x!==selected);let b=html('button',nodes()[k].name.trim(),a);b.onclick=()=>{selected=k;render()}}}else html('div','Click a building marker to view its points and connected territories.',d,'hint');manualTerritory(w,t,d);let l=$('guildLegend');l.replaceChildren();if(!w?.state){html('div','Create a manual plan to assign guilds.',l,'hint');return}let totals={};for(const id of Object.keys(nodes())){let k=owner(id,w);totals[k]=(totals[k]||0)+point(id,w)}for(const [id,p] of Object.entries(totals).sort((a,b)=>b[1]-a[1])){let k=id==='null'?null:id,b=html('button',undefined,l,'yr-legend');b.type='button';b.style.width='100%';let span=html('span',undefined,b),dot=html('i',undefined,span,'yr-dot');dot.style.background=color(k);span.append(document.createTextNode(name(k,w)));html('strong',p+' pt',b);b.setAttribute('aria-pressed',String(highlight===k));b.onclick=()=>{highlight=highlight===k?null:k;render()}}}
function tables(){let w=current(),c=w?.cache,s=w?.state,st=$('standings'),h=$('history');st.replaceChildren();h.replaceChildren();$('season').textContent=!w?'Map reference only — select or create a plan for this map.':`${workspace} · Manual plan`;let totals={};if(s)for(const id of Object.keys(nodes())){let k=owner(id,w);if(k===null)continue;let a=totals[k]??={count:0,points:0};a.count++;a.points+=point(id,w)}let rows=new Map((c?.Scores||[]).map(r=>[r.Gid,r]));for(const k of Object.keys(totals))if(!rows.has(k))rows.set(k,{Gid:k});if(!rows.size){let r=st.insertRow(),cell=r.insertCell();cell.colSpan=4;cell.textContent='No scores recorded.'}for(const [id,r] of [...rows].sort((a,b)=>(b[1].Score??-1)-(a[1].Score??-1))){let tr=st.insertRow();tr.insertCell().textContent=name(id,w);tr.insertCell().textContent=r.Score??'—';tr.insertCell().textContent=s?(totals[id]?.count??0):'—';tr.insertCell().textContent=s?(totals[id]?.points??0):'—'}let groups=Object.entries(c?.PreviousScores||{});if(!groups.length){html('div','No historical scores recorded.',h,'yr-empty');return}for(const [period,rs] of groups){let det=html('details',undefined,h);html('summary',`Period ${period} (${rs.length} guilds)`,det);let table=html('table',undefined,det,'yr-table');let head=table.createTHead().insertRow();for(const k of ['Guild','Score'])html('th',k,head);let body=table.createTBody();for(const r of rs){let row=body.insertRow();row.insertCell().textContent=name(r.Gid,w);row.insertCell().textContent=r.Score??'—'}}}
function zoom(f,cx=view[0]+view[2]/2,cy=view[1]+view[3]/2){let m=maps[mapId];if(view[2]*f<m.width/12||view[2]*f>m.width*2)return;view=[cx+(view[0]-cx)*f,cy+(view[1]-cy)*f,view[2]*f,view[3]*f];updateView()}
let drag=null;svg.onpointerdown=e=>{if(e.target.closest('.yr-node'))return;drag={x:e.clientX,y:e.clientY,view:[...view],scale:svg.getScreenCTM().a};svg.setPointerCapture(e.pointerId)};svg.onpointermove=e=>{if(!drag)return;view[0]=drag.view[0]-(e.clientX-drag.x)/drag.scale;view[1]=drag.view[1]-(e.clientY-drag.y)/drag.scale;updateView()};svg.onpointerup=svg.onpointercancel=()=>drag=null;svg.addEventListener('wheel',e=>{e.preventDefault();let p=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());zoom(e.deltaY>0?1.15:1/1.15,p.x,p.y)},{passive:false});$('fit').onclick=fit;$('zoomIn').onclick=()=>zoom(.8);$('zoomOut').onclick=()=>zoom(1.25);$('graph').onchange=$('labels').onchange=render;
const panel=$('mapPanel'),fullButton=$('fullscreen'),detailButton=$('toggleDetails');
let fallback=false, priorHidden=false;
function isFull(){return document.fullscreenElement===panel||fallback}
function setHidden(hidden){panel.classList.toggle('yr-hide-details',hidden);detailButton.textContent=hidden?'Show details':'Hide details';detailButton.setAttribute('aria-pressed',String(hidden))}
function syncFull(){let full=isFull();fullButton.textContent=full?'Exit fullscreen':'Fullscreen map';fullButton.setAttribute('aria-pressed',String(full));document.body.classList.toggle('yr-lock-scroll',fallback);if(!full)setHidden(priorHidden);if(view.length)fit()}
function exitFallback(){fallback=false;panel.classList.remove('yr-expanded');syncFull()}
fullButton.onclick=async()=>{if(fallback){exitFallback();return}if(document.fullscreenElement===panel){await document.exitFullscreen();return}priorHidden=panel.classList.contains('yr-hide-details');setHidden(true);try{if(!panel.requestFullscreen)throw Error('Fullscreen unavailable');await panel.requestFullscreen()}catch{fallback=true;panel.classList.add('yr-expanded');syncFull()}};
document.addEventListener('fullscreenchange',syncFull);document.addEventListener('keydown',e=>{if(e.key==='Escape'&&fallback){e.preventDefault();exitFallback()}});
detailButton.onclick=()=>setHidden(!panel.classList.contains('yr-hide-details'));$('mapQuickSelect').onchange=()=>setMap($('mapQuickSelect').value);

$('workspace').onchange=()=>{workspace=$('workspace').value;$('workspaceName').value=workspace;if(workspace)setMap(store.workspaces[workspace].map);else{highlight=null;render()}};
function status(msg,error=false){let e=$('status');e.textContent=msg;e.className=error?'yr-status-error':'yr-status-ok'}
// Manual planner controls are intentionally independent of account/capture state.
const saveWar=()=>{PublicLab.write('war',store);status('Saved in this browser')};
function manualWorkspace(){
 const w=current();if(!w)throw Error('Create or select a plan for this map first.');
 return w;
}
function manualGuard(fn){return ()=>{try{fn()}catch(e){status(e.message,true)}}}
function guildOptions(w,includeEmpty=true){
 const choices=includeEmpty?[new Option('Unoccupied','')]:[];
 for(const [id,g] of Object.entries(w.cache.guilds))choices.push(new Option(g.Name,id));
 return choices;
}
function drawManual(){
 const w=current(),active=!!w;
 for(const id of ['guildName','guildAdd','scoreGuild','scoreValue','scoreSave','snapshotLabel','snapshotSave'])$(id).disabled=!active;
 $('guildList').replaceChildren();$('scoreGuild').replaceChildren();
 if(!w)return;
 $('scoreGuild').replaceChildren(...guildOptions(w,false));$('scoreSave').disabled=!$('scoreGuild').options.length;
 const existing=w.cache.Scores.find(r=>r.Gid===$('scoreGuild').value);$('scoreValue').value=existing?.Score??0;
 for(const [id,g] of Object.entries(w.cache.guilds)){
  const row=html('div',undefined,$('guildList'),'yr-manual-entry');
  const input=html('input',undefined,row);input.value=g.Name;input.maxLength=60;input.setAttribute('aria-label','Guild name');
  const rename=html('button','Rename',row);rename.onclick=manualGuard(()=>{const v=input.value.trim();if(!v)throw Error('Enter a guild name');g.Name=v;saveWar();render()});
  const remove=html('button','Remove',row);remove.onclick=manualGuard(()=>{if(!confirm('Remove this guild and clear its territory assignments and scores?'))return;delete w.cache.guilds[id];w.cache.Scores=w.cache.Scores.filter(r=>r.Gid!==id);for(const rs of Object.values(w.cache.PreviousScores))for(let i=rs.length-1;i>=0;i--)if(rs[i].Gid===id)rs.splice(i,1);for(const t of w.state.Castles)if(t.Owner===id)t.Owner='';saveWar();render()});
 }
}
function manualTerritory(w,t,d){
 if(!w||!t)return;
 const own=html('label','Assign guild',d);const s=html('select',undefined,own);s.replaceChildren(...guildOptions(w));s.value=owner(selected,w)||'';
 const pts=html('label','Territory points',d);const input=html('input',undefined,pts);input.type='number';input.min='0';input.max='1000000000';input.step='1';input.value=point(selected,w);
 const b=html('button','Save territory',d);b.onclick=manualGuard(()=>{const p=Number(input.value);if(input.value===''||!Number.isSafeInteger(p)||p<0||p>1000000000)throw Error('Enter non-negative whole points');let row=state(selected,w);if(!row){row={Name:selected,Owner:''};w.state.Castles.push(row)}row.Owner=s.value;w.cache.points[selected]=p;saveWar();render()});
}
$('createPlan').onclick=manualGuard(()=>{
 const label=$('workspaceName').value.trim();if(!label)throw Error('Enter a plan name.');
 const mode=$('warMode').value,id=mode+' · '+label;
 if(Object.hasOwn(store.workspaces,id))throw Error('A plan with that name already exists.');
 store.workspaces[id]={map:mapId,mode,cache:{guilds:{},points:{},Scores:[],PreviousScores:{}},state:{Castles:Object.keys(nodes()).map(Name=>({Name,Owner:''}))}};
 workspace=id;saveWar();refreshWorkspace();render()
});
$('deletePlan').onclick=manualGuard(()=>{if(!workspace)throw Error('Select a plan');if(!confirm('Delete this local plan?'))return;delete store.workspaces[workspace];workspace='';saveWar();refreshWorkspace();render()});
$('guildAdd').onclick=manualGuard(()=>{const w=manualWorkspace(),name=$('guildName').value.trim();if(!name)throw Error('Enter a guild name');if(Object.values(w.cache.guilds).some(g=>g.Name===name))throw Error('Guild already exists');const id='g-'+(globalThis.crypto?.randomUUID?.()||Date.now()+'-'+Math.random());w.cache.guilds[id]={Name:name};$('guildName').value='';saveWar();render()});
$('scoreGuild').onchange=()=>{const w=current();$('scoreValue').value=w?.cache.Scores.find(r=>r.Gid===$('scoreGuild').value)?.Score??0};
$('scoreSave').onclick=manualGuard(()=>{const w=manualWorkspace(),id=$('scoreGuild').value,v=Number($('scoreValue').value);if(!w.cache.guilds[id]||$('scoreValue').value===''||!Number.isSafeInteger(v)||v<0)throw Error('Select a guild and enter non-negative whole points');w.cache.Scores=w.cache.Scores.filter(r=>r.Gid!==id);w.cache.Scores.push({Gid:id,Score:v});saveWar();render()});
$('snapshotSave').onclick=manualGuard(()=>{const w=manualWorkspace(),label=$('snapshotLabel').value.trim();if(!label||['__proto__','constructor','prototype'].includes(label))throw Error('Enter a valid period name');if(Object.hasOwn(w.cache.PreviousScores,label)&&!confirm('Replace this period?'))return;w.cache.PreviousScores[label]=Object.keys(w.cache.guilds).map(Gid=>({Gid,Score:w.cache.Scores.find(r=>r.Gid===Gid)?.Score??0}));saveWar();render()});

try{maps=await (await fetch('assets/war_maps/maps.json')).json();for(const [id,m] of Object.entries(maps))$('mapQuickSelect').add(new Option(m.name,id));store=PublicLab.read('war',{workspaces:{}});refreshWorkspace();setMap('0')}catch(e){status('Unable to load map data: '+e.message,true)}
})();
