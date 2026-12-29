(async()=>{'use strict';
const $=id=>document.getElementById(id),h=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),fmt=n=>Number(n).toLocaleString('en-US'),api=window.ParanoizeUpgradeCost,loc=window.ParanoizeLocalization||{},art=window.ParanoizeArt||{},resources=window.ParanoizeResources||{};
const connectionNames=window.ParanoizeConnectionNames||{},connections=window.ParanoizeConnectionObservations?.definitions||[];
const objects={character:{label:'Character',kind:'Monster'},memory:{label:'Memory',kind:'PostCard'},weapon:{label:'Weapon',kind:'Accessory'},armor:{label:'Armor',kind:'SubAccessory',type:'Armr'},shield:{label:'Shield',kind:'SubAccessory',type:'Shld'},rune:{label:'Rune',kind:'Gem'},accessory:{label:'Accessory',kind:'Spirit'},connection:{label:'Connections',kind:'Connection'}};
const artCat={Monster:'Character',PostCard:'Memory',Accessory:'MainEquipment',SubAccessory:'SubEquipment',Spirit:'Accessory',Gem:'Rune'};
const modeList={Monster:[['level','Level Up + Limit Break'],['awakening','Awakening'],['potential','Potential']],PostCard:[['level','Level / evolution'],['rank','Upgrade Rank'],['resolve','Resolve'],['aura','Aura'],['awakening','Awakening']],gear:[['level','Level Up / set milestones'],['rank','Upgrade Rank'],['resolve','Resolve'],['aura','Aura']],Spirit:[['fusion','Fusion XP']],Gem:[['rune','Rune merging']],Connection:[['connection','Required character copies']]};
const option=(v,n)=>'<option value="'+h(v)+'">'+h(n)+'</option>';
const tierLabel=t=>({R1:'Regular · tier 1 (catalog)',R2:'Regular · tier 2 (catalog)',R3:'Regular · tier 3',R4:'Regular · tier 4',R5:'Rare · tier 1',R6:'Rare · tier 2',R7:'Rare · tier 3',R8:'Super Rare · tier 1',R9:'Super Rare · tier 2',R10:'Super Rare · tier 3',R11:'Super Rare · tier 4',R12:'SSR · Event'})[t]||'Unknown tier';
const name=(k,id)=>k==='Connection'?connectionNames[id]||'Unnamed connection':k==='Monster'?loc.characters?.[id]?.displayName||'Name unavailable':(loc.items?.[k]?.[id]?.name||'Name unavailable')+(k==='PostCard'&&db?.PostCard?.[id]?.LinkTarget?' ('+(loc.characters?.[db.PostCard[id].LinkTarget]?.displayName||'Name unavailable')+')':'');
const rarity=(k,d)=>k==='Spirit'?tierLabel(d.Rarity):typeof d.Rarity==='number'?({9:'R',10:'SR',11:'SSR'})[d.Rarity]||'Regular':d.Rarity||'';
const rarityOrder=(kind,d)=>kind==='Spirit'?Number(String(d.Rarity).replace(/^R/,''))||0:typeof d.Rarity==='number'?d.Rarity:({SSR:11,SR:10,R:9})[d.Rarity]||0;
const pic=(k,id)=>art.icons?.[artCat[k]]?.[id];
function resourceName(id){if(id.startsWith('copy:')){const [,k,key]=id.split(':');return name(k,key)+' · copies';}return ({ExpSeed:'EXP Fruit (XP apples)',AccessoryXP:'Accessory XP',ArcaneEmptyBottle:'P-ROM',MatchingRune:'Matching-level runes',RuneBaseEquivalents:'Additional Lv.1 runes'})[id]||resources.names?.[id]||'Material name unavailable';}
function icon(id){let p=resources.icons?.[id];if(id.startsWith('copy:')){const [,k,key]=id.split(':');p=pic(k,key)}if(id==='ArcaneEmptyBottle')p=p||resources.icons?.AuraGreenMaterial;return p?'<img class="costResourceIcon" src="'+h(p)+'" alt="">':'<span class="costResourceIcon noIcon">◇</span>'}
const costAmount=(r,id,n)=>(r.estimatedResources?.includes(id)?'≈':'')+fmt(n);
let db,data,last,obj='character',yields={},owned={};
const storageKey=(window.PublicLab?.prefix||'paranoize-')+'fusion-yields-v2';try{yields=JSON.parse(localStorage.getItem(storageKey)||'{}')}catch(_){}
try{let rank;[db,data,rank]=await Promise.all(['assets/game_data.json','assets/upgrade_cost_data.json','assets/peculiarity.json'].map(async p=>{const r=await fetch(p);if(!r.ok)throw Error('Unable to load '+p);return r.json()}));db.Peculiarity=rank.scalar_by_rank}catch(e){$('costError').textContent=e.message;$('costError').hidden=false;return}
const chartAPI=window.ParanoizeUpgradeAnalytics,E=window.ParanoizeEngine;
let chartMode='incremental',chartContext=null,chartResult=null,chartTimeline=null;
let chartSerial=0;
const chartColors=['#63c9bc','#7e9ff2','#e8bb72','#b48be1','#e8848c','#8cce83','#6ec6ef','#cda38d'];
const palette={'STR':'#b66ce9','VIT':'#43cde9','TEN':'#aeb7bf','INT':'#f3d94f','HP':'#f4a7cf','ATK':'#ef694b','P ATK':'#eab44c','P DEF':'#79d643','S ATK':'#ed68b6','S DEF':'#489af0','EXP Fruit (XP apples)':'#ee5b60','Limit Break Fruit':'rainbow','Potential Tonic C':'#68d34c','Potential Tonic B':'#48b9ef','Potential Tonic A':'#ed6197','S-tier training':'#79a8ff','Potential cap':'#63c9bc','Coins':'#ee79b0','Classified Film Reel':'#81bb45','Gold Upgrade Dust':'#eac449','Upgrade Dust':'#a68be3','Paranoize Core':'#41c9f2','S-Tier Paranoize Core':'#d77aef','Gems':'#79a8ff','R Ore':'#d0d7dd','SR Ore':'#42c4fa','SSR Ore':'rainbow','T-ROM':'#56cce9','M-ROM':'#ec6fa5','P-ROM':'#76d54c','Accessory XP':'#63c9bc','Matching-level runes':'#82a7dc','Additional Lv.1 runes':'#82a7dc','Link Boost':'#e5c453','Extra HP / ATK Boost':'#f0829f','Link base multiplier':'#e5c453','Link boost multiplier':'#f0829f','Awakening bonus':'#e5c453'};
const rainbow='linear-gradient(90deg,#f15b64,#f3b54b,#f4e65d,#66d38b,#54b6ee,#ac77e9)';
const chartFmt=n=>n!==0&&Math.abs(n)<.0001?Number(n).toExponential(3):Number(n).toLocaleString('en-US',{maximumFractionDigits:4});
function chartHTML(title,unit,points,keys,stack,note='',opts={}){
 if(!points.length||!keys.length)return '<section class="analyticsCard"><h3>'+h(title)+'</h3><p class="hint">No changes in the selected range.</p></section>';
 const available=$('analyticsCharts').clientWidth||760,paired=opts.compact&&available>=650,W=Math.max(260,Math.min(760,Math.floor((paired?(available-10)/2:available)-24))),H=(W<430?225:265)+(opts.markers?20:0),L=W<430?58:76,R=12,T=18,B=opts.markers?60:40,plotW=W-L-R,plotH=H-T-B;
 const color=k=>palette[k]||(/^Yellow .*Keystone/.test(k)?'#ebd34f':/^Purple .*Keystone/.test(k)?'#aa80e4':/^Green .*Keystone/.test(k)?'#7aca65':/^(Armor|Shield) Keystone/.test(k)?'#aebdc9':/ · copies$/.test(k)?'#e5c453':null)||chartColors[keys.indexOf(k)%chartColors.length],grad='rainbow-'+(++chartSerial),fill=k=>color(k)==='rainbow'?'url(#'+grad+')':color(k);
 const pos=points.map(p=>stack?keys.reduce((n,k)=>n+Math.max(0,p.values[k]||0),0):Math.max(0,...keys.map(k=>p.values[k]||0)));
 const neg=points.map(p=>stack?keys.reduce((n,k)=>n+Math.min(0,p.values[k]||0),0):Math.min(0,...keys.map(k=>p.values[k]||0)));
 const high=Math.max(0,...pos)||(!neg.some(n=>n<0)?1:0),low=Math.min(0,...neg),span=high-low||1,y=v=>T+(high-v)/span*plotH,dx=plotW/points.length,bw=Math.max(1,dx*.8);
 let svg='<svg class="analyticsPlot" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+h(title+' ('+unit+')')+'"><title>'+h(title)+'</title><defs><linearGradient id="'+grad+'"><stop offset="0%" stop-color="#f15b64"/><stop offset="20%" stop-color="#f3b54b"/><stop offset="40%" stop-color="#f4e65d"/><stop offset="60%" stop-color="#66d38b"/><stop offset="80%" stop-color="#54b6ee"/><stop offset="100%" stop-color="#ac77e9"/></linearGradient></defs>';
 for(let i=0;i<=4;i++){const v=low+span*i/4;svg+='<line x1="'+L+'" y1="'+y(v)+'" x2="'+(W-R)+'" y2="'+y(v)+'" class="analyticsGrid"/><text x="'+(L-8)+'" y="'+(y(v)+4)+'" text-anchor="end">'+h(Math.abs(v)>=1000?Intl.NumberFormat('en-US',{notation:'compact',maximumFractionDigits:1}).format(v):chartFmt(v))+'</text>';}
 const tickCount=opts.denseLabels?Math.max(2,Math.floor(plotW/(W>=600?25:33))):W<430?3:W<600?4:6, tickEvery=Math.max(1,Math.ceil((points.length-1)/tickCount)),xpos=(p,i)=>opts.line?L+(p.x-points[0].x)/(points.at(-1).x-points[0].x||1)*plotW:L+dx*(i+.5);
 const markers=opts.markers||[];
 if(markers.length){
  // Keep every vertical line; only add axis text if it fits a lane. All labels are repeated in the wrap-safe key.
  const lanes=[[],[]],axisY=y(0),left=points[0],right=points.at(-1);
  const put=(x,label,kind,anchor='middle')=>{
   const width=label.length*6.5+7,lo=anchor==='start'?x:anchor==='end'?x-width:x-width/2,hi=lo+width;
   const lane=lanes.findIndex(items=>items.every(([a,b])=>hi+3<=a||lo>=b+3));
   if(lane<0)return;lanes[lane].push([lo,hi]);svg+='<text class="analyticsMarkerLabel '+kind+'" x="'+x+'" y="'+(axisY+17+lane*16)+'" text-anchor="'+anchor+'">'+h(label)+'</text>';
  };
  put(xpos(left,0),left.label,'endpoint','start');put(xpos(right,points.length-1),right.label,'endpoint','end');
  for(const m of markers){const x=xpos({x:m.x},0);svg+='<line class="analyticsBreakpoint '+m.kind+'" x1="'+x+'" x2="'+x+'" y1="'+T+'" y2="'+axisY+'"><title>'+h(m.label+' · '+(m.note||'Formula slope changes'))+'</title></line>';}
  for(const m of [...markers].sort((a,b)=>Number(!!b.note&&b.kind==='guide')-Number(!!a.note&&a.kind==='guide')||a.x-b.x))put(xpos({x:m.x},0),m.label,m.kind);
 }
 if(opts.line){for(const k of keys){const coords=points.map((p,i)=>xpos(p,i)+','+y(p.values[k]||0));svg+='<polyline points="'+coords.join(' ')+'" fill="none" stroke="'+fill(k)+'" stroke-width="2.6" vector-effect="non-scaling-stroke"/>';}}
 points.forEach((p,i)=>{let up=0,down=0;keys.forEach((k,j)=>{const v=p.values[k]||0,base=stack?(v>=0?up:down):0,top=base+v,x=L+dx*(i+.1)+(stack?0:bw*j/keys.length),barW=stack?bw:bw/keys.length;
 if(stack){if(v>=0)up=top;else down=top;}
 if(v&&!opts.line)svg+='<rect x="'+x+'" y="'+Math.min(y(top),y(base))+'" width="'+Math.max(.4,barW-.4)+'" height="'+Math.abs(y(top)-y(base))+'" fill="'+fill(k)+'"><title>'+h(p.label+' · '+k+': '+chartFmt(v)+' '+unit)+'</title></rect>';
 });
 if(!markers.length&&(i===0||i===points.length-1||(i%tickEvery===0&&points.length-1-i>=tickEvery*.6))){const label=p.label.length>25?p.label.slice(0,22)+'…':p.label;svg+='<text x="'+xpos(p,i)+'" y="'+(H-21)+'" text-anchor="'+(i===0?'start':i===points.length-1?'end':'middle')+'">'+h(label)+'</text>';}
 });
 svg+='</svg>';
 const legend=keys.map((k,i)=>'<span><i style="background:'+(color(k)==='rainbow'?rainbow:color(k))+'"></i>'+h(k)+'</span>').join('');
 const markerLegend=markers.length?'<div class="analyticsMarkerKey"><span class="hint">Solid = formula breakpoint · dashed = guide milestone</span><div class="analyticsMarkerChips">'+markers.map(m=>'<span class="'+m.kind+'" title="'+h(m.note||'Formula slope changes')+'"><b>'+h(m.label)+'</b>'+ (m.note?' <small>'+h(m.note)+'</small>':'')+'</span>').join('')+'</div></div>':'';
 const table='<details class="analyticsData"><summary>Exact chart values</summary><div class="analyticsTable"><table class="costStepsTable"><thead><tr><th>Milestone</th>'+keys.map(k=>'<th>'+h(k)+'</th>').join('')+'</tr></thead><tbody>'+points.map(p=>'<tr><th>'+h(p.label)+'</th>'+keys.map(k=>'<td>'+chartFmt(p.values[k]||0)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div></details>';
 return '<section class="analyticsCard"><h3>'+h(title)+'</h3><p class="hint">'+h(unit)+(note?' · '+h(note):'')+'</p>'+svg+'<div class="analyticsLegend">' +legend+'</div>'+markerLegend+table+'</section>';
}
function configureInterval(percent){
 const options=percent?[['auto','Auto'],['1','1%'],['2','2%'],['5','5%'],['10','10%'],['25','25%']]:[['5','5'],['10','10'],['25','25']];
 if($('analyticsInterval').options[0]?.value!==options[0][0])setOptions($('analyticsInterval'),options,options[0][0]);
}
function renderAnalytics(){
 if(!$('costAnalytics').open||!chartContext||!chartResult)return;
 try{
 const awakening=chartContext.mode==='awakening'&&['Monster','PostCard'].includes(chartContext.kind),gearLevel=['PostCard','Accessory','SubAccessory'].includes(chartContext.kind)&&chartContext.mode==='level',connection=chartContext.mode==='connection';
 if($('analyticsTabRow'))show('analyticsTabRow',!awakening&&!connection);
 if(awakening){
  show('analyticsIntervalRow',false);show('analyticsScope',false);show('analyticsResourceRow',false);show('analyticsBoth',false);
  const t=chartTimeline??=chartAPI.timeline(db,E,chartContext,chartResult);
  const parts=t.groups.map((g,i)=>chartAPI.series(t,'cumulative',i)),keys=t.groups.flatMap(g=>Object.keys(g.values));
  const points=(parts[0]||[]).map((p,j)=>({label:p.label,values:Object.assign({},...parts.map(r=>r[j].values))}));
  $('analyticsNote').textContent='Cumulative awakening gains from the selected starting awakening. '+t.groups.map(g=>g.note).join(' ');
  $('analyticsCharts').innerHTML=chartHTML('Cumulative awakening stats / buffs','percentage points',points,keys,chartContext.kind==='PostCard',chartContext.kind==='PostCard'?'The stacked segments are distinct multiplier increases, not a combined applied bonus.':'');
  return;
 }
 if(connection){
  show('analyticsIntervalRow',true);show('analyticsScope',false);show('analyticsResourceRow',false);show('analyticsBoth',false);configureInterval(false);$('analyticsIntervalLabel').textContent='Leader level interval';
  const groups=chartAPI.connectionCurves(chartContext.connection,Number($('analyticsInterval').value)||5);
  $('analyticsNote').textContent='Rewards after full connection activation, across leader levels 1–200. Flat bonuses include fixed and leader-scaled points; percentage buffs are independent of leader level.';
  $('analyticsCharts').innerHTML=groups.map(g=>chartHTML(g.title,g.unit,g.points,g.keys,false,'Leader level on the horizontal axis.',{line:true})).join('')||'<p class="hint">No verified connection rewards.</p>';
  return;
 }
 if(gearLevel){
  show('analyticsIntervalRow',false);show('analyticsScope',true);show('analyticsResourceRow',false);show('analyticsBoth',false);
  if(chartMode==='both')chartMode='incremental';
  const t=chartTimeline??=chartAPI.timeline(db,E,chartContext,chartResult),tab=$('analyticsTab').value;
  $('analyticsNote').textContent=(chartMode==='cumulative'?'Cumulative change since the selected start. ':'Incremental change per upgrade. ')+'Labels show the destination level; † marks an evolution at the same level.';
  const opts={denseLabels:true};
  if(tab==='costs'){
   const label=k=>/^Recipe/.test(k)?resourceName(k+'105').replace(/ Lv\.105$/,''):resourceName(k);
   $('analyticsCharts').innerHTML=chartAPI.gearResources(t,chartMode,chartContext.kind).map(g=>{const special=g.title==='Special Resources',title=special?g.title:resourceName(g.title);return chartHTML(title,special?'items':'units of '+title,g.points.map(p=>({label:p.label,values:Object.fromEntries(Object.entries(p.values).map(([k,v])=>[label(k),v]))})),g.keys.map(label),special,special?'Matching keystones are grouped by type; exact levels remain in the per-step breakdown.':'No zero-cost evolution-only columns.',opts)}).join('');
  }else{
   $('analyticsCharts').innerHTML=t.groups.map((g,i)=>chartHTML(g.title,g.unit,chartAPI.series(t,chartMode,i),Object.keys(g.values),g.stack,[g.note,g.title==='Memory percentage buffs'?'Stacked to compare the two distinct percentage-point contributions; not a combined applied stat multiplier.':''].filter(Boolean).join(' '),opts)).join('');
  }
  for(const m of ['Incremental','Cumulative','Both'])$('analytics'+m).setAttribute('aria-pressed',String(chartMode===m.toLowerCase()));return;
 }
 const special=chartContext.kind==='Monster'&&['level','potential'].includes(chartContext.mode);
 if(special){
  const tab=$('analyticsTab').value,levelChart=chartContext.mode==='level',fraction=levelChart?0:(chartContext.end-chartContext.start)/api.maxPotential(db,chartContext.id,chartContext.leader)*100;
  const automatic=fraction<=10?1:fraction<=30?2:5;
  configureInterval(!levelChart&&tab==='policy');
  const interval=Number($('analyticsInterval').value)||(levelChart||tab==='cap'?5:automatic);
  show('analyticsIntervalRow',levelChart||tab==='policy'||tab==='cap');$('analyticsIntervalLabel').textContent=levelChart?'Levels per bar':tab==='cap'?'Leader level interval':'Potential % per bar';
  show('analyticsResourceRow',false);
  show('analyticsScope',chartContext.mode==='level');show('analyticsBoth',levelChart&&tab==='effects');if(chartMode==='both'&&!(levelChart&&tab==='effects'))chartMode='incremental';
  let output='';
  if(chartContext.mode==='level'){
   const t=chartAPI.characterBreakdown(db,E,chartContext,chartResult,interval);
   $('analyticsNote').textContent=(chartMode==='both'?'Incremental and cumulative gains. ':chartMode==='cumulative'?'Cumulative gains from the selected start. ':'Incremental gains in level bands. ')+'XP training and required limit breaks are separate. Previously completed breaks are excluded.';
   const cards=(type,key,title)=>chartHTML(title,'units of '+resourceName(key),chartAPI.series(t[type],chartMode).map(p=>({label:p.label,values:{[resourceName(key)]:p.values[key]||0}})),[resourceName(key)],false,type==='breaks'?'Only required 25-level milestones.':'Grouped at level multiples of '+interval+'.');
   if(tab==='costs')output=cards('xp','ExpSeed','EXP Fruit (XP apples)')+cards('breaks','LimBreakFruit','Limit Break Fruit');
   else{
    const card=(type,i,scope)=>{const g=t[type].groups[i];return chartHTML(g.title+' — '+(type==='xp'?'XP training':'Limit breaks'),g.unit,chartAPI.series(t[type],scope,i),Object.keys(g.values),true,'',{compact:true});};
    const grid=scope=>'<div class="analyticsCompare">'+card('xp',0,scope)+card('breaks',0,scope)+card('xp',1,scope)+card('breaks',1,scope)+'</div>';output=(chartMode==='both'?'<h3>Incremental gains</h3>'+grid('incremental')+'<h3>Cumulative gains</h3>'+grid('cumulative'):grid(chartMode))+'<p class="hint">Unequipped character; no potential, equipment, research or Connections. Power contributions use the existing six-stat power formula.</p>';
   }
  }else{
   const t=chartAPI.potentialCurves(db,api,chartContext,interval,tab==='cap'?interval:1);
   $('analyticsNote').textContent=tab==='efficiency'?'Nominal potential points per tonic before clipping at the cap. Curves show the full 0–100% range.':tab==='cap'?'Potential ceiling for the selected character from leader level 1 to 200. Selected leader level '+chartContext.leader+': '+fmt(t.max)+' points.':(api.potentialPolicies[t.method]?.description||'Single training material.')+' Each attempt belongs to the band where it starts; whole attempts can overshoot the target.';
   if(tab==='efficiency')output=t.efficiency.map(g=>chartHTML(g.name,'potential points / tonic',g.points,[g.name],false,'',{line:true,markers:g.markers})).join('');
   else if(tab==='cap')output=chartHTML('Potential ceiling by leader level','potential points',t.cap,['Potential cap'],false,'Leader level on horizontal axis.',{line:true,markers:t.capMarkers});
   else output=chartHTML((api.potentialPolicies[t.method]?.name|| (t.method==='S'?'S-tier training':'Tonic '+t.method+' only'))+' tonic plan',t.method==='S'?'training attempts (200 Gems each)':'tonics used',t.policy,t.policyKeys,true,fmt(t.attempts)+' whole attempts; '+fmt(t.achieved)+' achieved. '+interval+'% bands of selected potential cap.'+(t.achieved<chartContext.end?' Target not reachable by selected method.':''));
  }
  $('analyticsCharts').innerHTML=output;for(const m of ['Incremental','Cumulative','Both'])$('analytics'+m).setAttribute('aria-pressed',String(chartMode===m.toLowerCase()));return;
 }
 const rank=chartContext.mode==='rank';show('analyticsIntervalRow',rank);if(rank){configureInterval(false);$('analyticsIntervalLabel').textContent='Ranks per bar';}const interval=rank?Number($('analyticsInterval').value)||5:1;show('analyticsScope',true);show('analyticsBoth',false);if(chartMode==='both')chartMode='incremental';
 const t=chartTimeline??=chartAPI.timeline(db,E,chartContext,chartResult),tab=$('analyticsTab').value,res=$('analyticsResource').value;
 const costs=chartAPI.series(t,chartMode,null,interval),resourceKeys=Object.keys(chartResult.totals),groups=t.groups;
 let output='';show('analyticsResourceRow',tab!=='effects'&&resourceKeys.length>0);
 $('analyticsNote').textContent=(chartMode==='cumulative'?'Cumulative change since selected starting value. ':'Incremental change per upgrade step (or grouped interval for long ranges). ')+(rank?'Grouped at rank multiples of '+interval+'; labels show the destination rank. ':'')+t.note;
 if(tab==='costs'){
 const selected=res==='all'?resourceKeys:resourceKeys.filter(k=>k===res);
 output=selected.map(k=>chartHTML(resourceName(k)+(chartResult.estimatedResources.includes(k)?' (estimated)':''),'units of '+resourceName(k),costs.map(p=>({label:p.label,values:{[resourceName(k)]:p.values[k]||0}})),[resourceName(k)],false)).join('');
 }else if(tab==='effects'){
 output=groups.map((g,i)=>g.activation?'<section class="analyticsCard"><h3>'+h(g.title)+' — on activation</h3><p class="hint">'+h(g.unit+' · '+g.note)+'</p>'+Object.entries(g.values).map(([k,v])=>'<p>'+h(k)+': <b>'+chartFmt(v)+'</b></p>').join('')+'</section>':chartHTML(g.title,g.unit,chartAPI.series(t,chartMode,i,interval),Object.keys(g.values),g.stack,[g.note,...Object.keys(g.values).map(k=>k+': '+chartFmt(t.rows[0]?.before?.[i]?.values[k]??g.values[k])+' → '+chartFmt(t.rows.at(-1)?.after?.[i]?.values[k]??g.values[k]))].filter(Boolean).join(' · '))).join('');
 }
 for(const m of ['Incremental','Cumulative','Both'])$('analytics'+m).setAttribute('aria-pressed',String(chartMode===m.toLowerCase()));$('analyticsCharts').innerHTML=output||'<p class="hint">No resource cost or verified effect for this selection.</p>';
 }catch(e){$('analyticsCharts').textContent='Analytics unavailable: '+e.message;}
}
function syncRangeSliders(){
 for(const key of ['costFrom','costTo']){const el=$(key),slider=$(key+'Slider');slider.max=String(Math.max(0,el.options.length-1));slider.value=String(Math.max(0,el.selectedIndex));slider.disabled=el.options.length<2;}
}
function syncPotentialFields(){
 const max=Number($('costPotTo').max);for(const key of ['costPotFrom','costPotTo']){const el=$(key),slider=$(key+'Slider');slider.max=String(max);slider.value=el.value;$(key+'Pct').value=String(Math.round(chartAPI.pct(Number(el.value),max)*100)/100);}
}
function setPotential(key,value,percent=false){
 const max=Number($('costPotTo').max),n=percent?chartAPI.raw(value,max):Math.round(Math.max(0,Math.min(max,Number(value)||0)));
 $(key).value=String(n);if(Number($('costPotFrom').value)>Number($('costPotTo').value)){if(key==='costPotFrom')$('costPotTo').value=String(n);else $('costPotFrom').value=String(n);}
 syncPotentialFields();calculate();
}

const k=()=>objects[obj].kind,id=()=>$('costItem').value,mode=()=>$('costMode').value,leader=()=>Number($('costLeader').value),def=()=>db[k()]?.[id()],rows=()=>db.BattleStatPresets.EquipablePresets[def()?.PresetTrack]||[];
const gear=()=>['PostCard','Accessory','SubAccessory'].includes(k());
const show=(key,visible)=>{$(key).hidden=!visible};
function setOptions(el,list,old,defaultLast=false){el.innerHTML=list.map(([v,n])=>option(v,n)).join('');if(list.some(([v])=>String(v)===String(old)))el.value=String(old);else el.selectedIndex=defaultLast?list.length-1:0;}
function drawNav(){ $('costObjectNav').innerHTML=Object.entries(objects).map(([v,o])=>'<button type="button" data-object="'+v+'" aria-pressed="'+(obj===v)+'">'+h(o.label)+'</button>').join('');$('costSectionTitle').textContent=objects[obj].label+' upgrades';}
function eligible(){let kind=k();if(kind==='Connection')return connections.filter(d=>d.members?.length&&d.members.every(i=>db.Monster[i])).map(d=>[d.id,d]);return Object.entries(db[kind]).filter(([i,d])=>d.Visible!==false&&(kind!=='Gem'||d.Level===1)&&(kind!=='Monster'||(!window.ParanoizeEncyclopediaSections?.bossPortraits?.[i]&&['R','SR','SSR'].includes(d.Rarity)))&&(!['Accessory','SubAccessory'].includes(kind)||(Number(d.Rarity)>=9&&db.BattleStatPresets.EquipablePresets[d.PresetTrack]?.[0]?.Level===100&&db.BattleStatPresets.EquipablePresets[d.PresetTrack]?.length>1))&&(!objects[obj].type||d.Type===objects[obj].type));}
function items(reset=false){
 const kind=k(),list=eligible(),old=reset?'':id(),query=$('costSearch').value.toLowerCase(),filter=$('costRarity').value;
 setOptions($('costRarity'),[['','All rarities'],...[...new Set([...list].sort((a,b)=>rarityOrder(kind,b[1])-rarityOrder(kind,a[1])).map(([i,d])=>rarity(kind,d)).filter(Boolean))].map(v=>[v,v])],reset?'':filter);
 const filtered=list.filter(([i,d])=>(!$('costRarity').value||rarity(kind,d)===$('costRarity').value)&&(!query||(name(kind,i)+' '+rarity(kind,d)+(kind==='Connection'?' '+d.members.map(m=>name('Monster',m)).join(' '):'')).toLowerCase().includes(query))).sort((a,b)=>rarityOrder(kind,b[1])-rarityOrder(kind,a[1])||name(kind,a[0]).localeCompare(name(kind,b[0])));
 setOptions($('costItem'),filtered.map(([i,d])=>[i,name(kind,i)+(rarity(kind,d)?' · '+rarity(kind,d):'')]),old);
 show('costRarityRow',!['Gem','Connection'].includes(kind));const modes=modeList[kind]||modeList.gear;
 setOptions($('costMode'),modes,reset?'':mode());show('costModeRow',modes.length>1);
 ranges(false);
}
function updatePotential(reset=false){
 const max=api.maxPotential(db,id(),leader()),from=$('costPotFrom'),to=$('costPotTo');let oldMax=Number(to.max);
 $('costMaxPotential').textContent=fmt(max);$('costPotentialLeader').textContent=leader();from.max=to.max=String(max);
 from.value=String(Math.min(max,Math.max(0,Number(from.value)||0)));
 if(reset||!to.value||Number(to.value)===oldMax)to.value=String(max);else to.value=String(Math.min(max,Math.max(Number(from.value),Number(to.value)||0)));
}
function drawConnection(){const d=connections.find(x=>x.id===id());$('costConnectionMembers').innerHTML=d?'<p class="hint">Owned copies, including awakenings (0–5)</p>'+[...new Set(d.members)].map(i=>'<label class="costMember">'+(pic('Monster',i)?'<img src="'+h(pic('Monster',i))+'" alt="">':'<span>◇</span>')+'<div>'+h(name('Monster',i))+'<small>Required: 5 copies</small></div><input type="number" min="0" max="5" data-member="'+h(i)+'" value="'+h(owned[i]||0)+'" aria-label="'+h(name('Monster',i))+' owned copies"></label>').join(''):'';}
function ranges(preserve=false){
 const kind=k(),m=mode(),d=def(),pot=m==='potential',conn=kind==='Connection';
 show('costLeaderRow',pot||kind==='Monster'&&['level','break'].includes(m)||gear()&&['level','rank'].includes(m));show('costLBRow',kind==='Monster'&&m==='level');show('costRangeRow',!pot&&!conn);show('costPotential',pot);show('costPotentialGuide',pot);show('costRuneMethodRow',kind==='Gem');show('costConnectionMembers',conn);show('costGearLevelRow',false);
 $('costLeaderValue').textContent=leader();
 $('costPreview').innerHTML=id()?'<div class="costItemPreview">'+(pic(kind,id())?'<img src="'+h(pic(kind,id()))+'" alt="">':'')+'<div><strong>'+h(name(kind,id()))+'</strong><small>'+h(d?rarity(kind,d):'Character collection')+'</small></div></div>':'No matching items';
 if(!id()){calculate();return}
 if(pot){updatePotential(!preserve);syncPotentialFields();calculate();return}
 if(conn){drawConnection();calculate();return}
 const seq=(min,max,prefix)=>Array.from({length:Math.max(0,max-min+1)},(_,i)=>[i+min,prefix+(i+min)]);
 let options=[];
 if(m==='break')options=Array.from({length:data.knownLimitBreakCaps[d.Rarity]+1},(_,i)=>[i,'Break '+i+' · Lv '+(i+1)*25+' cap']);
 else if(m==='awakening')options=seq(0,4,'★ ');
 else if(kind==='Monster')options=seq(1,25*(data.knownLimitBreakCaps[d.Rarity]+1),'Lv ');
 else if(kind==='Spirit')options=seq(1,data.spiritXp['spirit'+db.BattleStatPresets.SpiritItemPresets[d.Rarity].LevelTrack].length,'Lv ');
 else if(kind==='Gem')options=seq(1,15,'Lv ');
 else if(m==='rank')options=seq(1,leader(),'Rank ');
 else if(m==='resolve'||m==='aura')options=seq(0,40,'Lv ');
 else options=rows().map((row,i)=>[i,'Lv '+row.Level+' · '+row.Set]).filter(([i])=>rows()[i].Level<=leader()+10);
 if(!options.length&&rows().length&&m==='level')options=[[0,'Lv '+rows()[0].Level+' · '+rows()[0].Set]];
 setOptions($('costFrom'),options,preserve?$('costFrom').value:'');setOptions($('costTo'),options,preserve?$('costTo').value:'',true);
 if($('costTo').selectedIndex<$('costFrom').selectedIndex)$('costTo').selectedIndex=$('costFrom').selectedIndex;
 if(gear()&&kind!=='PostCard'&&m!=='level'){setOptions($('costGearLevel'),rows().map((row,i)=>[i,'Lv '+row.Level+' · '+row.Set]),preserve?$('costGearLevel').value:'');}
 syncRangeSliders();syncLB();calculate();
}
function syncLB(){if(k()!=='Monster'||mode()!=='level'||!id())return;const min=Math.max(0,Math.ceil(Number($('costFrom').value)/25)-1),max=data.knownLimitBreakCaps[def().Rarity];setOptions($('costLB'),Array.from({length:max-min+1},(_,i)=>[min+i,min+i]),$('costLB').value);}
function drawFusion(xp){show('costFusion',true);const list=api.fusionPlan(data,xp,yields);last.fusion=list;
 $('costFusionRows').innerHTML='<table class="costStepsTable"><thead><tr><th>Fodder tier</th><th>XP per Lv.1 item</th><th>Copies needed</th></tr></thead><tbody>'+list.map(r=>'<tr><th>'+h(tierLabel(r.tier))+(r.overridden?' <small>(custom)</small>':'')+'</th><td><input type="number" min="1" step="1" data-yield="'+h(r.tier)+'" value="'+r.yieldXP+'" aria-label="'+h(tierLabel(r.tier))+' XP"></td><td>'+fmt(r.copies)+'</td></tr>').join('')+'</tbody></table>'}
function calculate(){
 last=null;chartContext=chartResult=chartTimeline=null;show('costAnalytics',false);show('costError',false);$('costExport').disabled=true;$('costResult').innerHTML='';$('costSteps').innerHTML='';show('costFusion',false);show('costStepsWrap',false);
 if(!id()){$('costResult').textContent='Select an available item to calculate costs.';return}
 try{const kind=k(),m=mode(),key=id(),a=Number($('costFrom').value),b=Number($('costTo').value);let r,from=$('costFrom').selectedOptions[0]?.textContent,target=$('costTo').selectedOptions[0]?.textContent;
 if(m==='connection'){r=api.connection(db,connections.find(c=>c.id===key),owned);from='Owned copies';target='Connection activation';}
 else if(m==='potential'){const p1=Number($('costPotFrom').value),p2=Number($('costPotTo').value);r=api.potential(db,data,key,leader(),p1,p2,$('costTonic').value);from=fmt(p1);target=fmt(p2)}
 else if(m==='awakening')r=api.awakening(db,kind,key,a,b);
 else if(m==='break')r=api.limitBreak(data,def().Rarity,a,b);
 else if(kind==='Monster')r=api.character(data,def().Rarity,a,b,Number($('costLB').value));
 else if(kind==='Spirit')r=api.spirit(db,data,key,a,b);
 else if(kind==='Gem')r=api.rune(db,data,key,a,b,$('costRuneMethod').value);
 else if(m!=='level')r=api.enhancement(db,data,kind,key,m,a,b,leader(),kind==='PostCard'?null:Number($('costGearLevel').value));
 else r=api.equipment(db,kind,key,a,b,leader());
 last={type:kind,category:m,id:key,name:name(kind,key),start:from,target,...r};
 chartContext={kind,id:key,mode:m,leader:leader(),start:m==='potential'?Number($('costPotFrom').value):a,end:m==='potential'?Number($('costPotTo').value):b,method:m==='potential'?$('costTonic').value:undefined,currentLB:Number($('costLB').value),connection:connections.find(c=>c.id===key)};chartResult=r;const tabs=m==='awakening'?[['effects','Stats / buffs']]:m==='connection'?[['effects','Leader-level scaling']]:kind==='Monster'&&m==='potential'?[['efficiency','Tonic efficiency'],['cap','Potential cap by leader level'],['policy','Selected training plan']]:[['costs','Resource costs'],['effects','Stats / buffs']];setOptions($('analyticsTab'),tabs,$('analyticsTab').value);setOptions($('analyticsResource'),[['all','All resources (separate charts)'],...Object.keys(r.totals).map(k=>[k,resourceName(k)])],$('analyticsResource').value);if(!$('analyticsResource').value)$('analyticsResource').selectedIndex=0;show('costAnalytics',true);renderAnalytics();
 const totals=Object.entries(r.totals).map(([i,n])=>'<div class="costTotal">'+icon(i)+'<div><small>'+h(resourceName(i))+'</small><strong>'+costAmount(r,i,n)+'</strong></div></div>').join('');
 const metrics=r.potential?'<div class="costMetric"><div><small>Maximum Potential</small><strong>'+fmt(r.potential.maximum)+'</strong></div><div><small>Expected achieved</small><strong>'+fmt(r.potential.achieved)+' ('+chartFmt(chartAPI.pct(r.potential.achieved,r.potential.maximum))+'%)</strong></div><div><small>Training attempts</small><strong>'+fmt(r.potential.attempts)+'</strong></div></div>'+(!r.potential.complete?'<p class="costStatus">Target not reachable by selected training method.</p>':''):r.rune?'<p class="hint">Additional Lv.1 rune equivalents: <b>'+fmt(r.rune.additionalBaseEquivalents)+'</b></p>':'';
 $('costResult').innerHTML='<h2>'+(r.estimatedResources.length?'Estimated totals':'Resource totals')+'</h2><p class="hint">'+h(from)+' → '+h(target)+'</p>'+metrics+(r.requirements.some(x=>x.amount===null)?'<p class="costStatus">Some requirements or availability remain unverified.</p>':'')+'<div class="costTotals">'+(totals||'<p>No additional resources required in calculated portion.</p>')+'</div>'+(r.targetLimitBreak!=null?'<p class="hint">Additional limit breaks: <b>'+(r.targetLimitBreak-r.currentLimitBreak)+'</b></p>':'')+'<div class="costNotes">'+r.notes.map(x=>'<p>'+h(x)+'</p>').join('')+'</div>';
 $('costSteps').innerHTML=r.steps.map(s=>'<tr><th scope="row">'+h(s.label)+'</th><td>'+Object.entries(s.cost).filter(([i,n])=>n>0).map(([i,n])=>'<span class="costInline">'+icon(i)+h(resourceName(i))+' <b>'+costAmount(r,i,n)+'</b></span>').join('')+(Object.values(s.cost).some(n=>n>0)?'':'—')+'</td><td>'+s.requirements.map(x=>h(x.label)).join('<br>')+'</td></tr>').join('');
 if(r.requirements.length&&!r.steps.length)$('costSteps').innerHTML='<tr><td colspan="3">'+r.requirements.map(x=>h(x.label)).join('<br>')+'</td></tr>';
 show('costStepsWrap',!!(r.steps.length||r.requirements.length));$('costExport').disabled=false;if(kind==='Spirit')drawFusion(r.totals.AccessoryXP||0)
 }catch(e){$('costError').textContent=e.message;show('costError',true);}
}
$('costObjectNav').onclick=e=>{const key=e.target.closest('button[data-object]')?.dataset.object;if(!objects[key]||key===obj)return;obj=key;$('costSearch').value='';drawNav();items(true)};
$('costSearch').oninput=()=>items();$('costRarity').onchange=()=>items();$('costItem').onchange=()=>ranges();$('costMode').onchange=()=>ranges();
$('costFrom').onchange=()=>{if($('costTo').selectedIndex<$('costFrom').selectedIndex)$('costTo').selectedIndex=$('costFrom').selectedIndex;syncRangeSliders();syncLB();calculate()};
$('costTo').onchange=()=>{if($('costTo').selectedIndex<$('costFrom').selectedIndex)$('costFrom').selectedIndex=$('costTo').selectedIndex;syncRangeSliders();syncLB();calculate()};
for(const i of ['costLB','costGearLevel','costRuneMethod','costTonic'])$(i).onchange=calculate;
for(const key of ['costFrom','costTo'])$(key+'Slider').oninput=()=>{$(key).selectedIndex=Number($(key+'Slider').value);$(key).onchange();};
for(const key of ['costPotFrom','costPotTo']){ $(key).onchange=()=>setPotential(key,$(key).value);$(key+'Pct').onchange=()=>setPotential(key,$(key+'Pct').value,true);$(key+'Slider').oninput=()=>setPotential(key,$(key+'Slider').value);}
$('costAnalytics').ontoggle=renderAnalytics;$('analyticsTab').onchange=renderAnalytics;$('analyticsResource').onchange=renderAnalytics;$('analyticsInterval').onchange=renderAnalytics;
for(const m of ['Incremental','Cumulative','Both'])$('analytics'+m).onclick=()=>{chartMode=m.toLowerCase();renderAnalytics();};
$('costLeader').oninput=()=>ranges(true);
$('costConnectionMembers').onchange=e=>{const key=e.target.dataset.member;if(!key)return;const v=Math.max(0,Math.min(5,Math.trunc(Number(e.target.value)||0)));e.target.value=v;owned[key]=v;calculate()};
$('costFusionRows').onchange=e=>{const key=e.target.dataset.yield;if(!Object.hasOwn(data.fusionYields,key))return;const n=Number(e.target.value);if(Number.isSafeInteger(n)&&n>0)yields[key]=n;else delete yields[key];try{localStorage.setItem(storageKey,JSON.stringify(yields))}catch(_){}calculate()};
$('costResetYields').onclick=()=>{yields={};try{localStorage.removeItem(storageKey)}catch(_){}calculate()};
document.addEventListener('focusin',e=>{if(e.target.matches('.costFields input[type=number], #costFusionRows input[type=number]'))e.target.select()});
$('costExport').onclick=()=>{if(!last)return;const url=URL.createObjectURL(new Blob([JSON.stringify(last,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='paranoize-upgrade-cost.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};
if(typeof window.addEventListener==='function'){let resizeTimer;window.addEventListener('resize',()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(renderAnalytics,120);});}
drawNav();items(true);window.ParanoizeLeaderProfiles?.mount($('costAccountSetup'),{label:'Saved account (optional)',onApply:a=>{$('costLeader').value=String(a.leader);ranges(true);}});
})();
