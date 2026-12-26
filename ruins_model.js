/* Ruins-specific offline stat estimates, using the power engine's float32 arithmetic.
   CachedBattleStats is the source for validation; no account modifiers are assumed. */
(function(root){'use strict';
const F=Math.fround,mul=(a,b)=>F(F(a)*F(b)),add=(a,b)=>F(F(a)+F(b));
const keys=['Strength','Vitality','WillPower','Intelligence'],derived=['HP','Atk','PAtk','PDef','MAtk','MDef'];
function bulk(def){const v=(def?.PassiveSkills||[]).map(s=>/^(\d+)xBossBulk$/.exec(s)).filter(Boolean);return v.length===1?Number(v[0][1]):v.length===0?1:null;}
function calculate(def,m,scalar,thresholds){
 if(!def||def.Rarity!=='R'||!m||!Number.isFinite(m.Xp)||m.Xp<0||!Number.isFinite(scalar)||scalar<=0||!Array.isArray(thresholds)||Object.keys(m).some(k=>!['ModelType','Xp','Awakening'].includes(k)))return null;
 const level=thresholds.filter(x=>x<=m.Xp).length,awakening=m.Awakening??0,b=bulk(def);
 if(!level||!Number.isInteger(awakening)||awakening<0||b===null||keys.some(k=>!Number.isFinite(def[k])))return null;
 // Round the level-adjusted attribute once before multiplying by the scalar.
 const base=Object.fromEntries(keys.map(k=>[k,mul(F(def[k]*(1+.04*level)),scalar)])),factor=add(add(1,mul(.005,level)),mul(.1,awakening));
 const combo={HP:mul(add(base.Vitality,base.WillPower),.5),Atk:mul(add(base.Strength,base.Intelligence),.5),PAtk:base.Strength,PDef:base.Vitality,MAtk:base.Intelligence,MDef:base.WillPower};
 const preBulk=Object.fromEntries(derived.map(k=>[k,Math.ceil(mul(combo[k],factor))])),stats={...preBulk,HP:preBulk.HP*b},power=derived.reduce((s,k)=>s+preBulk[k],0),combatTotal=derived.reduce((s,k)=>s+stats[k],0);
 if(!Object.values(stats).every(Number.isSafeInteger)||!Number.isSafeInteger(combatTotal))return null;
 return {level,awakening,bulk:b,base:Object.fromEntries(keys.map(k=>[k,Math.ceil(base[k])])),preBulk,stats,power,combatTotal};
}
const api={calculate,bulk};if(typeof module==='object'&&module.exports)module.exports=api;else root.ParanoizeRuinsModel=api;
})(typeof window!=='undefined'?window:globalThis);
