const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),path=require('path');
const root=path.resolve(process.argv[2]||path.join(__dirname,'..')),w={},ctx={window:w,console},read=f=>fs.readFileSync(path.join(root,f),'utf8');
for(const f of ['embedded_data','localization','encyclopedia_data','encyclopedia_sections','attack_roles','skill_intelligence','chest_reference'])vm.runInNewContext(read('assets/'+f+'.js'),ctx);
const E=require(path.join(root,'recommender_engine.js')),P=require(path.join(root,'recommender_preview.js')),X=require(path.join(root,'recommender_explain.js')),C=E.buildCatalog(w.ParanoizeEmbedded.gameData,w.ParanoizeEncyclopediaData,w.ParanoizeEncyclopediaSections,w.ParanoizeLocalization),D=require(path.join(root,'assets/recommender_defaults.json'));
function state(ids=[],extra={}){const s={...structuredClone(D),squad:[...ids,...Array(6-ids.length).fill(null)],...extra};s.core=E.liveCore(s,C);return s;}
const pos=(rows,id)=>rows.findIndex(r=>r.id===id);
const first=E.rank(C,state(['RyuOnsen']));assert.equal(first[0].id,'ReikaUni');assert(pos(first,'ShokoReg')<pos(first,'RosaReg'));
assert(first[0].hits.some(h=>h.ruleId==='poison-carry-readiness'&&h.other==='RyuOnsen'&&h.weight>0));
let alone=E.frameFor(state(['RyuOnsen']),C,['RyuOnsen']),setup=E.frameFor(state(['RyuOnsen','ReikaUni']),C,['RyuOnsen','ReikaUni']);
assert(alone.kitFor('RyuOnsen').main[0].readiness<setup.kitFor('RyuOnsen').main[0].readiness);assert.equal(setup.kitFor('RyuOnsen').main[0].readiness,1);
const pathIds=['RyuOnsen','ReikaUni','ShokoBridal','MinamiReg','RosaSwim'];
for(let i=1;i<=5;i++){let ranked=E.rank(C,state(pathIds.slice(0,i)));assert.notEqual(ranked[0].id,'RosaReg');}
const poison=state(pathIds),sixth=E.rank(C,poison);assert.equal(sixth[0].id,'ShokoReg');assert(pos(sixth,'ShokoReg')<pos(sixth,'RosaReg'));
const team=state([...pathIds,'ShokoReg']);const scored=E.teamScore(team,C);assert(scored.hits.some(h=>h.ruleId==='poison-carry-readiness'&&h.other==='RyuOnsen'));assert(scored.hits.some(h=>h.ruleId==='poison-carry-readiness'&&h.other==='ShokoReg'));
const sw=E.rankSwaps(C,team,{slot:5});assert.equal(sw.rows.length,0);
const stun=state(['JinJapan','ShokoBridal','MinamiReg','NayuSwim']),sr=E.rank(C,stun);
assert(pos(sr,'RosaReg')<pos(sr,'NayuReg'));assert(pos(sr,'MinamiRoom')<pos(sr,'NayuReg'));assert(!sr.find(r=>r.id==='NayuReg').hits.some(h=>h.ruleId==='starter-4'));assert(sr.some(r=>r.hits.some(h=>h.ruleId==='stun-plan-tempo'&&h.weight>0)));assert(sr.find(r=>r.id==='NayuReg').hits.some(h=>h.ruleId==='role-sustain'&&h.weight>0));
const empty=E.rank(C,state());assert.equal(empty[0].id,'RosaReg');assert(!empty[0].hits.some(h=>h.ruleId==='poison-carry-readiness'));
const ryu=E.rank(C,state(['RyuKendo']));assert.deepEqual(new Set(ryu.slice(0,2).map(r=>r.id)),new Set(['YuiSwim','YuiKendo']));
const preview=P.markup('ReikaUni',w.ParanoizeEmbedded.gameData,w.ParanoizeEncyclopediaData,w.ParanoizeSkillIntelligence,w.ParanoizeLocalization,{},w.ParanoizeEncyclopediaSections,E,C.ReikaUni);
assert(preview.includes('2 MP · No fixed use limit'));assert(preview.includes('0 MP · 1 use / battle'));assert(preview.includes('0 MP · No fixed use limit'));
w.ParanoizeRecommender=E;vm.runInNewContext(read('character_reference.js'),ctx);let enc=w.ParanoizeCharacterReference.preview(w.ParanoizeEmbedded.gameData,'ReikaUni',false);assert(enc.includes('2 MP · No fixed use limit')&&enc.includes('0 MP · 1 use / battle'));
delete w.ParanoizeRecommender;let fallback=w.ParanoizeCharacterReference.preview(w.ParanoizeEmbedded.gameData,'ReikaUni',false);assert(fallback.includes('2 MP · No fixed use limit'));
const ui=read('recommender_ui.js'),pickerCode=ui.slice(ui.indexOf('function renderPicker(){'),ui.indexOf('function closePicker(){'));
const pickerList={},search={value:''},all=Object.values(C),env={picker:{key:'squad'},all,playable:all.filter(c=>c.visible&&!c.boss),state:state(),$:id=>id==='recPickerSearch'?search:pickerList,esc:x=>String(x),element:x=>({Water:'Yellow',Fire:'Purple',Earth:'Green'}[x]||x),pic:id=>'<img alt="">'};vm.runInNewContext(pickerCode+'renderPicker();',env);
const cards=[...pickerList.innerHTML.matchAll(/data-rarity="([^"]+)"/g)].map(m=>m[1]);assert(cards.length>50);assert.equal(cards[0],'SSR');assert(cards.lastIndexOf('SSR')<cards.indexOf('SR'));assert(cards.lastIndexOf('SR')<cards.indexOf('R'));assert(pickerList.innerHTML.includes('data-element="yellow"')&&pickerList.innerHTML.includes('data-element="green"')&&pickerList.innerHTML.includes('data-element="purple"'));assert(pickerList.innerHTML.includes('recPickPortrait'));
search.value='Returning Tides';vm.runInNewContext('renderPicker();',env);assert.equal((pickerList.innerHTML.match(/data-pick=/g)||[]).length,1);assert(pickerList.innerHTML.includes('RosaReg'));
assert(read('recommender.html').includes('v=01252')&&read('recommender_worker.js').includes('v=01252'));
console.log('PASS: Poison opening and five-stage ranks, Ryu readiness, supported Shoko, no immediate reverse, Stun off-plan Sleep and healing, old first/Sleep ranks, resource hover and rarity/color picker',root);
