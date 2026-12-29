(()=>{'use strict';
const $=s=>document.querySelector(s),h=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const tr=window.ParanoizeLocalization?.characters||{},art=window.ParanoizeArt?.icons?.Character||{},fullArt=window.ParanoizeArt?.full||{};
let data,selected=null,galleryWeek=null;const fmt=new Intl.DateTimeFormat('en-US',{timeZone:'America/Los_Angeles',year:'numeric',month:'short',day:'numeric'}),full=new Intl.DateTimeFormat('en-US',{timeZone:'America/Los_Angeles',year:'numeric',month:'short',day:'numeric',hour:'numeric',minute:'2-digit',second:'2-digit',timeZoneName:'short'});
const date=(v,detail=false)=>v?(detail?full:fmt).format(new Date(v*1000)):'Unknown';const now=()=>Math.floor(Date.now()/1000);
const label=c=>tr[c.id]?.displayName||c.name||c.id;const portrait=c=>art[c.id]?`<img class="bannerPortrait" src="${h(art[c.id])}" alt="">`:`<span class="bannerPortraitFallback" aria-hidden="true">SSR</span>`;
const eventDate=e=>e.start||e.observed||null;const limited=e=>e.kind!=='earliest announcement';
const eventsFor=id=>data.events.filter(e=>e.characterId===id).sort((a,b)=>(eventDate(b)||0)-(eventDate(a)||0));
const isActive=e=>e.stop>=now()&&(!e.start||e.start<=now())&&data.activeBannerIds.includes(e.bannerId);
function summary(c){const events=eventsFor(c.id),last=events.find(limited),active=events.find(isActive),t=last&&eventDate(last),days=t?Math.max(0,Math.floor((now()-t)/86400)):null;return {c,events,last,active,t,days};}
// A rotation week starts at Monday's reset, not midnight or the host's local zone.
const DAY=86400,WEEK=7*DAY,WEEK_ANCHOR=5*DAY+3*3600; // 1970-01-06 03:00 UTC (Tuesday)
const weekStart=t=>WEEK_ANCHOR+Math.floor((t-WEEK_ANCHOR)/WEEK)*WEEK;
const weekLabel=t=>date(t)+' – '+date(t+6*DAY);
function badgeInfo(e,c){
 if(e.kind==='earliest announcement')return ['Announcement','unknown'];
 if(e.definition?.New===true||e.kind==='new'||e.wikiEvidence?.newEvidence)return ['New character','new'];
 // A prior documented limited appearance or earlier known debut establishes a recurrence.
 if(e.kind==='returning'||e.definition?.New===false||
    (c.release&&e.start&&c.release<e.start)||
    (e.start&&data.events.some(old=>old!==e&&old.characterId===c.id&&limited(old)&&old.start&&old.start<e.start)))return ['Recurring','recurring'];
 if(e.kind==='previous')return ['Recurring (inferred)','recurring'];
 return ['Unclassified','unknown'];
}
function bannerBadge(e,c){const [name,kind]=badgeInfo(e,c);return `<span class="bannerTag bannerType-${kind}">${name}</span>`;}
function galleryWeeks(){
 const current=weekStart(now()),dated=data.events.filter(e=>limited(e)&&Number.isSafeInteger(e.start)&&e.start>0&&weekStart(e.start)<=current);
 const earliest=Math.min(current,...dated.map(e=>weekStart(e.start)));
 const grouped=new Map();
 for(const e of dated){const w=weekStart(e.start);if(!grouped.has(w))grouped.set(w,[]);grouped.get(w).push(e);}
 return {current,earliest,grouped};
}
function renderGallery(){
 if(!data)return;
 const {current,earliest,grouped}=galleryWeeks();
 if(galleryWeek!==null){if(galleryWeek>=current)galleryWeek=null;else galleryWeek=Math.max(earliest,galleryWeek);}
 const view=galleryWeek??current,isCurrent=galleryWeek===null;
 const options=['<option value="current">Current banners</option>'];
 for(let w=current-WEEK;w>=earliest;w-=WEEK)options.push(`<option value="${w}">${h(weekLabel(w))}${grouped.has(w)?'':' (no records)'}</option>`);
 $('#bannerWeekSelect').innerHTML=options.join('');$('#bannerWeekSelect').value=isCurrent?'current':String(view);
 $('#bannerPrevWeek').disabled=view<=earliest;
 $('#bannerNextWeek').disabled=isCurrent;
 $('#bannerCurrentWeek').disabled=isCurrent;
 $('#bannerGalleryTitle').textContent=isCurrent?'Current featured banners':'Featured banners · '+weekLabel(view);
 const gallery=isCurrent
   ?Object.values(data.characters).map(summary).filter(x=>x.active).map(x=>({c:x.c,e:x.active}))
   :(grouped.get(view)||[]).filter(e=>data.characters[e.characterId]).map(e=>({c:data.characters[e.characterId],e}));
 gallery.sort((a,b)=>(isCurrent?((b.e.start||0)-(a.e.start||0)):((a.e.start||0)-(b.e.start||0)))||label(a.c).localeCompare(label(b.c)));
 $('#activeBannerNotice').textContent=isCurrent
   ?`Last reference update ${date(data.latestSnapshot)} · ${data.refresh&&data.refresh<now()?'Reference update due.':'Limited character banners shown from the last reference update.'}`
   :`${gallery.length} recorded banner${gallery.length===1?'':'s'} starting between the Monday resets for this week. Historical coverage may be incomplete.`;
 $('#activeBanners').innerHTML=gallery.map(({c,e})=>{
  const src=fullArt[c.id],fallback=art[c.id];
  return `<button type="button" class="bannerActiveCard" data-history="${h(c.id)}" aria-label="${h(label(c))} banner history"><div class="bannerArt">${src?`<img src="${h(src)}" alt="${h(label(c))} full card art">`:fallback?`<img class="bannerArtFallback" src="${h(fallback)}" alt="${h(label(c))} portrait"><span>Full art unavailable</span>`:'<span>Artwork unavailable</span>'}</div><div class="bannerActiveInfo">${bannerBadge(e,c)}<strong>${h(label(c))}</strong><small>${e.manualReportId&&!e.stopExact?'Reported '+h(e.reportedStart)+' · inferred start '+h(date(e.start)):'Starts '+h(date(e.start,true))}</small><small>${e.stopExact?'Ends':'Expected end'} ${h(date(e.stop,true))}</small><span class="bannerTag bannerHistoryLink">View history</span></div></button>`;
 }).join('')||(isCurrent?'<p class="hint">No unexpired limited banners in the last snapshot. Await the next reference update.</p>':'<p class="hint">No recorded banner starts for this week. This is a gap in our research, not proof that no banners ran.</p>');
}
function changeGalleryWeek(amount){
 if(!data)return;const {current,earliest}=galleryWeeks();
 const next=Math.max(earliest,(galleryWeek??current)+amount*WEEK);
 galleryWeek=next>=current?null:next;renderGallery();
}
function render(){if(!data)return;const all=Object.values(data.characters).map(summary);const active=all.filter(x=>x.active);const metric=(a,b,c)=>`<div class="bannerMetric"><small>${h(a)}</small><strong>${h(b)}</strong><small>${h(c)}</small></div>`;
 $('#bannerMetrics').innerHTML=metric('Tracked SSR variants',all.length,'Includes launch observations')+metric('Banner observations',data.events.length,'Distinct recorded appearances / announcements')+metric('Current tracked banners',active.length,'Last reference update; not a live server query')+metric(data.refreshEvidence?'Next expected refresh':'Next reported refresh',date(data.refresh,true),data.refresh&&data.refresh<now()?'Reference update due':data.refreshEvidence||'Server timestamp');
 renderGallery();
 const q=$('#bannerSearch').value.toLowerCase().trim(),scope=$('#bannerScope').value,sort=$('#bannerSort').value;let rows=all.filter(x=>(scope==='all'||(scope==='active'?x.active:x.last))&&(!q||`${label(x.c)} ${x.c.id}`.toLowerCase().includes(q)));
 rows.sort((a,b)=>sort==='name'?label(a.c).localeCompare(label(b.c)):sort==='release'?(a.c.release??Infinity)-(b.c.release??Infinity):sort==='recent'?(b.t??-1)-(a.t??-1):(b.days??-1)-(a.days??-1)||label(a.c).localeCompare(label(b.c)));
 const max=Math.max(1,...all.map(x=>x.days||0));$('#bannerCount').textContent=`${rows.length} characters · last reference update ${date(data.latestSnapshot)} (${data.snapshotEvidence||'capture time'}) · Pacific display`;
 $('#bannerRows').innerHTML=rows.map(x=>{const {c,last,active,t,days,events}=x;const frac=days==null?0:days/max;const color=`hsl(${Math.round(160*(1-frac))} 65% 52%)`;return `<tr><td><div class="bannerIdentity">${portrait(c)}<div><strong>${h(label(c))}</strong><small>${c.standard?' · Standard pool':''}</small>${!tr[c.id]?.displayName&&!c.name?'<small class="bannerUnknown">English localization not yet available</small>':''}${active?'<span class="bannerTag">Active</span>':''}</div></div></td><td>${h(date(c.release))}<small>${h(c.releaseEvidence)}</small></td><td>${h(date(t))}<small>${h(last?.dateEvidence||'No limited appearance dated')}</small>${last?.lastSeen||last?.observed?`<small>Last observed: ${h(date(last.lastSeen||last.observed))}</small>`:''}</td><td><div class="bannerHeat"><strong>${days==null?'—':days+' d'}</strong><div class="bannerHeatTrack"><span style="width:${frac*100}%;background:${color}"></span></div><small>${days==null?'Not ranked':'Heat '+Math.round(frac*100)+'/100'}</small></div></td><td><button class="ghost" data-history="${h(c.id)}">${events.length} record${events.length===1?'':'s'}</button></td></tr>`}).join('');if(selected)history(selected,false);
}
function safeLink(u){try{const x=new URL(u);return ['http:','https:'].includes(x.protocol)?`<a target="_blank" rel="noopener noreferrer" href="${h(x.href)}">Source</a>`:''}catch{return ''}}
function history(id,scroll=true){const c=data.characters[id];if(!c)return;selected=id;const e=eventsFor(id);$('#bannerHistory').hidden=false;$('#bannerHistory').innerHTML=`<header><h2>${h(label(c))} — banner history</h2><button class="ghost" id="bannerClose">Close</button></header><table class="bannerTable"><thead><tr><th>Instance</th><th>Addition / start</th><th>Expiration</th><th>Observed active</th><th>Evidence</th></tr></thead><tbody>${e.map(x=>`<tr><td>${bannerBadge(x,c)}</td><td>${h(date(x.start,true))}<small>${h(x.dateEvidence)}</small></td><td>${h(date(x.stop,true))}<small>${x.stop?(x.stopExact?'Server timestamp':h(x.stopEvidence||'Estimated')):'Not recorded'}</small></td><td>${h(date(x.observed))}<small>${x.lastSeen?'Last seen '+h(date(x.lastSeen,true)):''}</small>${x.observationEvidence?`<small>${h(x.observationEvidence)}</small>`:''}</td><td>${h(x.source)}<small>${h(x.reportedStart||'')}${x.reportedEnd?' – '+h(x.reportedEnd):''} ${h(x.notes||'')}</small>${(x.urls||[]).map(safeLink).join(' ')}${x.wikiEvidence?`<small>Wiki date: ${h(x.wikiEvidence.reportedDate)} · rotation time inferred. ${h(x.wikiEvidence.identityEvidence)}</small>`:''}${x.definition?`<details><summary>Banner definition & drop rates</summary><pre>${h(JSON.stringify(x.definition,null,2))}</pre></details>`:''}</td></tr>`).join('')}</tbody></table>`;$('#bannerClose').onclick=()=>{selected=null;$('#bannerHistory').hidden=true};if(scroll)$('#bannerHistory').scrollIntoView({behavior:'smooth',block:'nearest'});}
async function fetchJson(url,opt){const r=await fetch(url,opt);const j=await r.json();if(!r.ok)throw Error(j.error||r.statusText);return j}
for(const id of ['bannerSearch','bannerScope','bannerSort'])$('#'+id).addEventListener(id==='bannerSearch'?'input':'change',render);for(const id of ['bannerRows','activeBanners'])$('#'+id).onclick=e=>{const b=e.target.closest('[data-history]');if(b)history(b.dataset.history)};
$('#bannerPrevWeek').onclick=()=>changeGalleryWeek(-1);
$('#bannerNextWeek').onclick=()=>changeGalleryWeek(1);
$('#bannerCurrentWeek').onclick=()=>{galleryWeek=null;renderGallery()};
$('#bannerWeekSelect').onchange=()=>{if(!data)return;const v=$('#bannerWeekSelect').value,{earliest,current}=galleryWeeks(),t=Number(v);galleryWeek=v==='current'||!Number.isSafeInteger(t)||t>=current?null:Math.max(earliest,weekStart(t));renderGallery()};
fetchJson('/api/banners').then(d=>{data=d;render()}).catch(e=>$('#bannerStatus').textContent='Unable to load tracker: '+e.message);
})();
