const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),path=require('path');
const root=path.resolve(process.argv[2]||path.join(__dirname,'..')),w={},ctx={window:w,console},read=f=>fs.readFileSync(path.join(root,f),'utf8');
for(const f of ['embedded_data','localization','encyclopedia_data','encyclopedia_sections','attack_roles','skill_intelligence','chest_reference'])vm.runInNewContext(read('assets/'+f+'.js'),ctx);
const E=require(path.join(root,'recommender_engine.js')),P=require(path.join(root,'recommender_preview.js')),X=require(path.join(root,'recommender_explain.js')),C=E.buildCatalog(w.ParanoizeEmbedded.gameData,w.ParanoizeEncyclopediaData,w.ParanoizeEncyclopediaSections,w.ParanoizeLocalization),D=require(path.join(root,'assets/recommender_defaults.json'));
function state(ids=[],extra={}){const s={...structuredClone(D),squad:[...ids,...Array(6-ids.length).fill(null)],...extra};s.core=E.liveCore(s,C);return s;}
assert.equal(D.strategy.mainBudget,2);assert(D.rulePresets.every(p=>p.data.strategy.mainBudget===2));assert.equal(E.strategyOf({strategy:{}}).mainBudget,2);
const s=state(['RyuOnsen','ReikaUni','MinamiReg','NayuSwim','MeisaReg','RosaReg'],{awakeningBudget:2}),t=E.teamScore(s,C);
assert(t.investmentPlan.high.length<=2);assert.equal(t.awakeningPlan.paid.length,2);
const ui=read('recommender_ui.js'),start=ui.indexOf('function awakeningStars('),end=ui.indexOf('function characterLink(',start),sandbox={C,esc:x=>String(x).replace(/"/g,'&quot;')};vm.runInNewContext(ui.slice(start,end)+'this.stars=awakeningStars;',sandbox);
for(const id of s.squad){const full=t.awakeningPlan.selected.includes(id),html=sandbox.stars(id,{_awakened:{[id]:full},includeUnique:true});assert(html.includes(full?'★★★★':'☆☆☆☆'));assert(html.includes(full?'4/4':'0/4')||html.includes('No awakening skill'));}
assert(sandbox.stars('RyuOnsen',{_awakened:{RyuOnsen:false},includeUnique:false}).includes('Awakening ignored'));assert.equal(sandbox.stars('RyuOnsen',{}),'');
assert(ui.includes('+awakeningStars(id,scoped)+'));
const h=read('about.html');assert(h.includes('November 3, 2026')&&h.includes('ZigZag Games')&&h.includes('Donations — coming soon')&&h.includes('no donation is required'));assert(!h.includes('data-global-nav="banners" class="active"'));assert(h.includes('data-global-nav="about" class="active"'));
assert(fs.statSync(path.join(root,'assets/about-portrait.webp')).size>100000);
for(const f of fs.readdirSync(root).filter(f=>f.endsWith('.html'))){let doc=read(f);if(doc.includes('class="labNav"'))assert(doc.includes('href="about.html" data-global-nav="about"'),f);}
assert(read('recommender.html').includes('2 — default')&&read('recommender_worker.js').includes('v=01253'));
if(fs.existsSync(path.join(root,'assets/public_banners.json'))){let d=require(path.join(root,'assets/public_banners.json')),latest=d.events.filter(e=>e.start).sort((a,b)=>b.start-a.start)[0];assert.equal(latest.characterId,'ZenReg');assert.equal(latest.reportedStart,'2026-12-29');assert.equal(latest.stopExact,false);assert.equal(d.activeBannerIds.length,4);assert(d.activeBannerIds.includes(latest.bannerId));assert.equal(d.events.filter(e=>e.manualReportId==='zenreg-20261229').length,1);}
console.log('PASS: default 2, actual allocation stars, ignored/no-plan presentation, About, navigation, banner evidence',root)
