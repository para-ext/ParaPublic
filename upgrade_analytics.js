/* Native upgrade effects and exact cost aggregation; no saved build required. */
((root,factory)=>{const api=factory();if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ParanoizeUpgradeAnalytics=api;})(typeof window!=='undefined'?window:globalThis,()=>{
'use strict';
const statNames={Strength:'STR',Vitality:'VIT',WillPower:'TEN',Intelligence:'INT',HP:'HP',Atk:'ATK',PAtk:'P ATK',PDef:'P DEF',MAtk:'S ATK',MDef:'S DEF'};
const base=['Strength','Vitality','WillPower','Intelligence'],derived=['HP','Atk','PAtk','PDef','MAtk','MDef'];
const pct=(v,max)=>max>0?v/max*100:0,raw=(v,max)=>Math.round(Math.min(100,Math.max(0,Number(v)||0))*max/100);
function group(title,unit,values,stack=false,note=''){return {title,unit,values,stack,note}}
function characterSnapshot(db,E,id,leader,level,lb,awakening=0){
 const r=E.core(db,{monsterId:id,leader,level,limitBreak:lb,awakening,potential:0,memory:{},main:{},subs:[{},{}],spirits:[],research:{}});
 return [group('Base attributes','stat points',Object.fromEntries(base.map(k=>[statNames[k],Math.ceil(r.base[k])])),true),group('Power contributions — unequipped','power',Object.fromEntries(derived.map(k=>[statNames[k],r.derived[k]])),true,'Power is the sum of these six derived stats in the existing formula. No equipment, potential, campus or connection bonuses.')];
}
function effects(db,E,{kind,id,mode,leader,start,currentLB=0,connection},v){
 const d=db[kind]?.[id],p=db.BattleStatPresets;
 if(kind==='Monster'){
  if(mode==='potential')return [group('Potential gained','potential points',{Potential:v}),group('Potential ceiling filled','percentage points',{'Ceiling filled':pct(v,E.maxPotential(db,leader,id))})];
  if(mode==='awakening')return [group('Character derived-stat multiplier','percentage points',{'Awakening bonus':v*(d.Rarity==='SSR'?50:10)},false,'Additional multiplier from awakening; SSR starts with its separate innate bonus.')];
  if(mode==='break')return [group('Character level cap','levels',{'Level cap':25*(v+1)}),group('Base attributes','stat points',Object.fromEntries(base.map(k=>[statNames[k],18*leader*v])),true,'Limit Break adds 18 × Leader Level per break to each base attribute.'),group('Derived-stat multiplier','percentage points',{'Limit Break bonus':16*v})];
  return characterSnapshot(db,E,id,leader,v,Math.max(currentLB,Math.ceil(v/25)-1));
 }
 if(kind==='Gem'){const g=Object.entries(db.Gem).find(([k,x])=>x.FamilyName===d.FamilyName&&x.Level===v),x=p.GemPresets[g?.[0]];return x?[group('Rune stat','stat points',{[statNames[x.Stat]||x.Stat]:x.Amount})]:[];}
 if(kind==='Spirit'){const a=p.SpiritItemPresets[d.Rarity],s=p.SpiritItemScalars[a.LevelTrack][v];return [group('Accessory flat stat','stat points',{[statNames[d.Stat]||d.Stat]:Math.fround(Math.fround(a.BaseStatAmount)*Math.fround(s))}),group('Accessory percentage buff','percentage points',{[statNames[d.Stat]||d.Stat]:a.PercentStatAmount*100},false,'Percentage buff is fixed by accessory tier, not increased by leveling.')];}
 if(kind==='Connection'){return ['fixed','rankScaled','percent'].map(type=>group(type==='fixed'?'Fixed stat reward':type==='rankScaled'?'Leader-scaled reward coefficient':'Percentage buff',type==='percent'?'percentage points':type==='rankScaled'?'stat points per leader level':'stat points',Object.fromEntries([...new Set((connection?.rewards||[]).filter(r=>r.type===type).map(r=>r.stat))].map(k=>[statNames[k]||k,v*(connection.rewards.filter(r=>r.type===type&&r.stat===k).reduce((n,r)=>n+r.amount,0))])),type==='fixed', 'Reward is unlocked only when the entire connection is activated.')).filter(g=>Object.keys(g.values).length);}
 if(mode==='resolve'||mode==='aura'){const mapping=E.equipmentProgressionStats(db,kind,{id}),stat=mapping[mode==='resolve'?'history':'arcane'];return [group(mode==='resolve'?'Resolve bonus':'Aura bonus','percentage points',{[statNames[stat]||stat]:v*(mode==='resolve'&&kind!=='SubAccessory'?.75:1.5)})];}
 if(mode==='rank'){const r=p.EquipablePresets[d.PresetTrack][0],sub=kind==='SubAccessory',keys=sub?(d.Type==='Armr'?['PAtk','PDef']:['MAtk','MDef']):['HP','Atk'],scalar=db.Peculiarity[v-1];return [group('Rank-scaled flat stats','stat points',Object.fromEntries(keys.map(k=>[statNames[k],Math.fround(Math.fround(sub?r.StatTwo:r.StatOne)*Math.fround(scalar))*(sub?1:.5)])),true,'Illustration at starting equipment level '+r.Level+'; actual flat gain scales with item level.'),group('Upgrade Rank multiplier','× multiplier',{'Rank multiplier':scalar},false,'Multiplier on the rank-scaled flat stats only.')];}
 if(mode==='awakening')return [group('Linked memory base-stat multiplier','percentage points',{'Link base multiplier':100*Math.pow(1.1,v)},false,'Applies only to the linked character.'),group('Linked memory percentage multiplier','percentage points',{'Link boost multiplier':100*(v+1)},false,'Multiplies the memory’s level-dependent Link Boost; applies only to the linked character.')];
 const r=p.EquipablePresets[d.PresetTrack][v],isSub=kind==='SubAccessory',keys=isSub?(d.Type==='Armr'?['PAtk','PDef']:['MAtk','MDef']):['HP','Atk'];
 const out=[group('Equipment base attributes','stat points',Object.fromEntries(base.map(k=>[statNames[k],r.BaseStat||0])),true),group('Equipment flat derived stats','stat points',Object.fromEntries(keys.map(k=>[statNames[k],isSub?r.StatTwo:r.StatOne*.5])),true,'Rank 1 baseline; excludes set bonuses and character multipliers.')];
 if(kind==='PostCard')out.push(group('Linked base stats','stat points per leader level',{'Each base attribute':r.LinkBaseStat||0},false,'Applies to the linked character at awakening 0.'),group('Memory percentage buffs','percentage points',{'Link Boost':100*(r.LinkBoost||0),'Extra HP / ATK Boost':100*(r.ExtraBoost||0)},true,'Link Boost applies only to the linked character; Extra Boost applies to HP and ATK.'));
 return out;
}
function timeline(db,E,ctx,result){
 const {mode,start,end}=ctx;
 if(mode==='connection'){return {rows:result.steps.map((s,i)=>({label:'Member '+(i+1),cost:s.cost})),groups:effects(db,E,ctx,1).map(g=>({...g,activation:true})),note:'Costs by required member; rewards apply once the connection is activated.'};}
 const source=mode==='potential'?result.analyticsSteps||[]:result.steps.map((s,i)=>({label:s.label,from:start+i,to:start+i+1,cost:s.cost}));
 const gearTrack=['PostCard','Accessory','SubAccessory'].includes(ctx.kind)&&mode==='level'?db.BattleStatPresets.EquipablePresets[db[ctx.kind][ctx.id].PresetTrack]:null;
 const rows=source.map(s=>({...s,evolution:!!gearTrack&&gearTrack[s.from].Level===gearTrack[s.to].Level,label:gearTrack?String(gearTrack[s.to].Level)+(gearTrack[s.from].Level===gearTrack[s.to].Level?'†':''):mode==='awakening'?'★ '+s.to:mode==='potential'?s.label:String(s.to),before:effects(db,E,ctx,s.from),after:effects(db,E,ctx,s.to)}));
 return {rows,groups:rows[0]?.after||effects(db,E,ctx,start),note:mode==='potential'?'Potential bars group consecutive whole training attempts into approximately 60 intervals. Each interval reports exact simulated costs and gains; final attempt may overshoot.':''};
}
function series(t,mode,groupIndex=null,interval=1){
 const cumulative=mode==='cumulative',isCost=groupIndex===null,all=t.rows;
 const keys=isCost?[...new Set(all.flatMap(r=>Object.keys(r.cost)))]:Object.keys(t.groups[groupIndex]?.values||{});
 const running=Object.fromEntries(keys.map(k=>[k,0])),points=[];
 let bucket=[];
 for(const r of all){
  bucket.push(r);
  if(interval>1&&r.to%interval!==0&&r!==all.at(-1))continue;
  const values=Object.fromEntries(keys.map(k=>[k,bucket.reduce((n,x)=>n+(isCost?(x.cost[k]||0):((x.after[groupIndex]?.values[k]||0)-(x.before[groupIndex]?.values[k]||0))),0)]));
  for(const k of keys)running[k]+=values[k];
  points.push({label:r.label,values:cumulative?{...running}:values});bucket=[];
 }
 return points;
}
function leaderSamples(interval=5){return [...new Set([1,...Array.from({length:Math.floor(200/interval)},(_,i)=>(i+1)*interval),200])];}
function connectionCurves(connection,interval=5){
 const rewards=connection?.rewards||[],flat=rewards.filter(r=>r.type==='fixed'||r.type==='rankScaled'),percent=rewards.filter(r=>r.type==='percent');
 return [{title:'Connection flat stat bonuses',unit:'stat points',rewards:flat},{title:'Connection percentage buffs',unit:'percentage points',rewards:percent}].filter(g=>g.rewards.length).map(g=>{
  const keys=[...new Set(g.rewards.map(r=>statNames[r.stat]||r.stat))];
  return {title:g.title,unit:g.unit,keys,points:leaderSamples(interval).map(l=>({label:String(l),x:l,values:Object.fromEntries(keys.map(k=>[k,g.rewards.filter(r=>(statNames[r.stat]||r.stat)===k).reduce((n,r)=>n+r.amount*(r.type==='rankScaled'?l:1),0)]))}))};
 });
}

// Split the 25→26 transition in game order: break at Lv25, then train to Lv26.
// All gains add back to the existing unequipped endpoint difference, including rounding.
function characterBreakdown(db,E,ctx,result,interval=5){
 const {id,leader,start,currentLB=0}=ctx;
 const snapshot=(level,lb)=>characterSnapshot(db,E,id,leader,level,lb);
 const xp=[],breaks=[];let lb=currentLB;
 for(const [i,step] of result.steps.entries()){
  const from=start+i,to=from+1,before=snapshot(from,lb);
  let afterBreak=before;
  if(step.cost.LimBreakFruit){
   lb++;afterBreak=snapshot(from,lb);
   breaks.push({label:String(from),from,to:from,cost:{LimBreakFruit:step.cost.LimBreakFruit},before,after:afterBreak});
  }
  xp.push({label:'Lv '+from+' → '+to,from,to,cost:{ExpSeed:step.cost.ExpSeed||0},before:afterBreak,after:snapshot(to,lb)});
 }
 const grouped=[];let bucket=null;
 for(const r of xp){
  if(!bucket)bucket={...r,cost:{...r.cost}};
  else{bucket.to=r.to;bucket.after=r.after;bucket.cost.ExpSeed+=r.cost.ExpSeed;}
  if(r.to%interval===0||r===xp.at(-1)){bucket.label=String(bucket.to);grouped.push(bucket);bucket=null;}
 }
 const groups=snapshot(start,currentLB);
 // Endpoint subtraction within a bucket would incorrectly include interleaved breaks.
 // Instead sum each XP-only transition explicitly.
 let previous=start;
 for(const g of grouped){
  const members=xp.filter(r=>r.from>=previous&&r.to<=g.to);
  g.before=groups.map(x=>({...x,values:Object.fromEntries(Object.keys(x.values).map(k=>[k,0]))}));
  g.after=groups.map((x,j)=>({...x,values:Object.fromEntries(Object.keys(x.values).map(k=>[k,members.reduce((n,r)=>n+r.after[j].values[k]-r.before[j].values[k],0)]))}));
  previous=g.to;
 }
 return {xp:{rows:grouped,groups},breaks:{rows:breaks,groups}};
}
function potentialCurves(db,api,ctx,interval=5,leaderInterval=1){
 const max=api.maxPotential(db,ctx.id,ctx.leader);
 const tonics=['C','B','A'],label=t=>t==='S'?'S-tier training': 'Potential Tonic '+t;
 const method=ctx.method||'mixed',policyTonics=method==='S'?['S']:['C','B','A'];
 // Exact piecewise formula boundaries versus advice / useful yield reference points.
 const marker=(x,kind='break',note='')=>({x,label:x+'%',kind,note});
 const markers={
 C:[marker(15,'break','Full-value ends'),marker(18),marker(20),marker(21,'guide','Recommended switch'),marker(27),marker(30,'guide','About 1 point'),marker(31),marker(35,'break','Last usable threshold')],
 B:[marker(25,'break','Full-value ends'),marker(35),marker(43),marker(48,'guide','Balanced switch'),marker(50,'guide','Guide range'),marker(55,'guide','Hypercarry switch'),marker(60,'break','Low-yield plateau')],
 A:[marker(60,'break','Full-value ends'),marker(65,'guide','Hypercarry target'),marker(68,'guide','Half value'),marker(70,'break','Low-yield plateau')]
 };
 const efficiency=tonics.map(t=>({name:label(t),markers:markers[t].map(m=>({...m,note:[m.note,'+'+api.potentialGain(Math.round(max*m.x/100),max,t)+' points at this threshold'].filter(Boolean).join(' · ')})),points:Array.from({length:201},(_,i)=>{
  const p=i/2,v=Math.min(max,Math.round(max*p/100));
  return {label:p+'%',x:p,values:{[label(t)]:api.potentialGain(v,max,t)}};
 })}));
 const cap=[...new Set([...leaderSamples(leaderInterval),60,95,120])].sort((a,b)=>a-b).map(l=>({label:String(l),x:l,values:{'Potential cap':api.maxPotential(db,ctx.id,l)}}));
 const buckets=new Map();let cur=ctx.start,attempts=0;
 while(cur<ctx.end){
  const t=api.potentialTonic(cur,max,method);if(!t)break;const gain=api.potentialGain(cur,max,t);
  if(gain<=0)break;
  const index=Math.min(Math.ceil(100/interval)-1,Math.floor(cur/max*100/interval));
  if(!buckets.has(index))buckets.set(index,{label:Math.min((index+1)*interval,ctx.end/max*100).toFixed(1).replace(/\.0$/,'')+'%',values:Object.fromEntries(policyTonics.map(t=>[label(t),0]))});
  buckets.get(index).values[label(t)]++;attempts++;cur=Math.min(max,cur+gain);
 }
 return {efficiency,cap,capMarkers:[{x:60,label:'60',kind:'break',note:'Cap starts growing after level 60'},{x:95,label:'95',kind:'guide',note:'Begin raising main carry target'},{x:120,label:'120',kind:'guide',note:'Main carry target 50–60%'}],policy:[...buckets.values()],policyKeys:policyTonics.map(label),method,max,attempts,achieved:cur};
}

// Combine denomination-equivalent keystones for legible charts, preserving the exact
// level-specific recipe identities in the original cost result and step breakdown.
function gearResources(t,mode,kind='PostCard'){
 const keys=[...new Set(t.rows.flatMap(r=>Object.keys(r.cost)))];
 const regular=kind==='PostCard'?['Gold','MaestroBrush','RarePeculiarDust']:['Gold',...keys.filter(k=>/^Hammer(?:R|SR|SSR)$/.test(k)),...['RarePeculiarDust','MaestroBrush'].filter(k=>keys.includes(k))];
 const specialKey=k=>/^Recipe.*\d+$/.test(k)?k.replace(/\d+$/,''):k;
 const specialKeys=[...new Set(keys.filter(k=>!regular.includes(k)).map(specialKey))].sort((a,b)=>{const order=k=>k==='DragonEvoOrb'?0:k==='DivineEvoOrb'?2:1;return order(a)-order(b)||a.localeCompare(b)});
 // Hide same-level evolution markers from normal materials only if that material has no cost there.
 // Ordinary 105–200 upgrades remain, including their real costs.
 return [...regular.map(k=>({title:k,keys:[k],points:series({...t,rows:t.rows.filter(r=>!r.evolution||r.cost[k]>0)},mode).map(p=>({label:p.label,values:{[k]:p.values[k]||0}}))})),{title:'Special Resources',keys:specialKeys,points:series(t,mode).map(p=>{const values=Object.fromEntries(specialKeys.map(k=>[k,0]));for(const [k,n] of Object.entries(p.values))if(!regular.includes(k))values[specialKey(k)]+=n;return {label:p.label,values}})}];
}
const memoryResources=(t,mode)=>gearResources(t,mode,'PostCard');
return {pct,raw,effects,timeline,series,characterBreakdown,potentialCurves,memoryResources,gearResources,connectionCurves,leaderSamples};
});
