const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.resolve(process.argv[2]||path.join(__dirname,'..')),source=fs.readFileSync(path.join(root,'app.js'),'utf8');
class Port{
 constructor(dataset={}){this.dataset=dataset;this.events={};this.innerHTML='';this.styles=new Set();this.classList={add:x=>this.styles.add(x),remove:x=>this.styles.delete(x)};this.children=[];}
 addEventListener(type,fn){this.events[type]=fn;}
 closest(selector){const key={'[data-roster-id]':'rosterId','[data-roster-action]':'rosterAction','[data-roster-folder]':'rosterFolder','[data-roster-drop-folder]':'rosterDropFolder'}[selector];return Object.hasOwn(this.dataset,key)?this:null;}
 querySelectorAll(selector){if(selector==='[data-roster-folder]')return this.children.filter(x=>x.closest(selector));return this.children.filter(x=>selector.split(',').some(s=>x.styles.has(s.slice(1))));}
 querySelector(selector){const match=selector.match(/data-roster-action="([^"]+)"/);return this.children.find(x=>x.dataset.rosterAction===match?.[1])||null;}
 focus(){this.focused=true;}
 contains(x){return x===this;}
 emit(type,target,extra={}){const e={target,preventDefault(){this.prevented=true;},...extra};this.events[type]?.(e);return e;}
}
const el=new Port,list=new Port,rootState={characters:[{saveId:'a',nickname:'Alpha',monsterId:'M1',buildAccount:{leader:161}},{saveId:'b',nickname:'Bravo',monsterId:'M2',buildAccount:{leader:180}},{saveId:'c',nickname:'Charlie',monsterId:'M3',buildAccount:{leader:90}}],activeId:'a',rosterFolders:[{id:'folder-one',name:'Main & PvP'},{id:'folder-two',name:'Utility'}],rosterFolderByBuild:{b:'folder-one'},rosterView:'all'};
const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let saves=0,seq=1,promptValue='New testing folder',ctx={console,ROSTER:rootState,seq,esc,$:s=>s==='#rosterOrganizer'?el:list,char:()=>rootState.characters.find(c=>c.saveId===rootState.activeId),humanCharacter:id=>id,visibleRoster:()=>ctx.ParanoizeAccountTools.visible(rootState),queueSave:()=>saves++,drawRoster:()=>{ctx.ParanoizeAccountTools.normalize(rootState);vm.runInContext('drawRosterOrganizer()',ctx);},prompt:()=>promptValue,confirm:()=>true};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(root,'account_tools.js'),'utf8'),ctx);
vm.runInContext(source.slice(source.indexOf("let rosterMoveId=''"),source.indexOf('// Native sticky positioning;')),ctx);
vm.runInContext('drawRosterOrganizer();setupRosterOrganizer()',ctx);
const folder=(id,drop=true)=>new Port({rosterFolder:id,...(drop?{rosterDropFolder:''}:{})}),action=id=>new Port({rosterAction:id}),tile=id=>new Port({rosterId:id});
const all=folder('all',false),unfiled=folder('unfiled'),main=folder('folder-one'),util=folder('folder-two'),a=tile('a'),b=tile('b'),c=tile('c');
el.children=[all,unfiled,main,util,action('move')];list.children=[a,b,c];
const transfer={setData(type,data){this.data=data;},effectAllowed:'',dropEffect:''};
function dragTo(from,to,port){list.emit('dragstart',from,{dataTransfer:transfer});const over=port.emit('dragover',to,{dataTransfer:transfer});assert(over.prevented,'dragover must allow drop');assert(to.styles.has(port===el?'rosterFolderDragOver':'rosterDragOver'));const drop=port.emit('drop',to,{dataTransfer:transfer});assert(drop.prevented);assert(!to.styles.has('rosterFolderDragOver'));assert(!from.styles.has('rosterDragging'));}
assert(el.innerHTML.includes('Main &amp; PvP'));assert(!el.innerHTML.includes('<select'));assert.equal((el.innerHTML.match(/data-roster-drop-folder/g)||[]).length,3);
dragTo(a,main,el);assert.equal(rootState.rosterFolderByBuild.a,'folder-one');assert.equal(rootState.activeId,'a');assert(el.innerHTML.includes('2 builds'));
el.emit('click',main);assert.equal(rootState.rosterView,'folder-one');assert.deepEqual([...ctx.ParanoizeAccountTools.visible(rootState)].map(c=>c.saveId),['a','b']);
dragTo(a,util,el);assert.equal(rootState.rosterFolderByBuild.a,'folder-two');assert.equal(rootState.rosterView,'folder-one');
el.emit('click',util);dragTo(a,unfiled,el);assert(!rootState.rosterFolderByBuild.a);assert.equal(rootState.characters[0].buildAccount.leader,161);
el.emit('click',all);dragTo(a,c,list);assert.deepEqual(rootState.characters.map(c=>c.saveId),['c','b','a']);assert.equal(rootState.activeId,'a');
el.emit('click',action('move'));assert(el.innerHTML.includes('Cancel move'));el.emit('click',main);assert.equal(rootState.rosterFolderByBuild.a,'folder-one');assert(!el.innerHTML.includes('Cancel move'));
el.emit('click',action('move'));el.emit('keydown',el,{key:'Escape'});assert(!el.innerHTML.includes('Cancel move'));
const before=rootState.rosterView;el.emit('click',action('new'));assert.equal(rootState.rosterView,before);assert(rootState.rosterFolders.some(f=>f.name===promptValue));
el.emit('click',main);promptValue='Renamed';el.emit('click',action('rename'));assert.equal(rootState.rosterFolders[0].name,'Renamed');
el.emit('click',action('remove'));assert(!rootState.rosterFolderByBuild.a);assert(!rootState.rosterFolderByBuild.b);assert.equal(rootState.characters.length,3);
list.emit('dragstart',a,{dataTransfer:transfer});assert(!el.emit('dragover',all,{dataTransfer:transfer}).prevented);list.emit('dragend',a);assert(!a.styles.has('rosterDragging'));
assert(saves>=10);const copy=ctx.ParanoizeAccountTools.normalize(JSON.parse(JSON.stringify(rootState)));assert.equal(copy.characters.find(c=>c.saveId==='a').buildAccount.leader,161);assert.equal(copy.activeId,'a');
console.log('PASS visual-folder event handlers: drag into, between and out of folders; count, filtering, swaps, mobile moves, create, rename, delete, save and leader preservation');
