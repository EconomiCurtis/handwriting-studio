// Draw docs/images/stroke-variation.svg with the real app code. Run: node docs/make_variation_figure.cjs
const fs=require('fs'),path=require('path'),vm=require('vm');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8'),el={};
const ctx=vm.createContext({window:{},document:{getElementById:i=>el[i]??={value:'',textContent:''}}});
ctx.window.HANDWRITING_STYLES=['handwriting','cursive'].map(k=>JSON.parse(read(`demo/styles/Demo ${k}.style.json`)));
vm.runInContext(read('03-app/src/fallback-glyphs.js'),ctx);
vm.runInContext(read('03-app/src/studio.js').split('function snapshot()')[0],ctx);
const text=(x,y,s,size,color,weight='normal')=>`<text x="${x}" y="${y}" font-family="Helvetica, Arial, sans-serif" font-size="${size}" font-weight="${weight}" fill="${color}">${s}</text>`;
let out='';
[[0,'Each y is the same sample.'],[50,'Small changes.'],[100,'As different as two real samples.']].forEach(([amount,note],row)=>{
 const y=64+row*104,draw=(seed,x,color,width)=>vm.runInContext(`(()=>{const g=learned.glyphs.y[0];return varyStrokes(g,g.samples[0],${amount/100},rng(${seed})).map(st=>smooth(st.map(p=>[p[0]*44+${x},p[1]*44+${y}])).d)})()`,ctx).map(d=>`<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`).join('');
 out+=text(20,y-18,amount+'%',18,'#20383a','bold')+text(20,y+2,note,11,'#5b7174');
 for(let i=0;i<9;i++)out+=draw(i*977+5,230+i*58,'#236d66',2.4);
 for(let i=0;i<9;i++)out+=draw(i*977+5,820,'#c2632f',1);
});
out+=text(786,326,'All nine on top of each other',10,'#5b7174').replace('<text','<text text-anchor="middle" dx="52"');
fs.writeFileSync(path.join(root,'docs/images/stroke-variation.svg'),`<svg xmlns="http://www.w3.org/2000/svg" width="920" height="336" viewBox="0 0 920 336"><rect width="920" height="336" fill="#fff"/>${out}</svg>\n`);
console.log('Wrote docs/images/stroke-variation.svg');
