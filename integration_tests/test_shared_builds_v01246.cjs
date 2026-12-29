const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),vm=require('vm');
const root=path.resolve(process.argv[2]||path.join(__dirname,'..')),ctx={console,window:null,document:{addEventListener(){}},setTimeout,clearTimeout,fetch:async()=>({ok:true,json:async()=>workspace})};ctx.window=ctx;vm.createContext(ctx);
for(const file of ['assets/embedded_data.js','assets/research_data.js','assets/localization.js','assets/attack_roles.js','assets/connection_observations.js','assets/connection_names.js','engine.js','account_workspace.js','leader_profiles.js','planner_controls.js'])vm.runInContext(fs.readFileSync(path.join(root,file),'utf8'),ctx,{filename:file});
const code=fs.readFileSync(path.join(root,'app.js'),'utf8'),index=code.indexOf('(async function init()');
assert(index>0);
vm.runInContext(code.slice(0,index)+`
DB={...ParanoizeEmbedded.gameData,Peculiarity:ParanoizeEmbedded.peculiarity.scalar_by_rank};
ROSTER=defaultRoster();ROSTER.account.leader=77;ROSTER.leaderProfileId='p1';ROSTER.leaderName='First';let renders=0;renderAll=()=>renders++;mountBuildAccount=()=>{};
window.qa={get:()=>ROSTER,current:char,rememberAccount,restoreAccount,initializeBuildAccounts,selectBuild,refreshSharedBuilds,accountFor,stateFor,validateBuildCaps,newCharacter,fingerprint,defaultAccount};
`,ctx);
const q=ctx.qa,r=q.get(),P=ctx.ParanoizeAccounts,a=q.defaultAccount();a.leader=120;
const second=q.newCharacter('RosaSwim');r.characters.push(second);q.initializeBuildAccounts();assert.equal(r.characters[1].buildAccount.leader,77);
r.account.leader=95;q.selectBuild(second.saveId);assert.equal(r.account.leader,77);r.account.leader=100;q.selectBuild(r.characters[0].saveId);assert.equal(r.account.leader,95);assert.equal(q.accountFor(second).leader,100);
const built=P.makeBuild('Shared Reika',q.newCharacter('ReikaUni'),a,'p2','Second');
let workspace={schemaVersion:1,revision:0,profiles:[],teams:[],folders:[],leaderProfiles:[{id:'p2',name:'Second',account:a}],characterBuilds:[built]};
(async()=>{
 assert.equal(await q.refreshSharedBuilds(),1);assert.equal(await q.refreshSharedBuilds(),0);
 let shared=r.characters.find(c=>c.sharedBuildId===built.id);assert(shared);q.selectBuild(shared.saveId);assert.equal(r.account.leader,120);assert.equal(r.leaderName,'Second');
 q.current().level=2;q.rememberAccount();const previousId=shared.saveId;
 const update={...built,savedAt:'new-timestamp',name:'Updated Reika',character:{...built.character,level:3}};
 workspace={...workspace,characterBuilds:[update]};assert.equal(await q.refreshSharedBuilds(),1);
 shared=r.characters.find(c=>c.sharedBuildId===built.id);assert.equal(shared.level,3);assert.equal(shared.nickname,'Updated Reika');
 assert(r.characters.some(c=>c.nickname.includes('(local draft)')&&c.level===2));assert.equal(r.characters.filter(c=>c.saveId===previousId).length,1);
 const clean=P.cleanBuild(shared);assert(!clean.buildAccount&&!clean.sharedBuildId&&!clean.sharedFingerprint&&!clean.sharedAccountFingerprint);
 q.selectBuild(shared.saveId);assert.equal(q.stateFor(shared).leader,120);
 // No duplicate on unchanged external refresh.
 assert.equal(await q.refreshSharedBuilds(),0);
 console.log('PASS: migrated roster, independent leader snapshots, shared import, deduplication, local draft conflict preservation, clean export',root);
})().catch(e=>{console.error(e);process.exitCode=1});
