// Tests for the app logic. Run: node tests/test_app.cjs
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const src=read('03-app/src/studio.js'),el={};
const ctx=vm.createContext({window:{},console,document:{getElementById:i=>el[i]??={value:'',textContent:''}}});
ctx.window.HANDWRITING_STYLES=['handwriting','cursive'].map(k=>JSON.parse(read(`demo/styles/Demo ${k}.style.json`)));
vm.runInContext(read('03-app/src/fallback-glyphs.js'),ctx);
vm.runInContext(src.split('function snapshot()')[0]+src.slice(src.indexOf('function svgDocument('),src.indexOf('function exportSVG(')),ctx);
const run=code=>vm.runInContext('(()=>{'+code+'})()',ctx);
const settings=`const s={W:215.9,H:279.4,shape:'rectangle',margin:5,pen:.3,size:2.5,variation:85,variants:100,heightConsistency:75,wordgap:100,tracking:100,lines:220,joins:true,lineMm:7.14,firstLine:25,leftEdge:32};`;

// Letters in one word do not touch, for all keyboard characters.
const hits=run(settings+`let n=0,hit=0;for(const w of ['quick','another','time.','Hello,','{a+b}','50%','~^*<>','station'])for(const t of [0,100,180])for(const wiggle of [0,100])for(let k=1;k<4;k++){const g=makeWord(w,k*7919,4,{...s,tracking:t,wiggle}).letters;for(let i=0;i<g.length;i++)for(let j=0;j<i;j++){n++;if(collide(g[i],g[j],s.pen))hit++}}return {n,hit}`);
assert(hits.n>300);assert.equal(hits.hit,0);
// All keyboard characters come from the model.
assert.equal(run(`let m=[];for(let c=33;c<127;c++)if(!makeGlyph(String.fromCharCode(c),5,4,85,100).learned)m.push(c);return m.length`),0);
// A character without samples uses the backup alphabet.
assert.equal(run(`return makeGlyph('\\u00e9',5,4,85,100).learned`),false);
// Stroke variation: 0 is the exact sample. Higher values move the same letter further, about as far as real samples differ.
const vary=run(`const rms=(a,b)=>{a=a.flat();b=b.flat();return Math.sqrt(a.reduce((t,p,i)=>t+(p[0]-b[i][0])**2+(p[1]-b[i][1])**2,0)/a.length)},median=a=>a.sort((x,y)=>x-y)[a.length>>1];
let exact=true,real=[],made=[],half=[],still=0;
for(const key of Object.keys(learned.glyphs)){
 const d=makeGlyph(key,11,1,100,100,0,0).paths.map(p=>p.d).join();
 if(!learned.glyphs[key].some(g=>g.samples.some(s=>s.map(st=>smooth(st).d).join()===d)))exact=false;
 if(makeGlyph(key,11,1,100,100,0,100).paths.map(p=>p.d).join()===d)still++;
 for(const g of learned.glyphs[key]){if(g.n<4)continue;const s=g.samples[0];
  for(let i=1;i<g.n;i++)real.push(rms(s,g.samples[i]));
  for(let i=0;i<6;i++){made.push(rms(varyStrokes(g,s,1,rng(i)),varyStrokes(g,s,1,rng(i+99))));half.push(rms(varyStrokes(g,s,.5,rng(i)),varyStrokes(g,s,.5,rng(i+99))))}}
}
const one={...learned.glyphs.y[0],n:1,samples:[learned.glyphs.y[0].samples[0]]};
return {exact,still,ratio:median(made)/median(real),half:median(half)/median(made),single:rms(one.samples[0],varyStrokes(one,one.samples[0],1,rng(3)))}`);
assert(vary.exact);assert.equal(vary.still,0);assert(vary.ratio>.75&&vary.ratio<1.25,vary.ratio);assert(Math.abs(vary.half-.5)<.02);assert(vary.single>.005&&vary.single<.3);
// Text goes on ruled lines and continues on more pages. No words are lost.
el.text.value='The quick brown fox jumps over the lazy dog.\n'.repeat(60);
const o=run(settings+'return layout(s,2.5)');
assert.equal(o.overflow,0);assert.equal(o.placed.length,540);assert(o.placed.at(-1).page>=1);
for(const w of o.placed){const k=(w.y-25)/7.14;assert(Math.abs(k-Math.round(k))<1e-6);assert(w.x+w.b.x1>=32)}
// The SVG has open lines with no fill.
const svg=run(settings+`const w=makeWord('Hi <&>',9,4,s);return svgDocument(s,[{...w,x:40,y:40,id:0}],[],false)`);
assert(svg.includes('id="handwriting"')&&svg.includes('fill="none"')&&svg.includes('stroke-width="0.3"')&&!/NaN|Infinity/.test(svg)&&!svg.includes('writing-boundary'));
// A style file from another person gives the same letters. Other files are not accepted.
const file=read('demo/styles/Demo cursive.style.json');ctx.file=file;
assert.equal(run(`return JSON.stringify(readStyle(file))===JSON.stringify(JSON.parse(file))`),true);
const bad=t=>{ctx.file=t;return run(`try{readStyle(file);return ''}catch(e){return e.message}`)};
assert.match(bad('hello'),/not a style file/);assert.match(bad('{"type":"handwriting-studio-style","glyphs":{}}'),/no name/);
const broken=JSON.parse(file);broken.glyphs.a[0].samples[1][0].pop();assert.match(bad(JSON.stringify(broken)),/damaged/);
broken.glyphs.a[0].samples[1][0].push(['1"/><script>',0]);assert.match(bad(JSON.stringify(broken)),/damaged/);
console.log('App tests passed.',hits.n,'letter pairs checked.');
