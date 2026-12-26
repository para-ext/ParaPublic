/* Character tags and summaries use the same captured reference as Encyclopedia. */
(()=>{'use strict';
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ref=()=>window.ParanoizeEncyclopediaData||{};
const isBoss=id=>Object.hasOwn(window.ParanoizeEncyclopediaSections?.bossPortraits||{},id);
const familyId=id=>ref().abilities?.[id]?.type==='Unique'?id.replace(/Lv\d+$/,''):id;
const familyIds=ids=>[...new Set((ids||[]).map(familyId))].filter(id=>ref().abilityFamilies?.[id]);
const skillsOf=id=>ref().characterAbilities?.[id]||{Active:[],Passive:[],Unique:[]};
function families(id){const s=skillsOf(id);return familyIds([...(s.Active||[]),...(s.Passive||[]),...(s.Unique||[])]).map(k=>ref().abilityFamilies[k]);}
function matches(id,{effect='',trigger='',skill=''}={}){return (!effect&&!trigger&&!skill)||families(id).some(f=>(!effect||f.effects?.includes(effect))&&(!trigger||f.triggers?.includes(trigger))&&(!skill||f.id===skill));}
const description=f=>window.ParanoizeSkillIntelligence?.skills?.[f.memberIds?.[0]]?.description||f.description||f.summary||'Description not recovered.';
const title=id=>window.ParanoizeLocalization?.characters?.[id]?.displayName||id;
function preview(db,id,brief=false){const d=db.Monster[id];if(!d)return '';const fs=families(id),effects=ref().skillEffectCategories||{},triggers=ref().skillTriggerCategories||{};const tags=brief?[]:[...new Set(fs.flatMap(f=>[...(f.effects||[]).map(t=>effects[t]?.name||t),...(f.triggers||[]).filter(t=>!['active','passive','awakening'].includes(t)).map(t=>triggers[t]?.name||t)]))];return '<strong>'+esc(title(id))+'</strong><div>'+esc([d.Rarity,({Water:'Yellow',Fire:'Purple',Earth:'Green'}[d.Element]||d.Element),window.ParanoizeAttackRoles?.[id]||'Unknown attack type'].join(' · '))+'</div><div class="previewStats">STR '+esc(d.Strength)+' · VIT '+esc(d.Vitality)+' · TEN '+esc(d.WillPower)+' · INT '+esc(d.Intelligence)+'</div><div class="slPreviewTags">'+tags.map(t=>'<span>'+esc(t)+'</span>').join('')+'</div><ul class="encyPreviewSkillList">'+((brief?fs.slice(0,4):fs).map(f=>'<li><strong>'+esc(f.name)+'</strong> <small>'+esc(f.type)+'</small><span>'+esc(brief?description(f).slice(0,118):description(f).length>165?description(f).slice(0,162)+'…':description(f))+'</span></li>').join('')||'<li>No skills listed</li>')+'</ul><div class="encyFootnote">Base character reference · skill descriptions may vary by awakening. Power depends on the build.</div>';}
window.ParanoizeCharacterReference={isBoss,familyIds,skillsOf,families,matches,preview};
})();
