(async()=>{'use strict';
const $=id=>document.getElementById(id),h=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),fmt=n=>Number(n).toLocaleString('en-US'),api=window.ParanoizeUpgradeCost,loc=window.ParanoizeLocalization||{},art=window.ParanoizeArt||{},resources=window.ParanoizeResources||{};
const connectionNames=window.ParanoizeConnectionNames||{},connections=window.ParanoizeConnectionObservations?.definitions||[];
const objects={character:{label:'Character',kind:'Monster'},memory:{label:'Memory',kind:'PostCard'},weapon:{label:'Weapon',kind:'Accessory'},armor:{label:'Armor',kind:'SubAccessory',type:'Armr'},shield:{label:'Shield',kind:'SubAccessory',type:'Shld'},rune:{label:'Rune',kind:'Gem'},accessory:{label:'Accessory',kind:'Spirit'},connection:{label:'Connections',kind:'Connection'}};
const artCat={Monster:'Character',PostCard:'Memory',Accessory:'MainEquipment',SubAccessory:'SubEquipment',Spirit:'Accessory',Gem:'Rune'};
const modeList={Monster:[['level','Level Up + Limit Break'],['break','Limit Break only'],['awakening','Awakening'],['potential','Potential']],PostCard:[['level','Level / evolution'],['rank','Upgrade Rank'],['resolve','Resolve'],['aura','Aura'],['awakening','Awakening']],gear:[['level','Level Up / set milestones'],['rank','Upgrade Rank'],['resolve','Resolve'],['aura','Aura']],Spirit:[['fusion','Fusion XP']],Gem:[['rune','Rune merging']],Connection:[['connection','Required character copies']]};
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
try{[db,data]=await Promise.all(['assets/game_data.json','assets/upgrade_cost_data.json'].map(async p=>{const r=await fetch(p);if(!r.ok)throw Error('Unable to load '+p);return r.json()}))}catch(e){$('costError').textContent=e.message;$('costError').hidden=false;return}
const k=()=>objects[obj].kind,id=()=>$('costItem').value,mode=()=>$('costMode').value,leader=()=>Number($('costLeader').value),def=()=>db[k()]?.[id()],rows=()=>db.BattleStatPresets.EquipablePresets[def()?.PresetTrack]||[];
const gear=()=>['PostCard','Accessory','SubAccessory'].includes(k());
const show=(key,visible)=>{$(key).hidden=!visible};
function setOptions(el,list,old,defaultLast=false){el.innerHTML=list.map(([v,n])=>option(v,n)).join('');if(list.some(([v])=>String(v)===String(old)))el.value=String(old);else el.selectedIndex=defaultLast?list.length-1:0;}
function drawNav(){ $('costObjectNav').innerHTML=Object.entries(objects).map(([v,o])=>'<button type="button" data-object="'+v+'" aria-pressed="'+(obj===v)+'">'+h(o.label)+'</button>').join('');$('costSectionTitle').textContent=objects[obj].label+' upgrades';}
function eligible(){let kind=k();if(kind==='Connection')return connections.filter(d=>d.members?.length&&d.members.every(i=>db.Monster[i])).map(d=>[d.id,d]);return Object.entries(db[kind]).filter(([i,d])=>d.Visible!==false&&(kind!=='Gem'||d.Level===1)&&(kind!=='Monster'||(!window.ParanoizeEncyclopediaSections?.bossPortraits?.[i]&&['R','SR','SSR'].includes(d.Rarity)))&&(!['Accessory','SubAccessory'].includes(kind)||(Number(d.Rarity)>=9&&db.BattleStatPresets.EquipablePresets[d.PresetTrack]?.[0]?.Level===100&&db.BattleStatPresets.EquipablePresets[d.PresetTrack]?.length>1))&&(!objects[obj].type||d.Type===objects[obj].type));}
function items(reset=false){
 const kind=k(),list=eligible(),old=reset?'':id(),query=$('costSearch').value.toLowerCase(),filter=$('costRarity').value;
 setOptions($('costRarity'),[['','All rarities'],...[...new Set([...list].sort((a,b)=>rarityOrder(kind,b[1])-rarityOrder(kind,a[1])).map(([i,d])=>rarity(kind,d)).filter(Boolean))].map(v=>[v,v])],reset?'':filter);
 const filtered=list.filter(([i,d])=>(!$('costRarity').value||rarity(kind,d)===$('costRarity').value)&&(!query||(name(kind,i)+' '+rarity(kind,d)).toLowerCase().includes(query))).sort((a,b)=>rarityOrder(kind,b[1])-rarityOrder(kind,a[1])||name(kind,a[0]).localeCompare(name(kind,b[0])));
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
 show('costLeaderRow',pot||gear()&&['level','rank'].includes(m));show('costLBRow',kind==='Monster'&&m==='level');show('costRangeRow',!pot&&!conn);show('costPotential',pot);show('costRuneMethodRow',kind==='Gem');show('costConnectionMembers',conn);show('costGearLevelRow',gear()&&kind!=='PostCard'&&['rank','resolve','aura'].includes(m));
 $('costLeaderValue').textContent=leader();
 $('costPreview').innerHTML=id()?'<div class="costItemPreview">'+(pic(kind,id())?'<img src="'+h(pic(kind,id()))+'" alt="">':'')+'<div><strong>'+h(name(kind,id()))+'</strong><small>'+h(d?rarity(kind,d):'Character collection')+'</small></div></div>':'No matching items';
 if(!id()){calculate();return}
 if(pot){updatePotential(!preserve);calculate();return}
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
 syncLB();calculate();
}
function syncLB(){if(k()!=='Monster'||mode()!=='level'||!id())return;const min=Math.max(0,Math.ceil(Number($('costFrom').value)/25)-1),max=data.knownLimitBreakCaps[def().Rarity];setOptions($('costLB'),Array.from({length:max-min+1},(_,i)=>[min+i,min+i]),$('costLB').value);}
function drawFusion(xp){show('costFusion',true);const list=api.fusionPlan(data,xp,yields);last.fusion=list;
 $('costFusionRows').innerHTML='<table class="costStepsTable"><thead><tr><th>Fodder tier</th><th>XP per Lv.1 item</th><th>Copies needed</th></tr></thead><tbody>'+list.map(r=>'<tr><th>'+h(tierLabel(r.tier))+(r.overridden?' <small>(custom)</small>':'')+'</th><td><input type="number" min="1" step="1" data-yield="'+h(r.tier)+'" value="'+r.yieldXP+'" aria-label="'+h(tierLabel(r.tier))+' XP"></td><td>'+fmt(r.copies)+'</td></tr>').join('')+'</tbody></table>'}
function calculate(){
 last=null;show('costError',false);$('costExport').disabled=true;$('costResult').innerHTML='';$('costSteps').innerHTML='';show('costFusion',false);show('costStepsWrap',false);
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
 const totals=Object.entries(r.totals).map(([i,n])=>'<div class="costTotal">'+icon(i)+'<div><small>'+h(resourceName(i))+'</small><strong>'+costAmount(r,i,n)+'</strong></div></div>').join('');
 const metrics=r.potential?'<div class="costMetric"><div><small>Maximum Potential</small><strong>'+fmt(r.potential.maximum)+'</strong></div><div><small>Expected achieved</small><strong>'+fmt(r.potential.achieved)+'</strong></div><div><small>Training attempts</small><strong>'+fmt(r.potential.attempts)+'</strong></div></div>'+(!r.potential.complete?'<p class="costStatus">Target not reachable by selected tonic.</p>':''):r.rune?'<p class="hint">Additional Lv.1 rune equivalents: <b>'+fmt(r.rune.additionalBaseEquivalents)+'</b></p>':'';
 $('costResult').innerHTML='<h2>'+(r.estimatedResources.length?'Estimated totals':'Resource totals')+'</h2><p class="hint">'+h(from)+' → '+h(target)+'</p>'+metrics+(r.requirements.some(x=>x.amount===null)?'<p class="costStatus">Some requirements or availability remain unverified.</p>':'')+'<div class="costTotals">'+(totals||'<p>No additional resources required in calculated portion.</p>')+'</div>'+(r.targetLimitBreak!=null?'<p class="hint">Additional limit breaks: <b>'+(r.targetLimitBreak-r.currentLimitBreak)+'</b></p>':'')+'<div class="costNotes">'+r.notes.map(x=>'<p>'+h(x)+'</p>').join('')+'</div>';
 $('costSteps').innerHTML=r.steps.map(s=>'<tr><th scope="row">'+h(s.label)+'</th><td>'+Object.entries(s.cost).filter(([i,n])=>n>0).map(([i,n])=>'<span class="costInline">'+icon(i)+h(resourceName(i))+' <b>'+costAmount(r,i,n)+'</b></span>').join('')+(Object.values(s.cost).some(n=>n>0)?'':'—')+'</td><td>'+s.requirements.map(x=>h(x.label)).join('<br>')+'</td></tr>').join('');
 if(r.requirements.length&&!r.steps.length)$('costSteps').innerHTML='<tr><td colspan="3">'+r.requirements.map(x=>h(x.label)).join('<br>')+'</td></tr>';
 show('costStepsWrap',!!(r.steps.length||r.requirements.length));$('costExport').disabled=false;if(kind==='Spirit')drawFusion(r.totals.AccessoryXP||0)
 }catch(e){$('costError').textContent=e.message;show('costError',true);}
}
$('costObjectNav').onclick=e=>{const key=e.target.closest('button[data-object]')?.dataset.object;if(!objects[key]||key===obj)return;obj=key;$('costSearch').value='';drawNav();items(true)};
$('costSearch').oninput=()=>items();$('costRarity').onchange=()=>items();$('costItem').onchange=()=>ranges();$('costMode').onchange=()=>ranges();
$('costFrom').onchange=()=>{if($('costTo').selectedIndex<$('costFrom').selectedIndex)$('costTo').selectedIndex=$('costFrom').selectedIndex;syncLB();calculate()};
for(const i of ['costTo','costLB','costGearLevel','costRuneMethod','costTonic','costPotFrom','costPotTo'])$(i).onchange=calculate;
$('costLeader').oninput=()=>ranges(true);
$('costConnectionMembers').onchange=e=>{const key=e.target.dataset.member;if(!key)return;const v=Math.max(0,Math.min(5,Math.trunc(Number(e.target.value)||0)));e.target.value=v;owned[key]=v;calculate()};
$('costFusionRows').onchange=e=>{const key=e.target.dataset.yield;if(!Object.hasOwn(data.fusionYields,key))return;const n=Number(e.target.value);if(Number.isSafeInteger(n)&&n>0)yields[key]=n;else delete yields[key];try{localStorage.setItem(storageKey,JSON.stringify(yields))}catch(_){}calculate()};
$('costResetYields').onclick=()=>{yields={};try{localStorage.removeItem(storageKey)}catch(_){}calculate()};
document.addEventListener('focusin',e=>{if(e.target.matches('.costFields input[type=number], #costFusionRows input[type=number]'))e.target.select()});
$('costExport').onclick=()=>{if(!last)return;const url=URL.createObjectURL(new Blob([JSON.stringify(last,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='paranoize-upgrade-cost.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};
drawNav();items(true);
})();
