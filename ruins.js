(async()=>{'use strict';
const $=id=>document.getElementById(id), h=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])), n=x=>Number(x).toLocaleString('en-US',{maximumFractionDigits:9});
const names=window.ParanoizeLocalization||{}, portraits=window.ParanoizeEncyclopediaSections?.bossPortraits||{}, art=window.ParanoizeArt?.icons?.Character||{};
const bossNames={Bear:'Bear',Spir:'Spiral Cat',Capy:'Capybara',Lion:'Lion',Pupp:'Puppy',Shee:'Sheep',Spik:'Spike Rabbit',Peng:'Penguin',CupC:'Cup Cat',YinY:'Yin Yang',Octo:'Octopus',Hear:'Heart Tail',Ribb:'Ribbon Cat',Bull:'Bull',Knif:'Knife Rabbit',Leop:'Leopard',Pant:'Panther',Seal:'Seal'};
const rewardNames=window.ParanoizeResources?.names||{};
const cname=id=>names.characters?.[id]?.displayName||'Name unavailable';
const itemname=(id,type)=>rewardNames[id]||names.items?.[type]?.[id]?.name||'Name unavailable';
let cat,db,xp,selected,rankChosen=false,renderedFloor;
const model=window.ParanoizeRuinsModel,CR=window.ParanoizeCharacterReference;
try{[cat,db,xp]=await Promise.all(['assets/ruins_catalog.json','assets/game_data.json','assets/xp_tables.json'].map(async u=>{let r=await fetch(u);if(!r.ok)throw Error(u+' failed');return r.json()}));if(cat.schemaVersion!==1||cat.floors.length!==cat.maxFloor)throw Error('Unsupported floor catalog');}catch(e){$('ruinsError').hidden=false;$('ruinsError').textContent='Could not load catalog: '+e.message;$('ruinsDetail').textContent='Launch START_WINDOWS.bat from the extracted release.';return;}
const level=x=>x==null?'Unknown':xp.tables.character.filter(v=>v<=x).length;
const metric=(label,value)=>`<div class="ruinsMetric"><strong>${h(value)}</strong><span>${h(label)}</span></div>`;
const tracked=cat.floors.filter(f=>!f.tutorial), known=tracked.filter(f=>f.variants.length), combat=known.filter(f=>f.variants.some(v=>v.kind==='combat')), treasure=known.filter(f=>f.variants.some(v=>v.kind==='treasure'));
$('ruinsMetrics').innerHTML=metric('Captured floors',`${known.length} / ${tracked.length}`)+metric('Combat floors',combat.length)+metric('Treasure floors',treasure.length)+metric('Captured encounters',known.reduce((s,f)=>s+f.observations.length,0));
const milestones=f=>cat.friendlyUnlocks.filter(x=>x.floor===f.floor), exploration=f=>cat.exploration.find(x=>x.RequiredConquestFloor===f.floor);
const treasureName=v=>v.background?v.background+' treasure':'Treasure · background not supplied';
const configs=f=>combatGroups(f).length+f.variants.filter(v=>v.kind==='treasure').length;
const onlyDefeats=f=>f.variants.length&&f.variants.every(v=>v.kind==='combat')&&f.observations.length&&f.observations.every(o=>o.result==='defeat');
function summary(f){if(f.tutorial)return 'Tutorial · not tracked';return f.variants.map(v=>v.kind==='combat'?`${bossNames[v.boss]||v.boss} · ${v.enemies.length} enemies`:treasureName(v)).filter((x,i,a)=>a.indexOf(x)===i).join(' / ')|| (f.previews.length?'Preview only':'Encounter not captured');}
const rewardIcons=new Set(['BottledHistoryLight','CatChestLv4','CatTreatChestLv1','CatTreatChestLv2','CatTreatChestLv3','EggPurchaseTicket','EggWarmingTicket','ExpSeed','GemChestLv3','GemChestLv4','GemChestLv5','GemChestLv6','GemChestLv7','GemFragment','Gold','InvestigationTicket','KeySR','KeySSR','LimBreakFruit','PeculiarDust','PotentialDrinkB','RarePeculiarDust','SuitCaseSR','SuitCaseSSR','SuperCatChestLv3']);
function rewardIcon(id,type){const a=window.ParanoizeArt?.icons||{},src=window.ParanoizeResources?.icons?.[id]||(rewardIcons.has(id)?'assets/icons/Reward/'+id+'.png':null)||(a[({Accessory:'MainEquipment',SubAccessory:'SubEquipment',PostCard:'Memory',Spirit:'Accessory',Gem:'Rune'})[type]]||{})[id];return src?`<img class="rRewardIcon" src="${h(src)}" alt="" loading="lazy">`:'<span class="rRewardIcon rMissingIcon" aria-label="Reward artwork unavailable">◆</span>';}
function rewardItems(payouts){const amounts=new Map();const add=(id,count,type)=>{const k=type+'|'+id;amounts.set(k,(amounts.get(k)||0)+count)};for(const p of payouts||[]){for(const cat of ['Currency','ImproveItems','Tickets','Recipes'])for(const [k,v] of Object.entries(p[cat]||{}))add(k,v,cat);if(p.Fame!=null)add('Fame',p.Fame,'Fame');for(const [cat,type] of Object.entries({Accessories:'Accessory',SubAccessories:'SubAccessory',PostCards:'PostCard',Spirits:'Spirit',Gems:'Gem'}))for(const id of p[cat]||[])add(id,1,type);}
return [...amounts].map(([key,count])=>{const [type,id]=key.split('|');return {type,id,count}});}
function rewardLines(payouts){const items=rewardItems(payouts);return items.length?items.map(({id,type,count})=>{const label=itemname(id,type);return `<div class="rReward">${rewardIcon(id,type)}<span ${id==='Fame'?'title="Guild Prestige · earned for guild rankings and initial Yakuza placement"':''}>${h(label)}</span><b>${n(count)}</b></div>`}).join(''):'<p class="hint">No payout records in this response; not proof of zero rewards.</p>';}
const chestLabel=t=>t?t.replace(/([a-z])([A-Z])/g,'$1 $2'):'Unlabelled payout';
function chestIcon(t){const art=window.ParanoizeRuinsArt?.chests?.[String(t||'').replace(/Chest$/,'')];if(art)return `<img class="rChestActual" src="${h(art)}" alt="${h(chestLabel(t))}">`;const kind={BronzeChest:'bronze',SilverChest:'silver',GoldChest:'gold',DiamondChest:'diamond',RainbowChest:'rainbow'}[t];return kind?`<span class="rChestIcon ${kind}" aria-hidden="true"><i></i></span>`:`<span class="rEncounterIcon" aria-hidden="true">${t==='Fodder'?'✦':t==='MetalSlime'?'●':'◇'}</span>`;}
function payoutKey(p){return canonical(rewardItems([p]).sort((a,b)=>(a.type+'|'+a.id).localeCompare(b.type+'|'+b.id)));}
const observedChestRewards=new Map();
for(const f of cat.floors)for(const o of f.observations){const r=o.dungeonRewards||[],v=o.chestVisuals||[];if(r.length!==v.length)continue;v.forEach((type,i)=>{if(!observedChestRewards.has(type))observedChestRewards.set(type,new Map());observedChestRewards.get(type).set(payoutKey(r[i]),r[i]);});}
function chestRewards(f){
 const patterns=new Map();
 for(const o of f.observations){const r=o.dungeonRewards||[],v=o.chestVisuals||[];if(!r.length)continue;const matched=r.length===v.length,boxes=new Map();
 r.forEach((p,i)=>{const type=matched?v[i]:null,key=canonical([type,payoutKey(p)]);if(!boxes.has(key))boxes.set(key,{type,p,count:0});boxes.get(key).count++;});
 const k=canonical([...boxes].map(([k,b])=>[k,b.count]).sort());if(!patterns.has(k))patterns.set(k,{boxes:[...boxes.values()],counts:0,matched});patterns.get(k).counts++;}
 if(!patterns.size)return '';
 return `<h3>Dungeon rewards</h3><p class="hint">Observed chest visuals and payouts paired by response order when counts match. Not guaranteed loot or drop rates.</p>${[...patterns.values()].map((p,i)=>`<section class="rRewardPattern"><div class="rPatternTop"><strong>${patterns.size>1?'Observed payout set '+(i+1):'Observed payouts'}</strong><small>${p.counts} capture${p.counts===1?'':'s'}</small></div><div class="rChestGrid">${p.boxes.map(b=>`<article class="rChestCard"><div class="rChestHead">${chestIcon(b.type)}<div><strong>${h(chestLabel(b.type))}</strong><small>${b.count} observed ${b.type?.endsWith('Chest')?'chest':'encounter'}${b.count===1?'':'s'}</small></div></div>${rewardLines([b.p])}${b.count>1?`<details><summary>Total for these ${b.count} drops</summary>${rewardLines(Array(b.count).fill(b.p))}</details>`:''}</article>`).join('')}</div>${p.matched?'':'<p class="hint">Unmatched visuals: chest type not inferred.</p>'}</section>`).join('')}
 ${[...new Set([...patterns.values()].flatMap(p=>p.boxes.map(b=>b.type)).filter(t=>t&&observedChestRewards.has(t)))].map(t=>{const rewards=[...observedChestRewards.get(t).values()];return `<details class="rAttempt rChestOptions"><summary>${h(chestLabel(t))} · ${rewards.length} observed reward option${rewards.length===1?'':'s'}</summary><p class="hint">Across captured floors; not a complete loot table or evidence of fixed drops.</p><div class="rChestGrid">${rewards.map(p=>`<div class="rChestCard">${rewardLines([p])}</div>`).join('')}</div></details>`;}).join('')}`;
}
function searchText(f){return [f.floor,summary(f),...f.variants.flatMap(v=>(v.enemies||[]).filter(Boolean).map(m=>m.ModelType+' '+cname(m.ModelType))),...f.previews.filter(p=>p.enemy).map(p=>p.enemy.ModelType+' '+cname(p.enemy.ModelType)),...milestones(f).map(m=>bossNames[m.model]),...f.observations.flatMap(o=>[o.clearReward,...(o.dungeonRewards||[])].filter(Boolean).map(p=>JSON.stringify(p)+' '+Object.entries(rewardNames).filter(([id])=>JSON.stringify(p).includes(id)).map(([,name])=>name).join(' ')))].join(' ').toLowerCase()}
function list(){let q=$('ruinsSearch').value.trim().toLowerCase(), mode=$('ruinsFilter').value;let rows=cat.floors.filter(f=>{let v=f.variants;return (mode==='all'||mode==='known'&&v.length||mode==='combat'&&v.some(x=>x.kind==='combat')||mode==='treasure'&&v.some(x=>x.kind==='treasure')||mode==='unknown'&&!f.tutorial&&!v.length||mode==='tutorial'&&f.tutorial||mode==='variants'&&configs(f)>1||mode==='milestones'&&(milestones(f).length||exploration(f)))&&(!q||(/^\d+$/.test(q)?f.floor===Number(q):searchText(f).includes(q)))});$('ruinsCount').textContent=`${rows.length} of ${cat.maxFloor} floors`; $('ruinsList').innerHTML=rows.map(f=>`<button class="ruinsRow" data-floor="${f.floor}" aria-current="${f.floor===selected}"><span><b>Floor ${f.floor}</b><small>${h(summary(f))}${milestones(f).length?' · Campus unlock':''}${exploration(f)?' · Explore':''}</small></span><span class="rStatus ${f.variants[0]?.kind==='treasure'?'treasure':f.variants.length?'known':''}">${f.tutorial?'Tutorial':configs(f)>1?'Configurations':onlyDefeats(f)?'Attempted':f.variants.length?'Captured':f.previews.length?'Preview':'Unknown'}</span></button>`).join('')||'<p class="hint">No matching floors.</p>';}
const stat=(label,value)=>`<div class="rStat"><small>${h(label)}</small><b>${h(value)}</b></div>`;
const shortStat={HP:'HP',Atk:'ATK',PAtk:'P. ATK',PDef:'P. DEF',MAtk:'S. ATK',MDef:'S. DEF'};
// All three columns share the same progression; only the scalar and HP bulk differ.
function comparisonTable(unscaled,scaled,captured=null,attributes=false){
 const cell=v=>v==null?'—':n(v);
 const labels=attributes?{Strength:'STR',Vitality:'VIT',WillPower:'TEN',Intelligence:'INT'}:shortStat;
 const un=attributes?unscaled?.base:unscaled?.preBulk,sc=attributes?scaled?.base:scaled?.preBulk;
 return `<table class="rStatCompare"><thead><tr><th scope="col">Stat</th><th scope="col">Base</th><th scope="col">Scaled</th><th scope="col">${captured?'Observed':'Combat'}</th></tr></thead><tbody>${Object.keys(labels).map(k=>`<tr><th scope="row">${labels[k]}</th><td>${cell(un?.[k])}</td><td>${cell(sc?.[k])}</td><td>${cell(captured?captured[k]:attributes?sc?.[k]:scaled?.stats[k])}</td></tr>`).join('')}</tbody></table>`;
}
function enemyResults(m,scalar){return m?{unscaled:model.calculate(db.Monster[m.ModelType],m,1,xp.tables.character),scaled:model.calculate(db.Monster[m.ModelType],m,scalar,xp.tables.character)}:{unscaled:null,scaled:null};}
function survivorStats(s,v){
 const matches=(v.enemies||[]).filter(m=>m?.ModelType===s.ModelType);
 const same=matches.length&&matches.every(m=>canonical(m)===canonical(matches[0]));
 const {unscaled,scaled}=enemyResults(same?matches[0]:null,v.modifiers?.Team2FinalBaseStatScalar);
 const cached=s.CachedBattleStats;
 const exact=scaled&&cached&&Object.entries(cached).every(([k,value])=>(scaled.stats[k]??scaled.base[k])===value);
 return `<section class="rSurvivor"><p><b>${h(cname(s.ModelType))}</b> · ${s.Hp==null?'Unknown':n(s.Hp)} HP remaining</p>${comparisonTable(unscaled,scaled,cached||{})}<details><summary>Base attributes (STR, VIT, TEN, INT)</summary>${comparisonTable(unscaled,scaled,cached||{},true)}</details><p class="hint">${!same?'Ambiguous survivor build — no derived comparison.':!cached?'No cached battle stats supplied.':exact?'Calculated combat stats match all cached values.':'Calculated values differ from the cached battle stats.'}</p><details><summary>Cached base attributes and all battle stats</summary><div class="rStats">${Object.entries(cached||{}).map(([k,value])=>stat(k,n(value))).join('')}</div></details></section>`;
}
function enemy(m,i,result,unscaled){if(!m)return '<div class="rMonster rEmpty">Empty slot '+(i+1)+'</div>';const id=m.ModelType,icon=art[portraits[id]||id],def=db.Monster[id],bulk=model.bulk(def);return `<article class="rMonster"><div class="rMonsterTop"><span>${i+1} · ${i<4?'Opening':'Reserve'}</span>${bulk>1?`<b class="rBulk">×${bulk} HP</b>`:''}</div><button type="button" class="rPortraitButton" data-ruins-preview="${h(id)}" aria-label="Inspect ${h(cname(id))} abilities">${icon?`<img src="${h(icon)}" loading="lazy" alt="">`:'<span aria-hidden="true">◆</span>'}<span class="rSkillCue">Abilities ⓘ</span></button><a href="index.html#encyclopedia/Monster/${encodeURIComponent(id)}">${h(cname(id))}</a><small>${h(({Water:'Yellow',Fire:'Purple',Earth:'Green'})[def?.Element]||'Unknown color')}</small><small>Lv ${h(level(m.Xp))} · ${m.Awakening??0} awakening (raw)</small>${unscaled||result?`<strong class="rEnemyPower">${unscaled?n(unscaled.power):"—"} → ${result?n(result.power):"—"} <small>Base → scaled power (pre-bulk)</small></strong>${comparisonTable(unscaled,result)}<details class="rAttributeCompare"><summary>Base attributes</summary>${comparisonTable(unscaled,result,null,true)}</details>`:'<small>Estimated stats unavailable</small>'}</article>`;}
// Group configurations only when every enemy slot and every modifier other than the scalar agrees.
function canonical(o){if(Array.isArray(o))return '['+o.map(canonical).join(',')+']';if(o&&typeof o==='object')return '{'+Object.keys(o).sort().map(k=>JSON.stringify(k)+':'+canonical(o[k])).join(',')+'}';return JSON.stringify(o)}
function combatGroups(f){
  const groups=new Map();
  for(const v of f.variants.filter(v=>v.kind==='combat')){
    const {id,modifiers,...rest}=v,{Team2FinalBaseStatScalar:scalar,...other}=modifiers;
    const key=canonical({...rest,modifiers:other});
    if(!groups.has(key))groups.set(key,{variants:[],samples:[],representative:v});
    const g=groups.get(key);g.variants.push(id);
    if(Number.isFinite(scalar)&&scalar>0)for(const o of f.observations.filter(o=>o.variant===id)){
      if(Number.isInteger(o.leaderRank)&&o.leaderRank>=1&&o.leaderRank<=200&&!g.samples.some(a=>a.rank===o.leaderRank&&a.scalar===scalar))g.samples.push({rank:o.leaderRank,scalar});
    }
  }
  return [...groups.values()].map(g=>({...g,samples:g.samples.sort((a,b)=>a.rank-b.rank)}));
}
const rankFactor=0.925, closeScalar=(a,b)=>Math.abs(a-b)<=Math.max(Math.abs(a),Math.abs(b))*0.000002;
function projection(f,g,target,uncapped){
  const a=g.samples, exact=a.filter(x=>x.rank===target);
  if(exact.length===1)return {value:exact[0].scalar,label:'Observed',note:'Recorded at this exact leader level.'};
  if(exact.length>1)return {label:'Conflicting observations',note:'Several scalar values exist at this level; no automatic choice.'};
  if(!a.length)return {label:'Unavailable',note:'No rank-tagged scalar captured.'};
  if(a.some((x,i)=>i>0&&x.rank===a[i-1].rank))return {label:'Conflicting observations',note:'Same-level scalar values disagree; no projection.'};
  const min=a[0],max=a.at(-1);
  if(a.length>1&&a.every(x=>closeScalar(x.scalar,min.scalar))&&target>min.rank&&target<max.rank)
    return {value:min.scalar,label:'Plateau estimate',note:'Equal scalars observed at ranks '+min.rank+'–'+max.rank+'; intermediate values not captured.'};
  const active=a.length>1&&a.every(x=>closeScalar(x.scalar,min.scalar*rankFactor**(x.rank-min.rank)));
  if(active&&target>min.rank&&target<max.rank)return {value:min.scalar*rankFactor**(target-min.rank),label:'Between observed ranks',note:'7.5% per-level model fits observed endpoints.'};
  const evidence=cat.scalingResearch?.thresholdEvidence?.find(c=>c.floor===f.floor&&g.variants.includes(c.variant));
  const identified=evidence?.modelIdentified;
  if(identified){
    const calc=r=>identified.baseScalar*rankFactor**Math.max(0,r-identified.capRank);
    if(a.every(x=>closeScalar(x.scalar,calc(x.rank))))return {value:calc(target),label:'Model-inferred capped estimate',note:'Unique threshold within the capped 0.925 model: baseline '+n(identified.baseScalar)+'× through leader '+identified.capRank+'. First reduction at '+(identified.capRank+1)+'. Not a direct measurement at the boundary.'};
  }
  const cap=cat.scalingResearch?.candidateCaps?.find(c=>c.floor===f.floor&&g.variants.includes(c.variant));
  if(cap){
    const calc=r=>cap.baseScalar*rankFactor**Math.max(0,r-cap.capRank);
    if(a.every(x=>closeScalar(x.scalar,calc(x.rank))))return {value:calc(target),label:'Candidate capped estimate',note:'Hypothesized baseline '+n(cap.baseScalar)+'× through leader '+cap.capRank+', first reduction at '+(cap.capRank+1)+'. Threshold not directly measured.'};
  }
  if(active&&target>=min.rank)return {value:max.scalar*rankFactor**(target-max.rank),label:target<=max.rank?'Between observed ranks':'Active scaling estimate',note:target<=max.rank?'7.5% per-level model fits observed endpoints.':'Extrapolated assuming active scaling continues; minimum scalar not established.'};
  if(uncapped&&!(a.length>1&&!active)){
    const anchor=a.reduce((best,x)=>Math.abs(x.rank-target)<Math.abs(best.rank-target)?x:best);
    return {value:anchor.scalar*rankFactor**(target-anchor.rank),label:'Conditional uncapped projection',note:'Assumes active reduction from rank '+anchor.rank+' and no cap. Not a validated prediction; lower-rank values may overestimate difficulty.'};
  }
  return {label:'Not established',note:active?'Lower-rank cap unknown; enable conditional projections to explore.':a.length>1?'Plateau or inconsistent scaling; no reliable projection outside measured ranks.':'Only one rank captured; enable conditional projections to explore the unverified active model.'};
}
function rankResearch(f){
  const groups=combatGroups(f);if(!groups.length)return '';
  return `<section class="rRank"><h4>Leader scaling evidence</h4><p class="hint">Observed active scaling: ×0.925 per leader level (7.5% reduction). Caps vary or are not yet known. This is the final base stat scalar, not total squad Power. Captured values always take priority.</p>${groups.map((g,i)=>{
    const evidence=cat.scalingResearch?.thresholdEvidence?.find(c=>c.floor===f.floor&&g.variants.includes(c.variant));
    const hyp=cat.scalingResearch?.recommendedRankHypothesis?.fits?.find(c=>c.floor===f.floor&&g.variants.includes(c.variant));
    const range=evidence?.compatibleCapRange;
    const evidenceNote=evidence?(range?(range[0]===range[1]?'Observed pair identifies model threshold '+range[0]+' (first reduction '+(range[0]+1)+').':'Observed ranks constrain model threshold to '+range[0]+'–'+range[1]+' within selector range 1–200.'):'Observed samples do not fit one capped model.'):'';
    const hypNote=hyp?'Candidate threshold '+hyp.capRank+' = recommended '+hyp.recommendedRank+' + 5; baseline '+n(hyp.baseScalar)+'×.':'';
    return `<div class="rAttempt">${groups.length>1?`<h4>Matching configuration ${i+1}</h4>`:''}<div class="rStats">${g.samples.map(a=>stat('Observed leader '+a.rank,n(a.scalar)+'×')).join('')||stat('Captured rank','Not supplied')}</div><p class="hint">${h([evidenceNote,hypNote].filter(Boolean).join(' '))}</p></div>`;
  }).join('')}</section>`;
}
function combatView(f,g,i,total){
 const v=g.representative,rank=Number($('ruinsRank').value),valid=Number.isInteger(rank)&&rank>=1&&rank<=200;
 const r=valid?projection(f,g,rank,$('ruinsUncapped').checked):{label:'Choose leader level',note:'Enter a whole level from 1 to 200.'};
 const rows=v.enemies.map(m=>enemyResults(m,r.value)),stats=rows.map(x=>x.scaled),baseComplete=rows.some(x=>x.unscaled)&&rows.every((x,i)=>!v.enemies[i]||x.unscaled),basePower=rows.reduce((sum,x)=>sum+(x.unscaled?.power||0),0),complete=stats.some(Boolean)&&stats.every((a,i)=>!v.enemies[i]||a),sum=k=>stats.reduce((a,b)=>a+(b?.[k]||0),0);
 const buffs=v.modifiers.Team2PassiveBuffs||[],bulk=[...new Set(v.enemies.filter(Boolean).map(m=>model.bulk(db.Monster[m.ModelType])).filter(x=>x>1))].sort((a,b)=>a-b);
 return `<section class="rVariant"><div class="rFormationHeader"><div><h3>${total>1?'Configuration '+(i+1)+' · ':''}${h(bossNames[v.boss]||v.boss)}</h3><small class="hint">${v.enemies.filter(Boolean).length} enemies · ${g.variants.length>1?'Multiple observed leader levels':'Captured lineup'}</small></div><span class="rPill ${r.label==='Observed'?'known':''}">${h(r.label)}</span></div>
 <div class="rStats rDifficulty">${stat('Base power · scalar 1×',baseComplete?n(basePower):'—')}${stat('Expected power · pre-bulk',complete?n(sum('power')):'—')}${stat('Combat stat total · incl. HP bulk',complete?n(sum('combatTotal')):'—')}${stat(r.label+(valid?' · leader '+rank:''),r.value==null?'—':r.label==='Observed'?n(r.value)+'×':'~'+Number(r.value.toPrecision(6)).toLocaleString('en-US',{maximumSignificantDigits:6})+'×')}${stat('Total enemy HP · incl. bulk',complete?n(stats.reduce((a,b)=>a+(b?.stats.HP||0),0)):'—')}</div><p class="hint">${h(r.note)} Power sums six derived stats before boss HP bulk; combat total includes the bonus HP. Base = same level and awakening at scalar 1× (no boss bulk); Scaled = selected leader scalar; Combat = scaled stats with HP bulk. Calculated values, not a captured enemy Power display.</p>
 <div class="rRules"><strong>Encounter rules</strong>${bulk.map(x=>`<span class="rPill rBulk">×${x} Boss Bulk · HP only</span>`).join('')}${buffs.map(b=>`<span class="rPill">${h(b==='SummonedMonsterDeathTrap'?'Summoned monster death trap':b)}</span>`).join('')}${buffs.includes('SummonedMonsterDeathTrap')?'<small class="hint">Death trap effect not fully recovered.</small>':''}</div><div class="rFormation">${v.enemies.map((m,i)=>enemy(m,i,stats[i],rows[i].unscaled)).join('')}</div></section>`;
}
function cycleResearch(f){
  if(!f.variants.length)return '';
  const related=[-80,-40,40,80].map(offset=>({offset,f:cat.floors[f.floor+offset-1]})).filter(x=>x.f?.variants.length);
  if(!related.length)return '';
  return `<h3>40-floor cycle comparison</h3><p class="hint">Observed comparisons only; no fixed 40-floor sequence has been established.</p>${related.map(x=>`<p>Floor ${x.f.floor} (${x.offset>0?'+':''}${x.offset}): ${h(summary(x.f))}</p>`).join('')}`;
}
function observation(o,i,v){return `<details class="rAttempt" ${i===0?'open':''}><summary>${h(o.result)} · ${h(o.source)}</summary><p class="hint">Completed floor ${o.completedFloor} · ${o.leaderRank!=null?`Leader level ${o.leaderRank} · `:''}game ${h(o.gameVersion)}</p><h4>Floor-clear payout</h4>${rewardLines(o.clearReward?[o.clearReward]:[])}<h4>Observed dungeon payouts</h4>${rewardLines(o.dungeonRewards)}${o.chestVisuals?`<p class="hint">Visual records: ${h(o.chestVisuals.map(chestLabel).join(', '))} · ${o.dungeonRewards?.length??0} payout records</p>`:''}${o.enemySurvivors?.length?`<details><summary>Observed enemy survivor stats</summary>${o.enemySurvivors.map(m=>survivorStats(m,v)).join('')}</details>`:''}</details>`;}
function detail(){const f=cat.floors[selected-1],groups=combatGroups(f);hideTip();$('ruinsLeaderControl').hidden=!groups.length;$('ruinsCapturedRank').disabled=!groups.some(g=>g.samples.length);const cr=capturedRank(f);$('ruinsCapturedRank').textContent=cr==null?'Use captured level':'Use captured level '+cr;
const captureOpen=renderedFloor===selected&&$('ruinsDetail').querySelector('#ruinsCaptureEvidence')?.open;renderedFloor=selected;
const themes=[...new Set(f.variants.map(v=>v.battleBackground||v.background).filter(Boolean))],theme=themes[0],themeClass=({Battle_Cave:'cave',Gold:'gold',Diamond:'diamond',Rainbow:'rainbow'})[theme]||'unknown';
const bg=window.ParanoizeRuinsArt?.layers?.[theme==='Battle_Cave'?'Normal':theme];
let html=`<div class="rHero ${themeClass}" ${bg?'style="background-image:linear-gradient(90deg,#0a1324e8,#0a132470),url(&quot;'+h(bg['1'])+'&quot;),url(&quot;'+h(bg.backwall)+'&quot;);background-size:cover,cover,auto;background-position:center"':''}><div class="rTop"><div><h2>Floor ${f.floor}</h2><p>${h(summary(f))}</p></div><span class="rPill ${f.variants.length?'known':''}">${f.tutorial?'Tutorial':onlyDefeats(f)?'Attempt captured':f.variants.length?'Captured':'Unknown encounter'}</span></div><div class="rThemeNote">${themes.length?h(themes.join(' / '))+(bg?(theme==='Battle_Cave'?' · normal dungeon artwork; battle scene not rendered':' · original dungeon art layers (static preview)'):' · theme preview; original scene unavailable'):'Background not supplied'}</div></div>`;
if(f.tutorial){$('ruinsDetail').innerHTML=html+'<p>This floor is part of the introductory tutorial. No encounter or reward tracking is required.</p>';return;}
if(configs(f)>1)html+='<p class="rWarning">Different encounter configurations were captured. Each distinct lineup is shown separately.</p>';
if(!f.variants.length)html+='<p>No complete battle or treasure response has been captured for this floor. Formation and floor-clear rewards are unknown; no estimates are substituted.</p>';
if(onlyDefeats(f))html+='<p class="hint">Enemy configuration observed in battle; floor-clear reward not captured.</p>';
html+=groups.map((g,i)=>combatView(f,g,i,groups.length)).join('');
const clear=[...new Map(f.observations.filter(o=>o.clearReward).map(o=>[canonical(o.clearReward),o.clearReward])).values()];if(clear.length)html+=`<h3>Observed floor-clear rewards</h3><div class="rChestGrid">${clear.map((p,i)=>`<div class="rChestCard">${clear.length>1?`<h4>Payout option ${i+1}</h4>`:''}${rewardLines([p])}</div>`).join('')}</div><p class="hint">Separate from dungeon chest drops; only observed clear payouts.</p>`;
html+=chestRewards(f);
if(f.previews.length)html+=`<h3>Server preview</h3>${f.previews.map(p=>`<p>${p.enemy?`${h(cname(p.enemy.ModelType))} · ${p.enemy.Xp==null?'XP not supplied':n(p.enemy.Xp)+' XP'}`:'Enemy not supplied'} · recommended rank ${p.NextConquestRecommendedRank??'not supplied'} · platoon limit ${p.NextConquestPlatoonLimit??'not supplied'}<br><small class="hint">${h(p.source)} — single preview, not full lineup</small></p>`).join('')}`;
if(milestones(f).length)html+=`<h3>Campus resident unlock</h3><p>${milestones(f).map(x=>h(bossNames[x.model]||x.model)).join(', ')} unlocks after completing this floor.</p><small class="hint">${h(cat.friendlySource)}</small>`;
let e=exploration(f);if(e)html+=`<h3>Exploration reward tier unlock</h3><p class="hint">Separate exploration system — not a battle payout. ${h(cat.explorationSource)}</p><div class="rExplore">${[['Rank XP',e.RankXp],['Gold',e.Gold],['Dust',e.Dust],['Potential Drink C',e.PotDrinkC],['Chest 1 rate',n(e.Chest1Rate*100)+'%'],['Chest 2 rate',n(e.Chest2Rate*100)+'%'],['Egg ticket rate',n(e.EggPurchaseTicketRate*100)+'%']].map(([k,v])=>stat(k,typeof v==='number'?n(v):v)).join('')}</div>${[1,2,3,4,5].filter(i=>e['Acc'+i]).map(i=>`<div class="rReward"><span>${h(itemname(e['Acc'+i],i<=3?'Accessory':'SubAccessory'))}</span><b>${n(e['ChanceAcc'+i]*100)}%</b></div>`).join('')}`;
for(const o of (cat.explorationObservations||[]).filter(x=>x.tierFloor===f.floor)){
  html+=`<h3>Observed exploration payout</h3><div class="rAttempt"><div class="rStats">${stat('Completed floor',o.completedFloor)}${stat('Payout records',o.payoutCount)}${stat('Leader XP bonus',n(o.xpBonusPercent)+'%')}${stat('Total rank XP',n(o.observedRankXp))}</div><p class="hint">Observed total equals ${n(o.baseRankXpPerRun)} base XP × ${o.payoutCount} payout records × ${n(1+o.xpBonusPercent/100)}. One live batch; not a universal formula validation.</p>${rewardLines(o.payouts)}<p class="hint">${h(o.source)}</p></div>`;
}
if(f.variants.length||f.previews.length||f.progressionEvidence?.length)html+=`<details id="ruinsCaptureEvidence" class="rAttempt rCaptureEvidence" ${captureOpen?'open':''}><summary>Capture information &amp; model validation · ${f.observations.length} observations</summary>${rankResearch(f)}${cycleResearch(f)}<p class="hint">Enemy stat formula checked against 237 captured survivors (2,370 cached base and derived stat values). Original scalar variants and individual attempts remain separate below.</p>${(f.progressionEvidence||[]).map(p=>`<p class="hint">${h(p.note)} <small>${h(p.source)}</small></p>`).join('')}${f.variants.map((v,i)=>`<details class="rAttempt"><summary>Capture configuration ${i+1} · ${h(v.kind==='combat'?bossNames[v.boss]||v.boss:treasureName(v))}${v.kind==='combat'?' · '+n(v.modifiers.Team2FinalBaseStatScalar)+'×':''}</summary><details><summary>Exact captured configuration</summary><pre class="rRaw">${h(JSON.stringify(v,null,2))}</pre></details>${f.observations.filter(o=>o.variant===v.id).map((o,i)=>observation(o,i,v)).join('')}</details>`).join('')}</details>`;
$('ruinsDetail').innerHTML=html;}
const tip=$('ruinsTooltip');let tipOwner=null,tipTimer=null;
function hideTip(){if(tipTimer)clearTimeout(tipTimer);if(tipOwner)tipOwner.removeAttribute('aria-describedby');tipOwner=null;if(tip)tip.hidden=true;}
function bossPreview(id){
 const def=db.Monster[id],ref=window.ParanoizeEncyclopediaData?.abilities||{},intel=window.ParanoizeSkillIntelligence?.skills||{},skills=CR.skillsOf(id);if(!def)return '';
 const ids=[...new Set([...(def.ActiveSkills||[]),...(skills.Active||[]),...(def.PassiveSkills||[]),...(skills.Passive||[]),...(skills.Unique||[])])];
 return '<strong>'+h(cname(id))+'</strong><div>'+h([id,def.Rarity,def.Element].join(' · '))+'</div><div class="previewStats">STR '+n(def.Strength)+' · VIT '+n(def.Vitality)+' · TEN '+n(def.WillPower)+' · INT '+n(def.Intelligence)+'</div><ul class="encyPreviewSkillList">'+ids.map(k=>{const a=ref[k],i=intel[k],lv=def.ActiveSkillLevels?.[k],detail=[a?.type,i?.tu!=null?i.tu+' TU':null,i?.spirit!=null?'Spirit cost '+i.spirit:null,lv!=null?'skill level '+lv:null].filter(Boolean).join(' · ');return '<li><strong>'+h(a?.name||k)+'</strong> <small>'+h(detail)+'</small><span>'+h(i?.description||a?.description||'Effect not recovered.')+'</span>'+(i?.targeting?'<small>'+h(i.targeting)+'</small>':'')+'</li>'}).join('')+'</ul><div class="encyFootnote">Effects and targeting from the bundled encyclopedia configuration; native behavior may vary.</div>';
}
function showTip(el){if(!el||!tip)return;hideTip();tipOwner=el;tipOwner.setAttribute('aria-describedby','ruinsTooltip');tip.innerHTML=bossPreview(el.dataset.ruinsPreview);tip.hidden=false;const rect=el.getBoundingClientRect();tip.style.left=Math.max(8,Math.min(window.innerWidth-tip.offsetWidth-8,rect.right+8+tip.offsetWidth<=window.innerWidth?rect.right+8:rect.left-tip.offsetWidth-8))+'px';tip.style.top=Math.max(8,Math.min(window.innerHeight-tip.offsetHeight-8,rect.top))+'px';}
function delayHide(){clearTimeout(tipTimer);tipTimer=setTimeout(hideTip,180);}
const detailEl=$('ruinsDetail');
detailEl.addEventListener('pointerover',e=>{const el=e.target.closest?.('.rMonster')?.querySelector('[data-ruins-preview]');if(el&&el!==tipOwner)showTip(el);else if(el)clearTimeout(tipTimer);});
detailEl.addEventListener('pointerout',e=>{const card=e.target.closest?.('.rMonster');if(card&&!card.contains(e.relatedTarget))delayHide();});
detailEl.addEventListener('focusin',e=>{const el=e.target.closest?.('[data-ruins-preview]');if(el)showTip(el);});
detailEl.addEventListener('focusout',e=>{if(e.target.closest?.('[data-ruins-preview]'))delayHide();});
detailEl.addEventListener('click',e=>{const el=e.target.closest?.('[data-ruins-preview]');if(el)showTip(el);else hideTip();});
tip?.addEventListener('pointerenter',()=>clearTimeout(tipTimer));tip?.addEventListener('pointerleave',delayHide);
document.addEventListener?.('keydown',e=>{if(e.key==='Escape')hideTip()});window.addEventListener?.('resize',hideTip);document.addEventListener?.('pointerdown',e=>{if(tipOwner&&!tip?.contains(e.target)&&!tipOwner.closest('.rMonster')?.contains(e.target))hideTip()});
function capturedRank(f){const ranks=f.observations.map(o=>o.leaderRank).filter(r=>Number.isInteger(r)&&r>=1&&r<=200);return ranks.length?Math.max(...ranks):null;}
function setRank(v){$('ruinsRank').value=String(v);$('ruinsRankSlider').value=String(v);}
function choose(f){const scroll=$('ruinsList').scrollTop;selected=f;history.replaceState(null,'','#floor-'+f);if(!rankChosen){const rank=capturedRank(cat.floors[f-1]);if(rank!==null)setRank(rank);}list();$('ruinsList').scrollTop=scroll;detail();}
$('ruinsList').addEventListener('click',e=>{const b=e.target.closest('[data-floor]');if(b)choose(Number(b.dataset.floor))});$('ruinsSearch').addEventListener('input',list);$('ruinsFilter').addEventListener('change',list);
$('ruinsRank').addEventListener('input',()=>{const v=Number($('ruinsRank').value);if(Number.isInteger(v)&&v>=1&&v<=200){rankChosen=true;$('ruinsRankSlider').value=String(v);}detail();});
$('ruinsRank').addEventListener('change',()=>{const v=Number($('ruinsRank').value);if(!Number.isInteger(v)||v<1||v>200){setRank(Number($('ruinsRankSlider').value));detail();}});
$('ruinsRankSlider').addEventListener('input',()=>{rankChosen=true;setRank(Number($('ruinsRankSlider').value));detail();});
$('ruinsCapturedRank').addEventListener('click',()=>{const r=capturedRank(cat.floors[selected-1]);if(r!=null){rankChosen=true;setRank(r);detail();}});
$('ruinsUncapped').addEventListener('change',detail);
window.ParanoizeLeaderProfiles?.mount($('ruinsAccountSetup'),{label:'Saved account (optional)',onApply:a=>{rankChosen=true;setRank(a.leader);detail();}});
const initial=Number(location.hash.replace('#floor-',''));choose(Number.isInteger(initial)&&initial>=1&&initial<=cat.maxFloor?initial:known[0]?.floor||1);const active=$('ruinsList').querySelector('[aria-current="true"]');if(active)$('ruinsList').scrollTop=active.offsetTop-$('ruinsList').offsetTop;
})();
