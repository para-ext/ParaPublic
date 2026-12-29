const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),path=require('path');
const root=path.resolve(process.argv[2]||path.join(__dirname,'..')),read=f=>fs.readFileSync(path.join(root,f),'utf8'),ctx={window:{}};
for(const f of ['assets/embedded_data.js','assets/localization.js','assets/art_manifest.js','assets/connection_observations.js','assets/connection_names.js','leader_profiles.js'])vm.runInNewContext(read(f),ctx,{filename:f});
const w=ctx.window,defs=w.ParanoizeConnectionObservations.definitions,db=w.ParanoizeEmbedded.gameData,P=w.ParanoizeLeaderProfiles;
const picker=P.connectionPicker(db,{definitions:defs,selected:defs.map(d=>d.id)}),cards=picker.match(/<label class="connectionCard [\s\S]*?<\/label>/g);
assert.equal(cards.length,defs.length);assert.equal(defs.length,58);
for(const [i,card] of cards.entries()){
 assert(card.indexOf('type="checkbox"')<card.indexOf('class="connectionText"'));assert(card.indexOf('class="connectionText"')<card.indexOf('class="connectionThumbs"'));assert.equal((card.match(/class="connectionIcon"/g)||[]).length,defs[i].members.length);
}
const css=read('styles.css');
assert.match(css,/\.sharedConnectionPicker \.connectionCard,\.connectionCards \.connectionCard\{display:grid;grid-template-columns:17px minmax\(0,1fr\) max-content/);
assert.match(css,/\.connectionCards \.connectionThumbs\{display:flex;flex-wrap:nowrap;max-width:none;justify-content:flex-end/);
assert.match(read('workspace.html'),/styles\.css\?v=(01242|pa10f|01246)/);
assert.equal(defs.filter(d=>d.members.length===4).length,2);
console.log('PASS: shared 58-card layout markup, all portraits on two four-member cards, grid override and cache version',root);
