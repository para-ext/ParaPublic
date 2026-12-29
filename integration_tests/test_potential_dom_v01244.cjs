const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('node:assert/strict');
const root=path.resolve(process.argv[2]||path.join(__dirname,'..')),read=f=>fs.readFileSync(path.join(root,f),'utf8'),html=read('upgrade_cost.html'),els={},storage=new Map(),downloads=[];
const unescape=s=>s.replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>');
function element(tag='div',atts=''){let val=atts.match(/\bvalue="([^"]*)"/)?.[1]||'',idx=-1,body='';return {tagName:tag.toUpperCase(),hidden:/\bhidden\b/.test(atts),max:atts.match(/\bmax="([^"]*)"/)?.[1]||'',options:[],dataset:{},disabled:false,textContent:'',addEventListener(){},select(){},setAttribute(){},querySelectorAll(){return []},classList:{toggle(){}},get value(){return tag==='select'?(this.options[idx]?.value||''):val},set value(v){if(tag==='select')idx=this.options.findIndex(x=>x.value===String(v));else val=String(v)},get selectedIndex(){return idx},set selectedIndex(v){idx=v},get selectedOptions(){return this.options[idx]?[this.options[idx]]:[]},get innerHTML(){return body},set innerHTML(s){body=String(s);if(tag==='select'){this.options=[...body.matchAll(/<option value="([^"]*)">([^<]*)<\/option>/g)].map(m=>({value:unescape(m[1]),textContent:unescape(m[2])}));idx=this.options.length?0:-1}},click(){if(this.download)downloads.push(this.download)}}}
for(const m of html.matchAll(/<(\w+)\b([^>]*\bid="([^"]+)"[^>]*)>/g)){els[m[3]]=element(m[1],m[2])}
for(const m of html.matchAll(/<select\b[^>]*id="([^"]+)"[^>]*>([\s\S]*?)<\/select>/g))els[m[1]].innerHTML=m[2];
const ctx={console,URL,Blob,Response,setTimeout,clearTimeout,fetch:async f=>new Response(read(f),{status:200}),localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},document:{getElementById:k=>els[k]||null,addEventListener(){},createElement:tag=>element(tag)},location:new URL('http://localhost/upgrade_cost.html')};ctx.window=ctx;vm.createContext(ctx);
(async()=>{for(const m of html.matchAll(/<script src="([^"?]+)(?:\?[^"]*)?"[^>]*><\/script>/g)){if(['navigation.js','public_storage.js'].includes(m[1]))continue;const r=vm.runInContext(read(m[1]),ctx,{filename:m[1]});if(r&&typeof r.then==='function')await r}
 const el=k=>els[k],sel=(k,v,ev='onchange')=>{el(k).value=v;assert.equal(el(k).value,String(v),k);el(k)[ev]()},tab=k=>el('costObjectNav').onclick({target:{closest:()=>({dataset:{object:k}})}}),contains=s=>assert(el('costResult').innerHTML.includes(s)||el('costSteps').innerHTML.includes(s),s+' missing: '+el('costResult').innerHTML),ok=()=>assert(el('costError').hidden,el('costError').textContent);
 el('costAnalytics').open=true;
 const modes={character:['level','awakening','potential'],memory:['level','rank','resolve','aura','awakening'],weapon:['level','rank','resolve','aura'],armor:['level','rank','resolve','aura'],shield:['level','rank','resolve','aura'],rune:['rune'],accessory:['fusion'],connection:['connection']};
 for(const [kind,ms] of Object.entries(modes)){if(kind!=='character')tab(kind);for(const m of ms){
  sel('costMode',m);ok();
  if(kind==='character'&&m==='level'){
   assert.equal(el('costMode').options.some(x=>x.value==='break'),false);assert.equal(el('analyticsTab').options.some(x=>x.value==='efficiency'),false);
   sel('analyticsTab','costs');assert(el('analyticsCharts').innerHTML.includes('#ee5b60'));assert(el('analyticsCharts').innerHTML.includes('linearGradient'));
   for(const i of ['5','10','25']){sel('analyticsInterval',i);assert(el('analyticsCharts').innerHTML.includes('multiples of '+i));}
   sel('analyticsTab','effects');assert.equal((el('analyticsCharts').innerHTML.match(/class="analyticsCard"/g)||[]).length,4);el('analyticsCumulative').onclick();assert.equal((el('analyticsCharts').innerHTML.match(/class="analyticsCard"/g)||[]).length,4);el('analyticsBoth').onclick();assert.equal((el('analyticsCharts').innerHTML.match(/class="analyticsCard"/g)||[]).length,8);el('analyticsIncremental').onclick();
   sel('costFromSlider','89','oninput');assert.equal(el('costFrom').value,'90');continue;
  }
  if(kind==='character'&&m==='potential'){
   sel('analyticsTab','efficiency');assert.equal((el('analyticsCharts').innerHTML.match(/<polyline/g)||[]).length,3);
   assert(!el('costPotentialGuide').hidden);
   for(const width of [280,360,760]){
    el('analyticsCharts').clientWidth=width;el('analyticsTab').onchange();
    const markup=el('analyticsCharts').innerHTML;
    assert.equal((markup.match(/class="analyticsBreakpoint /g)||[]).length,19);
    for(const graph of markup.matchAll(/<svg[\s\S]*?<\/svg>/g)){
     const labels={};for(const match of graph[0].matchAll(/<text class="analyticsMarkerLabel [^"]+" x="([^"]+)" y="([^"]+)" text-anchor="([^"]+)">([^<]+)<\/text>/g)){
      const [,x,y,anchor,label]=match,w=label.length*6.5+7,lo=Number(x)-(anchor==='end'?w:anchor==='middle'?w/2:0),hi=lo+w;
      for(const [a,b] of labels[y]||[])assert(hi+2.99<=a||lo>=b+2.99,'overlap at '+width);(labels[y]??=[]).push([lo,hi]);
     }
    }
   }
   sel('analyticsTab','cap');assert(el('analyticsCharts').innerHTML.includes('Potential ceiling by leader level'));assert(!el('analyticsIntervalRow').hidden);assert.deepEqual(el('analyticsInterval').options.map(x=>x.value),['5','10','25']);sel('analyticsInterval','25');
   sel('analyticsTab','policy');assert(el('analyticsCharts').innerHTML.includes('Full-value-first tonic plan'));assert(el('analyticsCharts').innerHTML.includes('Potential Tonic A'));
   for(const [m,name] of [['balanced','Balanced — main carry'],['secondary','Balanced — secondary'],['hypercarry','Hypercarry'],['blueSaver','Hypercarry — conserve Red'],['S','S-tier training']]){
    sel('costTonic',m);ok();assert(el('analyticsCharts').innerHTML.includes(name));if(m==='secondary')contains('Target not reachable');
   }
   sel('costTonic','mixed');sel('costPotFromPct','25');assert.equal(Number(el('costPotFrom').value),Math.round(Number(el('costPotFrom').max)/4));assert.equal(Number(el('costPotFromPct').value),25);continue;
  }
  assert(el('costPotentialGuide').hidden);
  if(m==='awakening'){
   assert.deepEqual(el('analyticsTab').options.map(x=>x.value),['effects']);assert(el('analyticsScope').hidden&&el('analyticsTabRow').hidden&&el('analyticsResourceRow').hidden);
   assert.equal((el('analyticsCharts').innerHTML.match(/class="analyticsCard"/g)||[]).length,1);assert(el('analyticsCharts').innerHTML.includes('Cumulative awakening'));
   assert(el('analyticsCharts').innerHTML.includes('percentage points'));
   if(kind==='memory'){
    const bars=[...el('analyticsCharts').innerHTML.matchAll(/<rect x="([^"]+)" y="[^"]+" width="([^"]+)" height="[^"]+" fill="[^"]+"><title>([^<]+)<\/title>/g)];
    const first=bars.find(x=>x[3].includes('Link base multiplier')),second=bars.find(x=>x[3].includes('Link boost multiplier'));assert(first&&second);assert.equal(first[1],second[1]);assert.equal(first[2],second[2]);
   }continue;
  }
  assert(!el('analyticsTab').options.some(x=>x.value==='efficiency'));
  if(kind==='connection'){
   assert(el('analyticsTabRow').hidden&&el('analyticsScope').hidden&&el('analyticsResourceRow').hidden);
   assert(el('analyticsCharts').innerHTML.includes('Connection')&&el('analyticsCharts').innerHTML.includes('<polyline'));
   for(const i of ['5','10','25']){sel('analyticsInterval',i);assert(el('analyticsCharts').innerHTML.includes('<th>200</th>'));}continue;
  }
  if(m==='rank'){
   assert(!el('analyticsIntervalRow').hidden);assert.deepEqual(el('analyticsInterval').options.map(x=>x.value),['5','10','25']);
   sel('analyticsTab','costs');for(const i of ['5','10','25']){sel('analyticsInterval',i);assert(el('analyticsNote').textContent.includes('multiples of '+i));assert(el('analyticsCharts').innerHTML.includes('<th>200</th>'));assert(!el('analyticsCharts').innerHTML.includes('<th>Rank '));}
  }
  if(['weapon','armor','shield'].includes(kind)&&m==='level'){
   sel('analyticsTab','costs');assert(el('analyticsCharts').innerHTML.includes('Special Resources'));assert(el('analyticsResourceRow').hidden);assert(el('analyticsCharts').innerHTML.includes('Ore'));continue;
  }
  if(kind==='memory'){
   assert(!el('analyticsTab').options.some(x=>x.value==='efficiency'));assert(!el('analyticsTabRow').hidden);
   if(m==='level'){
    sel('analyticsTab','costs');assert.equal((el('analyticsCharts').innerHTML.match(/class="analyticsCard"/g)||[]).length,4);
    for(const k of ['Coins','Classified Film Reel','Gold Upgrade Dust','Special Resources'])assert(el('analyticsCharts').innerHTML.includes('<h3>'+k+'</h3'));
    assert(el('analyticsResourceRow').hidden);assert(el('analyticsCharts').innerHTML.includes('#ee79b0'));assert(el('analyticsCharts').innerHTML.includes('#81bb45'));
    el('analyticsCumulative').onclick();assert(el('analyticsNote').textContent.includes('Cumulative'));el('analyticsIncremental').onclick();
    sel('analyticsTab','effects');assert(el('analyticsCharts').innerHTML.includes('Stacked to compare'));continue;
   }
  }
  sel('analyticsTab','effects');assert(!el('analyticsCharts').innerHTML.includes('Analytics unavailable')&&!el('analyticsCharts').textContent.includes('Analytics unavailable'),kind+' '+m+' '+el('analyticsCharts').textContent);
  assert(el('analyticsCharts').innerHTML.includes('analyticsCard'),kind+' '+m+' no chart');
  sel('analyticsTab','costs');assert(el('analyticsCharts').innerHTML.includes('analyticsPlot'),kind+' '+m+' no cost plot');
  el('analyticsCumulative').onclick();assert(el('analyticsCharts').innerHTML.includes('analyticsPlot'));

  el('analyticsIncremental').onclick();
  if(m==='potential'){sel('costPotFromPct','25');assert.equal(Number(el('costPotFrom').value),Math.round(Number(el('costPotFrom').max)/4));assert.equal(Number(el('costPotFromPct').value),25);}
  if(m==='level'&&kind==='character'){sel('costFromSlider','89','oninput');assert.equal(el('costFrom').value,'90');}
 }}
 console.log('PASS: all analytics categories, stacked awakening, equipment groups, rank and leader intervals, Connections charts, character charts and sliders',root);
})().catch(e=>{console.error(e);process.exitCode=1});
