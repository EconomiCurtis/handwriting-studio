// Tests for the app logic. Run: node tests/test_app.cjs
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const src=read('03-app/src/studio.js'),el={};
const ctx=vm.createContext({window:{},console,document:{getElementById:i=>el[i]??={value:'',textContent:''}}});
for(const f of ['demo/model.js','03-app/src/fallback-glyphs.js'])vm.runInContext(read(f),ctx);
vm.runInContext(src.split('function snapshot()')[0]+src.slice(src.indexOf('function svgDocument('),src.indexOf('function exportSVG(')),ctx);
const run=code=>vm.runInContext('(()=>{'+code+'})()',ctx);
const settings=`const s={W:215.9,H:279.4,shape:'rectangle',margin:5,pen:.3,size:2.5,variation:85,variants:100,heightConsistency:75,wordgap:100,tracking:100,lines:220,joins:true,lineMm:7.14,firstLine:25,leftEdge:32};`;

// Letters in one word do not touch, for all keyboard characters.
const hits=run(settings+`let n=0,hit=0;for(const w of ['quick','another','time.','Hello,','{a+b}','50%','~^*<>','station'])for(const t of [0,100,180])for(let k=1;k<4;k++){const g=makeWord(w,k*7919,4,{...s,tracking:t}).letters;for(let i=0;i<g.length;i++)for(let j=0;j<i;j++){n++;if(collide(g[i],g[j],s.pen))hit++}}return {n,hit}`);
assert(hits.n>300);assert.equal(hits.hit,0);
// All keyboard characters come from the model.
assert.equal(run(`let m=[];for(let c=33;c<127;c++)if(!makeGlyph(String.fromCharCode(c),5,4,85,100).learned)m.push(c);return m.length`),0);
// A character without samples uses the backup alphabet.
assert.equal(run(`return makeGlyph('\\u00e9',5,4,85,100).learned`),false);
// Text goes on ruled lines and continues on more pages. No words are lost.
el.text.value='The quick brown fox jumps over the lazy dog.\n'.repeat(60);
const o=run(settings+'return layout(s,2.5)');
assert.equal(o.overflow,0);assert.equal(o.placed.length,540);assert(o.placed.at(-1).page>=1);
for(const w of o.placed){const k=(w.y-25)/7.14;assert(Math.abs(k-Math.round(k))<1e-6);assert(w.x+w.b.x1>=32)}
// The SVG has open lines with no fill.
const svg=run(settings+`const w=makeWord('Hi <&>',9,4,s);return svgDocument(s,[{...w,x:40,y:40,id:0}],[],false)`);
assert(svg.includes('id="handwriting"')&&svg.includes('fill="none"')&&svg.includes('stroke-width="0.3"')&&!/NaN|Infinity/.test(svg)&&!svg.includes('writing-boundary'));
console.log('App tests passed.',hits.n,'letter pairs checked.');
