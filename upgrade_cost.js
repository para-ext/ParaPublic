/* Offline upgrade-cost reference; no account, server or save writes. */
((root,factory)=>{const api=factory();if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ParanoizeUpgradeCost=api;})(typeof window!=='undefined'?window:globalThis,()=>{
'use strict';
const validInt=(x,min,max,label)=>{if(!Number.isSafeInteger(x)||x<min||x>max)throw Error(label+' must be between '+min+' and '+max+'.');return x};
function range(start,end,max){validInt(start,1,max,'Starting level');validInt(end,start,max,'Target level')}
const result=()=>({totals:{},steps:[],requirements:[],notes:[]});
function add(o,id,amount){if(!Number.isSafeInteger(amount)||amount<0)throw Error('Invalid cost for '+id);if(amount)o[id]=(o[id]||0)+amount}
function push(r,label,cost,requirements=[]){for(const [id,value] of Object.entries(cost))add(r.totals,id,value);r.steps.push({label,cost,requirements});r.requirements.push(...requirements)}
function character(data,rarity,start,end,currentLB){
 const cap=data.knownLimitBreakCaps[rarity];if(cap===undefined)throw Error('Unsupported rarity.');
 range(start,end,Math.min(data.characterXp.length,25*(cap+1)));
 const minLB=l=>Math.max(0,Math.ceil(l/25)-1),required=minLB(end);
 validInt(currentLB,minLB(start),cap,'Current limit break');
 // The supplied in-game examples match the threshold deltas rounded to K.
 // The resource conversion is still an estimate, not a verified debit.
 const xpPerFruit=validInt(data.characterXpPerFruit,1,Number.MAX_SAFE_INTEGER,'XP per EXP Fruit');
 const r=result();r.estimatedResources=['ExpSeed'];r.characterXpPerFruit=xpPerFruit;
 for(let l=start+1;l<=end;l++){
  let req=[];if(minLB(l)>currentLB) {if(minLB(l)>minLB(l-1))req=[{id:'LimBreakFruit',label:'Limit break '+minLB(l),amount:null}];}
  push(r,'Lv '+(l-1)+' → '+l,{ExpSeed:Math.ceil((data.characterXp[l-1]-data.characterXp[l-2])/xpPerFruit)},req)
 }
 r.currentLimitBreak=currentLB;r.targetLimitBreak=Math.max(required,currentLB);
 r.notes.push('EXP Fruit (XP apples) is estimated from recovered cumulative XP thresholds, assuming '+xpPerFruit+' XP per fruit. The two reported in-game costs agree when rounded to thousands; exact fruit debits, rounding and any separate coin costs remain unverified.','Limit break counts are structural requirements, not fruit quantities. Starting level assumes its minimum XP.');
 return r;
}
const recipeFamily=(kind,def)=>kind==='PostCard'?({Fire:'Fire',Water:'Water',Earth:'Earth'})[def.Element]:def.Type;
function equipment(db,kind,id,start,end,leader){
 if(!['PostCard','Accessory','SubAccessory'].includes(kind))throw Error('Invalid equipment type');
 const def=db[kind]?.[id],rows=db.BattleStatPresets.EquipablePresets[def?.PresetTrack];
 if(!rows||!rows.length)throw Error('No level track for selected item.');
 validInt(start,0,rows.length-1,'Starting milestone');validInt(end,start,rows.length-1,'Target milestone');validInt(leader,1,200,'Leader level');
 if(rows[end].Level>Math.min(200,leader+10)&&end>start)throw Error('Target exceeds the current leader level + 10 equipment cap.');
 const r=result();
 const fields=['Gold','MaestroBrush','RarePeculiarDust','DragonEvoOrb','DivineEvoOrb'];
 for(let i=start+1;i<=end;i++){
  const row=rows[i],prev=rows[i-1],cost={},req=[];
  for(const k of fields)if(Object.hasOwn(row,k))add(cost,k,row[k]);
  if(row.UpgradeTicketCount){if(!row.UpgradeTicket)throw Error('Missing ticket type');add(cost,row.UpgradeTicket,row.UpgradeTicketCount)}
  if(row.Level>=105&&row.Level>prev.Level){const fam=recipeFamily(kind,def);if(fam)req.push({id:'Recipe'+fam+row.Level,label:'Lv '+row.Level+' keystone (candidate)',amount:null});}
  if(!Object.keys(cost).length&&row.Level>prev.Level)req.push({id:null,label:'No positive cost fields in this destination row; verify in game',amount:null});
  push(r,'Lv '+prev.Level+(prev.Evolution?' · Evo '+prev.Evolution:'')+' → '+row.Level+(row.Evolution?' · Evo '+row.Evolution:''),cost,req)
 }
 r.notes.push('Totals sum the destination preset fields after the selected starting row; acquisition and resale fields are excluded. Same-level evolutions are individual steps.','Keystone types are matched to item type/element and destination level; exact quantities and applicability at each milestone are not verified.','The preset-table cost interpretation is data-backed, but still requires live UI parity testing; do not treat the displayed subtotal as a complete purchase quote.');
 if(kind==='PostCard')r.notes.push('Memory milestone costs come from the memory track. ClientConfig.CharPostCardXp is not added as a payable resource (its purpose is unverified).');
 if(rows.length===1)r.notes.push('This item has only one recovered milestone; there is no supported level-up range.');
 return r;
}
function spirit(db,data,id,start,end){
 const def=db.Spirit[id],preset=db.BattleStatPresets.SpiritItemPresets[def?.Rarity],track=data.spiritXp['spirit'+preset?.LevelTrack];
 if(!track)throw Error('No recovered accessory XP track.');
 range(start,end,track.length);const r=result();
 for(let l=start+1;l<=end;l++)push(r,'Lv '+(l-1)+' → '+l,{AccessoryXP:track[l-1]-track[l-2]});
 r.notes.push('Accessory XP is an exact threshold delta for the rarity/star tier. The number of consumed items, dust or coins depends on unverified conversion rules.');
 return r;
}
return {character,equipment,spirit};
});
