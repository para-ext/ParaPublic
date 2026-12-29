/* Offline upgrade costs, shared between private and public builds. */
((root,factory)=>{const api=factory();if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ParanoizeUpgradeCost=api;})(typeof window!=='undefined'?window:globalThis,()=>{
'use strict';
const validInt=(x,min,max,label)=>{if(!Number.isSafeInteger(x)||x<min||x>max)throw Error(label+' must be between '+min+' and '+max+'.');return x};
const range=(start,end,max,min=1)=>{validInt(start,min,max,'Starting value');validInt(end,start,max,'Target value')};
const result=()=>({totals:{},steps:[],requirements:[],notes:[],estimatedResources:[]});
function add(o,id,amount){if(!Number.isSafeInteger(amount)||amount<0)throw Error('Invalid cost for '+id);if(amount)o[id]=(o[id]||0)+amount}
function push(r,label,cost,requirements=[]){for(const [id,value] of Object.entries(cost))add(r.totals,id,value);r.steps.push({label,cost,requirements});r.requirements.push(...requirements)}
function breakCost(data,rarity,stage){const n=data.limitBreakCosts?.[rarity]?.[stage]?.amount;return validInt(n,1,100000,'Limit Break Fruit')}
function limitBreak(data,rarity,start,end){const cap=data.knownLimitBreakCaps[rarity];range(start,end,cap,0);const r=result();for(let i=start+1;i<=end;i++)push(r,'Limit Break '+i+' (Lv '+i*25+' → '+((i+1)*25)+' cap)',{LimBreakFruit:breakCost(data,rarity,i)});return r;}
function character(data,rarity,start,end,currentLB){
 const cap=data.knownLimitBreakCaps[rarity];range(start,end,Math.min(data.characterXp.length,25*(cap+1)));
 const minLB=l=>Math.max(0,Math.ceil(l/25)-1);validInt(currentLB,minLB(start),cap,'Current limit break');
 const xpPerFruit=validInt(data.characterXpPerFruit,1,Number.MAX_SAFE_INTEGER,'XP per EXP Fruit'),r=result();
 for(let l=start+1;l<=end;l++){const cost={ExpSeed:Math.ceil((data.characterXp[l-1]-data.characterXp[l-2])/xpPerFruit)};
 if(minLB(l)>currentLB&&minLB(l)>minLB(l-1))cost.LimBreakFruit=breakCost(data,rarity,minLB(l));
 push(r,'Lv '+(l-1)+' → '+l,cost);}
 r.currentLimitBreak=currentLB;r.targetLimitBreak=Math.max(minLB(end),currentLB);r.notes.push('Assumes the character starts with zero partial XP toward the next level. Already completed limit breaks are excluded.');return r;
}
const gear=k=>['PostCard','Accessory','SubAccessory'].includes(k);
function itemDef(db,kind,id){const def=db[kind]?.[id];if(!def||!gear(kind))throw Error('Select a memory or equipment item.');if(kind!=='PostCard'&&(Number(def.Rarity)<9||db.BattleStatPresets.EquipablePresets[def.PresetTrack]?.[0]?.Level!==100||db.BattleStatPresets.EquipablePresets[def.PresetTrack]?.length<2))throw Error('Only Rare or higher equipment starting at Lv.100 can be upgraded.');return def;}
const recipeFamily=(kind,def)=>kind==='PostCard'?def.Element:def.Type;
function equipment(db,kind,id,start,end,leader){
 const def=itemDef(db,kind,id),rows=db.BattleStatPresets.EquipablePresets[def.PresetTrack];if(!rows?.length)throw Error('No progression track.');
 range(start,end,rows.length-1,0);validInt(leader,1,200,'Leader level');
 if(rows[end].Level>Math.min(200,leader+10)&&end>start)throw Error('Target exceeds the Leader Level + 10 equipment cap.');
 const r=result();
 for(let i=start+1;i<=end;i++){const row=rows[i],prev=rows[i-1],cost={},req=[];
  for(const k of ['Gold','MaestroBrush','RarePeculiarDust','DragonEvoOrb','DivineEvoOrb'])if(Object.hasOwn(row,k))add(cost,k,row[k]);
  if(row.UpgradeTicketCount)add(cost,row.UpgradeTicket,row.UpgradeTicketCount);
  if(row.Level>=105&&row.Level>prev.Level&&row.Evolution===prev.Evolution){const fam=recipeFamily(kind,def);if(fam)add(cost,'Recipe'+fam+row.Level,1);else req.push({label:'Matching keystone type unknown',amount:null})}
  const change=row.Level===prev.Level&&row.Evolution!==prev.Evolution;
  if(change&&kind!=='PostCard')req.push({label:'Same-rarity set transition from reference table; verify availability in game',amount:null});
  if(!Object.keys(cost).length&&row.Level>prev.Level)req.push({label:'No positive cost fields for this milestone',amount:null});
  push(r,change?'Lv '+row.Level+' · '+prev.Set+' → '+row.Set:'Lv '+prev.Level+' → '+row.Level,cost,req)
 }
 r.notes.push('Costs are destination-row materials; the initial acquisition row is excluded. Ordinary steps above Lv.100 include the matching keystone.');
 if(kind==='PostCard')r.notes.push('Memory evolution uses same-level transitions listed in the data. Transition eligibility is not fully verified.');
 else {r.notes.push('Equipment rarity never changes in this planner. A same-level Dragon → Divine set transition exists in the SSR reference; its availability is not confirmed.');}
 return r;
}
function awakening(db,kind,id,start,end){
 if(!['Monster','PostCard'].includes(kind)||!db[kind]?.[id])throw Error('Select a character or memory.');
 range(start,end,4,0);const r=result();for(let i=start+1;i<=end;i++)push(r,'Awakening '+(i-1)+' → '+i,{['copy:'+kind+':'+id]:1});r.notes.push('One additional matching copy per awakening; ownership of the original is assumed.');if(kind==='PostCard')r.notes.push('Memory awakening uses the matching-copy estimate; alternative costs and restrictions are not independently verified.');return r;
}
const halfEven=n=>{const a=Math.floor(n);return n-a===0.5?a+(a%2):Math.round(n)};
function enhancement(db,data,kind,id,mode,start,end,leader=200,trackIndex){
 const def=itemDef(db,kind,id);validInt(leader,1,200,'Leader level');
 const rows=db.BattleStatPresets.EquipablePresets[def.PresetTrack];
 if(kind!=='PostCard'&&(!rows?.some(row=>row.Level>=100)||(trackIndex!=null&&!(rows[trackIndex]?.Level>=100))))throw Error('Special upgrades require equipment at Lv.100 or above.');
 if(!['rank','resolve','aura'].includes(mode))throw Error('Unsupported category');
 range(start,end,mode==='rank'?leader:40,mode==='rank'?1:0);
 const r=result(),table=mode==='rank'?data.rankCosts:mode==='resolve'?data.resolveCosts:data.auraCosts;
 const scalar=mode==='rank'&&kind==='SubAccessory'?0.5:1;
 for(let i=start;i<end;i++){const cost={};for(const [k,v] of Object.entries(table))add(cost,k,halfEven(v[mode==='rank'?i-1:i]*scalar));push(r,(mode==='rank'?'Rank ':mode==='resolve'?'Resolve Lv ':'Aura Lv ')+i+' → '+(i+1),cost)}
 if(mode==='rank')r.notes.push('Rank 1 is the baseline. Upgrade Rank is capped by Leader Level. Armor and shield use half price per resource per step.');
 
 return r;
}
const F=Math.fround,mul=(a,b)=>F(F(a)*F(b)),sum=(a,b)=>F(F(a)+F(b));
function maxPotential(db,id,leader){validInt(leader,1,200,'Leader level');const d=db.Monster[id];if(!d)throw Error('Unknown character');const s=['Strength','Vitality','WillPower','Intelligence'].reduce((n,k)=>n+Number(d[k]),0);return Math.trunc(sum(mul(s,30),mul(mul(s,Math.max(0,leader-60)),1.3)))}
function potentialGain(current,max,tonic){
 const p=F(F(current)/F(max)),le=t=>p<=F(t),lt=t=>p<F(t),linear=(a,b)=>Math.trunc(sum(a,mul(b,p)));
 switch(tonic){
 case 'C':return lt(.15)?30:le(.18)?linear(100,-466.67):le(.2)?linear(61,-250):le(.27)?Math.trunc(36.71-128.57*p):le(.31)?Math.trunc(8.75+mul(-25,p)):le(.35)?1:0;
 case 'B':return lt(.25)?48:le(.35)?linear(68,-80):le(.43)?linear(145,-300):le(.6)?linear(34,-40):10;
 case 'A':return lt(.6)?80:le(.7)?linear(380,-500):30;
 case 'S':return 140;
 default:throw Error('Unknown training method')
 }
}
// Strategy thresholds are expressed as proportions of the current leader-level cap.
const potentialPolicies={
 mixed:{name:'Full-value-first',description:'Green below 15%, Blue below 25%, then Red.',switches:[[.15,'C'],[.25,'B'],[1,'A']]},
 balanced:{name:'Balanced — main carry',description:'Green to 21%, Blue to 48% (midpoint of the 45–50% guide range), then Red. Recommended target: 60%.',switches:[[.21,'C'],[.48,'B'],[1,'A']]},
 secondary:{name:'Balanced — secondary',description:'Green to 21%, Blue to 25%; no Red. Hold at 15% if resources are scarce. Stops at 25%.',switches:[[.21,'C'],[.25,'B']]},
 hypercarry:{name:'Hypercarry',description:'Green to 21%, Blue to 55%, then Red. Recommended target: 65–70%.',switches:[[.21,'C'],[.55,'B'],[1,'A']]},
 blueSaver:{name:'Hypercarry — conserve Red',description:'Green to 21%, Blue to 60%, then Red. Higher Blue usage when Red is scarce.',switches:[[.21,'C'],[.60,'B'],[1,'A']]}
};
function potentialTonic(current,max,method='mixed'){
 if(['C','B','A','S'].includes(method))return method;
 if(!Object.hasOwn(potentialPolicies,method))throw Error('Invalid training method');
 return potentialPolicies[method].switches.find(([threshold])=>current/max<threshold)?.[1]||null;
}
function potential(db,data,id,leader,start,end,method='mixed'){
 const max=maxPotential(db,id,leader);range(start,end,max,0);potentialTonic(start,max,method);
 const r=result();let cur=start,group=null,attempts=0;const analyticsSteps=[]; let bucket=null; const interval=Math.max(1,Math.ceil((end-start)/60));
 function flush(){if(group){push(r,group.tonic+' training · '+group.from.toLocaleString('en-US')+' → '+cur.toLocaleString('en-US')+' ('+group.count.toLocaleString('en-US')+' attempts)',group.cost);group=null}}
 while(cur<end){const t=potentialTonic(cur,max,method);if(!t)break;
  const n=potentialGain(cur,max,t);if(n<=0)break;
  if(!group||group.tonic!==t){flush();group={tonic:t,from:cur,count:0,cost:{}}}
  group.count++;attempts++;for(const [k,v] of Object.entries(data.potentialTrainingCosts[t]))add(group.cost,k,v);
  if(!bucket)bucket={from:cur,cost:{}};
  for(const [k,v] of Object.entries(data.potentialTrainingCosts[t]))add(bucket.cost,k,v);
  cur=Math.min(max,cur+n);
  bucket.to=cur; if(cur-bucket.from>=interval||cur>=end){bucket.label=bucket.from.toLocaleString('en-US')+' → '+cur.toLocaleString('en-US');analyticsSteps.push(bucket);bucket=null;}
 }
 if(bucket){bucket.label=bucket.from.toLocaleString('en-US')+' → '+cur.toLocaleString('en-US');analyticsSteps.push(bucket);}
 flush();r.analyticsSteps=analyticsSteps;r.potential={maximum:max,start,target:end,achieved:cur,attempts,method,leader,complete:cur>=end};
 r.estimatedResources=Object.keys(r.totals);r.notes.push('Potential gains diminish with current Potential / maximum Potential. Costs simulate one attempt at a time; batch rounding and final cap are not independently verified. Totals use whole attempts, so the achieved value can exceed the target.');
 if(Object.hasOwn(potentialPolicies,method))r.notes.push(potentialPolicies[method].name+': '+potentialPolicies[method].description+' This is a fixed switching policy for one character, not an inventory optimizer.');
 if(cur<end)r.notes.push('This training method cannot reach the selected target. Only the reachable portion is included.');
 return r;
}
function spirit(db,data,id,start,end){const def=db.Spirit[id],preset=db.BattleStatPresets.SpiritItemPresets[def?.Rarity],track=data.spiritXp['spirit'+preset?.LevelTrack];if(!track)throw Error('No accessory XP track.');range(start,end,track.length);const r=result();for(let l=start+1;l<=end;l++)push(r,'Lv '+(l-1)+' → '+l,{AccessoryXP:track[l-1]-track[l-2]});r.notes.push('Level 1 fodder yields are recovered. Trained fodder and overflow handling remain unverified.');return r;}
function fusionPlan(data,xp,observed={}){validInt(xp,0,Number.MAX_SAFE_INTEGER,'Required XP');return Object.entries(data.fusionYields).map(([tier,n])=>{const yieldXP=observed[tier]??n;validInt(yieldXP,1,Number.MAX_SAFE_INTEGER,'Fodder XP');return {tier,yieldXP,copies:Math.ceil(xp/yieldXP),overridden:observed[tier]!=null}})}
function rune(db,data,id,start,end,method='base'){
 const def=db.Gem?.[id];if(!def)throw Error('Unknown rune');const levels=Object.values(db.Gem).filter(x=>x.FamilyName===def.FamilyName).map(x=>x.Level);range(start,end,Math.min(15,Math.max(...levels)));
 if(!['base','equal'].includes(method))throw Error('Invalid rune plan');
 const r=result(),g=data.runeGrossCosts;
 for(let l=start+1;l<=end;l++){const cost={};for(const [k,v] of Object.entries(g))add(cost,k,v[l-1]-(method==='equal'?2:1)*v[l-2]);add(cost,method==='equal'?'MatchingRune':'RuneBaseEquivalents',method==='equal'?1:2**(l-2));push(r,'Lv '+(l-1)+' → '+l,cost)}
 r.rune={method,additionalBaseEquivalents:2**(end-1)-2**(start-1),matchingLevels:method==='equal'?Array.from({length:end-start},(_,i)=>start+i):[]};
 r.estimatedResources=['Gold','FStones'];r.notes.push('Rune costs are provisional: computed from recovered gross merge tables minus the credit for existing runes. Universal tickets, mixed-level inventory, and actual charged currencies have not been validated.');
 r.notes.push(method==='base'?'Assumes every additional rune is Lv.1; includes crafting currency for those inputs.':'Assumes a ready-made matching rune at each level; excludes the earlier crafting cost of those owned inputs.');
 return r;
}
function connection(db,definition,owned={}){const r=result();if(!definition?.members?.length)throw Error('No member list for this connection.');
 for(const id of [...new Set(definition.members)]){if(!db.Monster[id]){r.requirements.push({label:'A required character is not available in the reference',amount:null});continue;}const have=validInt(owned[id]??0,0,5,'Owned copies');push(r,'Character copies · '+(5-have)+' needed',{['copy:Monster:'+id]:5-have});}
 r.notes.push('Connection activation requires five copies per listed card (original plus four awakenings). Enter your existing copies, including those already consumed in awakening. No extra currency is charged.');
 return r;
}
return {character,equipment,spirit,limitBreak,enhancement,rune,fusionPlan,awakening,maxPotential,potentialGain,potentialTonic,potentialPolicies,potential,connection};
});
