/* Compact read-only character reference shared with the recommendation workspace.
   Uses every listed skill, not only skills that currently produce recommender tags. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.ParanoizeRecommenderPreview=api;})(typeof window!=='undefined'?window:globalThis,()=>{
'use strict';
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const encyclopediaUrl=id=>'index.html#encyclopedia/Monster/'+encodeURIComponent(id);
function skillsFor(id,db,reference,intel){
 const mon=db.Monster?.[id];if(!mon)return [];
 const abilities=reference.characterAbilities?.[id]||{};
 const intelSkills=intel?.skills||{};
 const result=[];
 for(const type of ['Active','Passive','Unique']){
  const keys=abilities[type]||mon[type+'Skills']||[],seen=new Set(),rows=[];
  for(const raw of keys){
   const familyId=type==='Unique'?raw.replace(/Lv\d+$/,''):raw;
   if(seen.has(familyId))continue;seen.add(familyId);
   const f=reference.abilityFamilies?.[familyId];
   const members=(f?.memberIds||[raw]).filter(m=>keys.includes(m));
   if(!members.length)members.push(raw);
   // Unique skills have several awakening presentations. Show first and last
   // captured versions, not one arbitrary version as if it were always active.
   if(type==='Unique')members.sort((a,b)=>Number(reference.abilities?.[a]?.awakeningVersion||0)-Number(reference.abilities?.[b]?.awakeningVersion||0));
   const member=members[0],a=reference.abilities?.[member],x=intelSkills[member];
   const last=members.at(-1),lastA=reference.abilities?.[last],lastX=intelSkills[last];
   rows.push({
    id:familyId,name:f?.name?.trim()||a?.name?.trim()||familyId,type,
    priority:x?.priority??null,tu:x?.tu??a?.data?.TUCost??null,resourceData:a?.data,lastResourceData:lastA?.data,
    target:x?.targeting||'',preferences:x?.preferences||[],requirements:x?.requirements||[],
    description:x?.description||f?.description||a?.description||f?.summary||'Description not recovered.',
    source:x?.descriptionSource||'Cached skill definition',
    level:type==='Unique'?null:mon[type+'SkillLevels']?.[raw]??mon[type+'SkillLevels']?.[member]??1,
    firstAwakening:type==='Unique'?a?.awakeningVersion??null:null,
    lastAwakening:type==='Unique'&&members.length>1?lastA?.awakeningVersion??null:null,
    lastDescription:last!==member?(lastX?.description||lastA?.description||''):''
   });
  }
  if(type==='Active')rows.sort((a,b)=>(a.priority??Infinity)-(b.priority??Infinity));
  result.push(...rows);
 }
 return result;
}
function markup(id,db,reference,intel,localization,art,sections,engine,catalogCharacter,roleReason){
 const mon=db.Monster?.[id];if(!mon)return '<p>Character reference unavailable.</p>';
 const title=localization?.characters?.[id]?.displayName||id;
 const icon=art?.icons?.Character?.[sections?.bossPortraits?.[id]||id];
 const color=({Water:'Yellow',Fire:'Purple',Earth:'Green'})[mon.Element]||mon.Element;
 const rows=skillsFor(id,db,reference,intel);const E=engine,byId=new Map((catalogCharacter?.skillRecords||[]).map(s=>[s.id,s]));
 const skillLabel=x=>E&&byId.has(x.id)?'<span class="kitBadge kitSkill">'+esc(E.skillClassLabels[E.classifySkill(byId.get(x.id))])+'</span>':'';
 const groups=['Active','Passive','Unique'].map(type=>{
  const items=rows.filter(x=>x.type===type);if(!items.length)return '';
  return '<section class="recPreviewGroup"><h4>'+esc(type==='Unique'?'Awakening':type)+' skills</h4>'+items.map(x=>{
   const priority=x.priority!=null?'AI '+x.priority:type==='Active'?'AI unknown':'Triggered';
   const resource=E?.skillResourceSummary?.(x.type,x.resourceData,x.description)??(x.type==='Active'?'MP / use limit not recovered':'No MP cost · Passive / triggered');
   const meta=[x.tu!=null?x.tu+' TU':'',resource,x.level>1?'Unlock Lv. '+x.level:'',x.target].filter(Boolean).join(' · ');
   const aw=x.firstAwakening!=null?'Awakening '+x.firstAwakening+': ':'';
   const pref=x.preferences.filter(p=>!/^No explicit /i.test(p));
   return '<div class="recPreviewSkill"><div class="recPreviewSkillHead"><strong>'+esc(x.name)+'</strong>'+skillLabel(x)+'<span class="recPreviewPriority '+(x.priority==null?'muted':'')+'">'+esc(priority)+'</span></div>'+
    (meta?'<div class="recPreviewMeta">'+esc(meta)+'</div>':'')+
    '<p>'+esc(aw+x.description)+'</p>'+
    (x.lastAwakening!=null&&x.lastDescription&&x.lastDescription!==x.description?'<p class="recPreviewAwakening">'+esc('Awakening '+x.lastAwakening+': '+x.lastDescription)+(E?.skillResourceSummary&&E.skillResourceSummary(x.type,x.lastResourceData,x.lastDescription)!==resource?' · '+esc(E.skillResourceSummary(x.type,x.lastResourceData,x.lastDescription)):'')+'</p>':'')+
    (pref.length?'<ul class="recPreviewPreferences">'+pref.map(p=>'<li>'+esc(p)+'</li>').join('')+'</ul>':'')+
    (x.source==='Recovered English localization'?'':'<div class="recPreviewMeta">'+esc(x.source)+'</div>')+'</div>';
  }).join('')+'</section>';
 }).join('');
 return '<div class="recPreviewHeader">'+(icon?'<img class="recIcon" alt="" src="'+esc(icon)+'">':'')+'<div><strong>'+esc(title)+'</strong><small>'+esc([mon.Rarity,color].filter(Boolean).join(' · '))+'</small></div></div>'+
 (E&&catalogCharacter?'<p class="recPreviewNote"><strong>Why this role:</strong> '+esc(roleReason||E.presentation(catalogCharacter,E.referenceState()).reason)+'</p>':'')+
 '<p class="recPreviewNote">Lower AI numbers are checked earlier; conditions and field-clear opportunities can override normal order. Triggered skills have no active AI priority.</p>'+
 (groups||'<p>No skill records available.</p>')+'<p class="recPreviewNote">Base capabilities · awakening variants and unlock level apply. Click character for full encyclopedia.</p>';
}
return {encyclopediaUrl,skillsFor,markup};
});
