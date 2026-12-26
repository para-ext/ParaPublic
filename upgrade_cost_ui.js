(async()=>{'use strict';
const $=id=>document.getElementById(id),h=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),fmt=n=>Number(n).toLocaleString('en-US');
const api=window.ParanoizeUpgradeCost,loc=window.ParanoizeLocalization||{},art=window.ParanoizeArt||{},resources=window.ParanoizeResources||{};
const resourceName=id=>id==='ExpSeed'?'EXP Fruit (XP apples)':resources.names?.[id]||({AccessoryXP:'Accessory XP'})[id]||id;
const iconFor=id=>resources.icons?.[id];
const costAmount=(r,id,n)=>(r.estimatedResources?.includes(id)?'≈':'')+fmt(n);
function icon(id){const p=iconFor(id);return p?'<img class="costResourceIcon" src="'+h(p)+'" alt="">':'<span class="costResourceIcon noIcon">◇</span>'}
const category={Monster:'Character',PostCard:'Memory',Accessory:'Main equipment',SubAccessory:'Sub-equipment',Spirit:'Accessory'};
const artCat={Monster:'Character',PostCard:'Memory',Accessory:'MainEquipment',SubAccessory:'SubEquipment',Spirit:'Accessory'};
let db,data,last;
try{[db,data]=await Promise.all(['assets/game_data.json','assets/upgrade_cost_data.json'].map(async p=>{const r=await fetch(p);if(!r.ok)throw Error('Unable to load '+p);return r.json()}))}catch(e){$('costError').textContent=e.message;$('costError').hidden=false;return}
const option=(val,label)=>'<option value="'+h(val)+'">'+h(label)+'</option>';
const kind=()=>$('costType').value, item=()=>$('costItem').value;
function name(k,id){return k==='Monster'?loc.characters?.[id]?.displayName||'Name unavailable':loc.items?.[k]?.[id]?.name||'Name unavailable'}
function items(){let k=kind(),q=$('costSearch').value.trim().toLowerCase(),old=item();
 let list=Object.entries(db[k]).filter(([id,d])=>d.Visible!==false&&(k!=='Monster'||!window.ParanoizeEncyclopediaSections?.bossPortraits?.[id])&&(!q||(name(k,id)+' '+id+' '+d.Rarity).toLowerCase().includes(q))).sort((a,b)=>name(k,a[0]).localeCompare(name(k,b[0])));
 $('costItem').innerHTML=list.map(([id,d])=>option(id,name(k,id)+' · '+d.Rarity)).join('');
 if(list.some(x=>x[0]===old))$('costItem').value=old;
 ranges();
}
function ranges(){let k=kind(),id=item(),d=db[k][id];last=null;
 $('costResult').innerHTML='';$('costSteps').innerHTML='';$('costExport').disabled=true;
 $('costPreview').innerHTML=d?'<div class="costItemPreview">'+(art.icons?.[artCat[k]]?.[id]?'<img src="'+h(art.icons[artCat[k]][id])+'" alt="">':'')+'<div><strong>'+h(name(k,id))+'</strong><small>'+h(d.Rarity)+'</small></div></div>':'No matching items';
 $('costLeaderRow').hidden=!['PostCard','Accessory','SubAccessory'].includes(k);
 $('costLBRow').hidden=k!=='Monster';if(!d){$('costFrom').innerHTML='';$('costTo').innerHTML='';return;}
 let options=[];if(k==='Monster'){let cap=Math.min(200,25*(data.knownLimitBreakCaps[d.Rarity]+1));options=Array.from({length:cap},(_,i)=>option(i+1,'Lv '+(i+1)));}
 else if(k==='Spirit'){let track=data.spiritXp['spirit'+db.BattleStatPresets.SpiritItemPresets[d.Rarity]?.LevelTrack]||[];options=track.map((_,i)=>option(i+1,'Lv '+(i+1)));}
 else{let rows=db.BattleStatPresets.EquipablePresets[d.PresetTrack]||[];options=rows.map((row,i)=>option(i,'Lv '+row.Level+' · '+row.Set+(row.Evolution?' · Evolution '+row.Evolution:'')));}
 $('costFrom').innerHTML=options.join('');$('costTo').innerHTML=options.join('');$('costTo').selectedIndex=options.length-1;
 syncLB();calculate();
}
function syncLB(){if(kind()!=='Monster'||!item())return;const start=Number($('costFrom').value),min=Math.max(0,Math.ceil(start/25)-1),max=data.knownLimitBreakCaps[db.Monster[item()].Rarity];const old=Number($('costLB').value);$('costLB').innerHTML=Array.from({length:max-min+1},(_,i)=>option(min+i,min+i)).join('');$('costLB').value=Math.min(max,Math.max(old,min));}
function calculate(){
 last=null;$('costError').hidden=true;$('costExport').disabled=true;$('costResult').innerHTML='';$('costSteps').innerHTML='';
 if(!item())return;
 try{let k=kind(),id=item(),a=Number($('costFrom').value),b=Number($('costTo').value),r;
 if(k==='Monster')r=api.character(data,db.Monster[id].Rarity,a,b,Number($('costLB').value));
 else if(k==='Spirit')r=api.spirit(db,data,id,a,b);
 else r=api.equipment(db,k,id,a,b,Number($('costLeader').value));
 last={type:k,id,name:name(k,id),start:$('costFrom').selectedOptions[0].textContent,target:$('costTo').selectedOptions[0].textContent,...r};
 let totals=Object.entries(r.totals).map(([id,n])=>'<div class="costTotal">'+icon(id)+'<div><small>'+h(resourceName(id))+'</small><strong>'+costAmount(r,id,n)+'</strong></div></div>').join('');
 let req=r.requirements.map(x=>'<div class="costRequirement">'+(x.id?icon(x.id):'')+'<div><strong>'+h(x.id?resourceName(x.id):x.label)+'</strong><small>'+h(x.label)+' · quantity not verified</small></div></div>').join('');
 $('costResult').innerHTML='<h2>'+(r.estimatedResources?.length?'Estimated resource totals':'Known totals')+'</h2><p class="hint">'+h(last.start)+' → '+h(last.target)+' · '+r.steps.length+' step(s)</p><div class="costTotals">'+(totals||'<p>No known positive costs in selected range.</p>')+'</div>'+(r.targetLimitBreak!=null?'<p class="hint">Additional limit breaks: <b>'+(r.targetLimitBreak-r.currentLimitBreak)+'</b></p>':'')+(req?'<h3>Additional requirements</h3><div class="costRequirements">'+req+'</div>':'')+'<div class="costNotes">'+r.notes.map(x=>'<p>'+h(x)+'</p>').join('')+'</div>';
 $('costSteps').innerHTML=r.steps.map(s=>'<tr><th scope="row">'+h(s.label)+'</th><td>'+Object.entries(s.cost).map(([id,n])=>'<span class="costInline">'+icon(id)+h(resourceName(id))+' <b>'+costAmount(r,id,n)+'</b></span>').join('')+(Object.keys(s.cost).length?'':'—')+'</td><td>'+s.requirements.map(x=>h(x.id?resourceName(x.id):x.label)+' · unverified').join('<br>')+'</td></tr>').join('');$('costExport').disabled=false;
 }catch(e){$('costError').hidden=false;$('costError').textContent=e.message;}
}
$('costType').innerHTML=Object.entries(category).map(([k,n])=>option(k,n)).join('');
$('costType').onchange=()=>{$('costSearch').value='';items()};$('costSearch').oninput=items;$('costItem').onchange=ranges;
$('costFrom').onchange=()=>{if($('costTo').selectedIndex<$('costFrom').selectedIndex)$('costTo').selectedIndex=$('costFrom').selectedIndex;syncLB();calculate()};
for(const id of ['costTo','costLB','costLeader'])$(id).onchange=calculate;
$('costExport').onclick=()=>{if(!last)return;const url=URL.createObjectURL(new Blob([JSON.stringify(last,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='paranoize-upgrade-cost.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};
items();
})();
