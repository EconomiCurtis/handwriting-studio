'use strict';
const $=id=>document.getElementById(id), ns='http://www.w3.org/2000/svg';
function rng(seed){let x=seed>>>0;return ()=>{x=(Math.imul(x,1664525)+1013904223)>>>0;return x/4294967296}}
function box(strokes){let x1=Infinity,x2=-Infinity,y1=Infinity,y2=-Infinity;for(const s of strokes)for(const p of s){x1=Math.min(x1,p[0]);x2=Math.max(x2,p[0]);y1=Math.min(y1,p[1]);y2=Math.max(y2,p[1])}return {x1,x2,y1,y2}}
const fmt=n=>Number(n.toFixed(3));
const mid=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2];
// Bound centerline approximation error in physical mm. SVG control points are
// rounded before flattening so collision checks match the exported geometry.
const FLAT_TOL=.006, CLEARANCE=2*FLAT_TOL+.004;
function flattenQ(a,b,c,out){
 const m=mid(a,c);
 if(Math.hypot(b[0]-m[0],b[1]-m[1])/2<=FLAT_TOL){out.push(c);return;}
 const ab=mid(a,b),bc=mid(b,c),center=mid(ab,bc);
 flattenQ(a,ab,center,out);flattenQ(center,bc,c,out);
}
function smooth(st){
 st=st.map(p=>p.map(fmt));
 if(st.length<=2)return {d:'M'+st.map(p=>p.join(' ')).join(' L'),samples:st};
 let d='M'+st[0].join(' '),samples=[st[0]],start=st[0];
 for(let j=1;j<st.length-1;j++){const b=st[j],end=mid(b,st[j+1]).map(fmt);d+=' Q'+b.join(' ')+' '+end.join(' ');flattenQ(start,b,end,samples);start=end}
 d+=' L'+st.at(-1).join(' ');samples.push(st.at(-1));return {d,samples}
}
// Cursive single-letter forms were recorded with a long entry stroke from the
// left baseline. Remove it at load time; the model file and recorded letter
// combinations stay as captured. Where the letter proper begins depends on shape.
const LEAD_IN={acdgoq:'bowl',efhkl:'loop',r:'rise',sz:'run',bijmnptuvwxy:'peak'};
function firstPeak(st){let top=0;for(let i=1;i<st.length;i++){if(st[i][1]<st[top][1])top=i;else if(st[i][1]>st[top][1]+.15)break}return top}
function firstCrossing(st){
 for(let i=1;i<st.length;i++)for(let j=i+2;j<st.length;j++){
  const [a,b]=st[i-1],[c,d]=st[i],[e,f]=st[j-1],[g,h]=st[j],den=(c-a)*(h-f)-(d-b)*(g-e);
  if(Math.abs(den)<1e-12)continue;
  const t=((e-a)*(h-f)-(f-b)*(g-e))/den,u=((e-a)*(d-b)-(f-b)*(c-a))/den;
  if(t>=0&&t<=1&&u>=0&&u<=1)return [[a+t*(c-a),b+t*(d-b)],...st.slice(i)];
 }
 return null;
}
function cutLeadIn(st,kind){
 const peak=firstPeak(st);
 if(kind==='bowl'){let far=0;for(let i=1;i<st.length;i++){if(st[i][0]>st[far][0])far=i;else if(st[i][0]<st[far][0]-.1)break}return st.slice(far)}
 // In r, s and z the upstroke is part of the letter: drop only the run-up to it.
 if(kind==='rise'||kind==='run'){const y=st[0][1]+(kind==='rise'?.35:.12)*(st[peak][1]-st[0][1]);return st.slice(st.findIndex(p=>p[1]<=y))}
 return kind==='loop'&&firstCrossing(st)||st.slice(peak);
}
// Samples in a form are compared point by point, so keep the point count.
function resample(st,n){
 const at=[0];for(let i=1;i<st.length;i++)at.push(at[i-1]+Math.hypot(st[i][0]-st[i-1][0],st[i][1]-st[i-1][1]));
 let j=1;return Array.from({length:n},(_,k)=>{const d=at.at(-1)*k/(n-1);while(j<st.length-1&&at[j]<d)j++;const t=(d-at[j-1])/(at[j]-at[j-1]||1);return [0,1].map(a=>st[j-1][a]+t*(st[j][a]-st[j-1][a]))});
}
function trimForm(key,g,trim){
 const kind=Object.entries(LEAD_IN).find(([k])=>key.length===1&&k.includes(key))?.[1];
 if(!kind||trim===false)return g;
 const median=a=>a.sort((x,y)=>x-y)[a.length>>1],cut=g.samples.map(s=>[cutLeadIn(s[0],kind),...s.slice(1)]);
 // Only forms that enter from the baseline and reach well left of the letter.
 if(median(g.samples.map(s=>s[0][0][1]))<-.45||median(cut.map((s,i)=>box(s).x1-g.samples[i][0][0][0]))<.26)return g; // just above the short entry of a print l
 return {...g,trimmed:true,samples:cut.map((s,i)=>{const r=[resample(s[0],g.samples[i][0].length),...s.slice(1)],x=box(r).x1;return r.map(st=>st.map(p=>[p[0]-x,p[1]]))})};
}
// A style is one file: a name and all the forms. build_app.py puts style files in the
// page, and the user can add more. The app draws a page from one style only, so styles
// never mix.
const builtIn=window.HANDWRITING_STYLES,STYLES=new Map(builtIn.map(s=>[s.name,s]));
const styleSamples=name=>{const s=STYLES.get(name);return {...s,glyphs:Object.fromEntries(Object.entries(s.glyphs).map(([key,groups])=>[key,groups.map(g=>trimForm(key,g,s.trimLeadIns))]))}};
let style=builtIn[0].name,learned=styleSamples(style);
// Accept only versions with the recorded stroke and point structure.
function validVersion(v,base){return Array.isArray(v)&&v.length===base.length&&v.every((st,j)=>Array.isArray(st)&&st.length===base[j].length&&st.every(p=>Array.isArray(p)&&p.length===2&&p.every(x=>Number.isFinite(x)&&Math.abs(x)<20)))}
// Check a file from the user and keep only the parts that the app uses.
function readStyle(text){
 const need=(ok,why)=>{if(!ok)throw Error(why)};
 let a;try{a=JSON.parse(text)}catch{}
 need(a&&a.type==='handwriting-studio-style','it is not a style file');
 const name=String(a.name??'').trim().slice(0,80);need(name,'the style has no name');
 const glyphs={},counts={};let samples=0,forms=0;
 for(const [key,groups] of Object.entries(a.glyphs??{})){
  need(key&&key.length<=8&&key!=='__proto__'&&Array.isArray(groups)&&groups.length,'the file is damaged');
  glyphs[key]=groups.map(g=>{
   const first=g?.samples?.[0];
   need(Array.isArray(first)&&first.length&&first.every(st=>Array.isArray(st)&&st.length>1)&&g.samples.every(v=>validVersion(v,first)),'the file is damaged');
   return {n:g.samples.length,medoid:g.samples[g.medoid]?g.medoid:0,samples:g.samples};
  });
  counts[key]=glyphs[key].reduce((n,g)=>n+g.n,0);samples+=counts[key];forms+=groups.length;
 }
 need(samples,'the style has no letters');
 return {type:a.type,version:1,name,kind:a.kind==='cursive'?'cursive':'handwriting',id:String(a.id??name).slice(0,60),samples,labels:Object.keys(glyphs).length,forms,trimLeadIns:a.trimLeadIns!==false,counts,glyphs};
}
function learnKey(c){return c==='’'||c==='‘'?"'":c==='“'||c==='”'?'"':c==='\u2013'||c==='\u2014'?'-':c}
// Normalized units are based on the median x-height of the actual training set.
// Leave heights in a natural band completely untouched; soften only the tails.
const samplesText=n=>n.toLocaleString()+(n===1?' sample':' samples');
const xHeightLetters=/^[acemnorsuvwxz]+$/;
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
function heightScale(height,strength){
 if(!Number.isFinite(height)||height<.25||strength<=0)return 1;
 const edge=clamp(height,.85,1.15);
 return 1+(clamp(edge/height,.80,1.25)-1)*strength/100;
}
function regularizeBody(key,strokes,strength){
 if(!strength)return strokes;
 const b=box(strokes);
 if(xHeightLetters.test(key)){
  // Preserve the baseline/low flourishes and use a common transform for a
  // recorded joined sequence. Never split or independently move joined strokes.
  const baseline=clamp(b.y2,-.15,.15),scale=heightScale(baseline-b.y1,strength);
  if(scale===1)return strokes;
  return strokes.map(st=>st.map(([x,y])=>[x,y<baseline?baseline+(y-baseline)*scale:y]));
 }
 if(key==='i'&&strokes.length===2){
  const bs=strokes.map(st=>box([st]));
  const body=bs[0].y2-bs[0].y1>=bs[1].y2-bs[1].y1?0:1,dot=1-body,B=bs[body],D=bs[dot];
  // A detached dot must be above and distinctly smaller than the body.
  if(D.y2>B.y1+.05||D.y2-D.y1>(B.y2-B.y1)*.40)return strokes;
  const base=B.y2,scale=heightScale(base-B.y1,strength),shift=(B.y1-base)*(scale-1);
  if(scale===1)return strokes;
  return strokes.map((st,j)=>st.map(([x,y])=>[x,j===dot?y+shift:base+(y-base)*scale]));
 }
 if(key==='d'&&strokes.length===1){
  // A one-stroke d usually draws the bowl before ascending the stem.
  // Only apply when the trajectory provides a clear bowl/ascender separation.
  const st=strokes[0],ys=st.map(p=>p[1]),tip=ys.indexOf(Math.min(...ys));
  if(tip<6)return strokes;
  const before=ys.slice(0,tip),bottom=before.indexOf(Math.max(...before));
  if(bottom<3||bottom>tip-3||b.y2-before[bottom]>.20)return strokes;
  const base=before[bottom],bowlTop=Math.min(...before.slice(0,bottom+1)),tipY=ys[tip];
  if(bowlTop-tipY<.28||base-bowlTop<.35)return strokes;
  const scale=heightScale(base-bowlTop,strength);
  const target=Math.max(tipY+.22,base+(bowlTop-base)*scale);
  if(Math.abs(target-bowlTop)<1e-9)return strokes;
  // Lower region scales about its baseline; upper region smoothly connects
  // to the unchanged ascender tip. No separate segments or broken joins.
  return strokes.map(path=>path.map(([x,y])=>[x,y>=base?y:y>=bowlTop?base+(y-base)*(base-target)/(base-bowlTop):tipY+(y-tipY)*(target-tipY)/(bowlTop-tipY)]));
 }
 // Mixed-height joined captures cannot be safely segmented into letters;
 // leave their shape unchanged rather than guess at individual body bounds.
 return strokes;
}
// ---- Stroke variation ----
// New shapes come from the differences between real samples, not from random jitter.
// Each form has a mean shape. Each sample differs from that mean in its own way. The
// app adds a random mix of those differences to the chosen sample, so strokes bend
// where this hand really varies. At 100%, two versions of one sample differ about as
// much as two real samples do.
const normal=r=>clamp(Math.sqrt(-2*Math.log(1-r()))*Math.cos(2*Math.PI*r()),-2,2);
const formDiffs=new WeakMap();
function differences(g){
 let d=formDiffs.get(g);
 if(!d){
  const mean=g.samples[0].map((st,j)=>st.map((_,k)=>[0,1].map(a=>g.samples.reduce((t,s)=>t+s[j][k][a],0)/g.samples.length)));
  formDiffs.set(g,d=g.samples.map(s=>s.map((st,j)=>st.map((p,k)=>[p[0]-mean[j][k][0],p[1]-mean[j][k][1]]))));
 }
 return d;
}
// A form with few samples shows few differences. It borrows the usual size of this
// hand's slow bends: the average height shift, and waves of 1 to BENDS half-turns.
const BENDS=3,wave=(m,k,n)=>m?Math.cos(Math.PI*m*k/(n-1)):1;
const styleBends=new WeakMap();
function usualBends(){
 let out=styleBends.get(learned);
 if(!out){
  const sum=Array.from({length:BENDS+1},()=>[0,0]);let count=0;
  for(const groups of Object.values(learned.glyphs))for(const g of groups){
   if(g.samples.length<4)continue;
   for(const d of differences(g))for(const st of d){
    const n=st.length;if(n<2)continue;count+=1-1/g.samples.length;
    for(let m=0;m<=BENDS;m++)for(const a of [0,1]){const c=st.reduce((t,p,k)=>t+p[a]*wave(m,k,n),0)*(m?2:1)/n;sum[m][a]+=c*c}
   }
  }
  styleBends.set(learned,out=sum.map(v=>v.map(x=>count?Math.sqrt(x/count):0)));
 }
 return out;
}
function varyStrokes(g,strokes,amount,r){
 if(!amount)return strokes;
 const n=g.samples.length,own=(n-1)/(n+1),diffs=differences(g),bends=usualBends();
 const mix=diffs.map(()=>n>1?normal(r)*Math.sqrt(own/(n-1)):0),rest=Math.sqrt(1-own),lift=normal(r)*bends[0][1];
 return strokes.map((st,j)=>{
  let length=0;for(let k=1;k<st.length;k++)length+=Math.hypot(st[k][0]-st[k-1][0],st[k][1]-st[k-1][1]);
  const small=Math.min(1,length/2),turns=bends.slice(1).map(b=>b.map(x=>x*small*normal(r))); // dots stay dots
  return st.map((p,k)=>[0,1].map(a=>{
   let d=a?lift:0;turns.forEach((t,m)=>d+=t[a]*wave(m+1,k,st.length));
   d*=rest;diffs.forEach((s,i)=>d+=mix[i]*s[j][k][a]);
   return p[a]+d*amount;
  }));
 });
}
function makeGlyph(c,seed,size,variation,variants,heightConsistency=75,wiggle=0){
 let r=rng(seed),v=variation/100, key=learnKey(c), groups=learned.glyphs[key];
 if(groups){
  const total=groups.reduce((n,g)=>n+g.n,0);
  // At 100% the empirically observed mixture is used; at zero use only the dominant form.
  let index=0, u=r()*total;
  if(r()<variants/100)for(let i=0;i<groups.length;i++){u-=groups[i].n;if(u<0){index=i;break}}
  const g=groups[index], n=g.samples.length, i=Math.floor(r()*n), draw=g.samples[i], med=g.samples[g.medoid];
  // At 100% this is exactly the chosen sample; at zero it is the most typical one.
  const sampled=draw.map((st,j)=>st.map((p,k)=>[0,1].map(axis=>med[j][k][axis]*(1-v)+p[axis]*v)));
  // A separate random stream: moving the slider bends the same letters further.
  const varied=varyStrokes(g,sampled,wiggle/100,rng(seed^0x2545f491));
  const corrected=regularizeBody(key,varied,heightConsistency);
  const paths=corrected.map(st=>smooth(st.map(([x,y])=>[x*size,y*size])));
  return {paths,b:box(paths.map(p=>p.samples)),x:0,y:0,key,form:index,learned:true};
 }
 const backup=window.FALLBACK_GLYPHS;
 let paths=(backup[c]||backup[key]||backup['?']).map(st=>smooth(st.map(([x,y])=>[x*size,y*size])));
 return {paths,b:box(paths.map(p=>p.samples)),x:0,y:0,key:c,learned:false};
}
// Choose at random among every way to build the word from single letters and
// recorded combinations. Each extra piece makes a split SPLIT times as likely, so
// long natural joins stay common while equal-length splits (qu-ic-k, qu-i-ck) tie.
const SPLIT=.25;
function groupsFor(word,joins,r=rng(1)){
 const chars=Array.from(word);if(!joins)return chars;
 const options=i=>{const out=[1];for(let n=2;n<=Math.min(4,chars.length-i);n++){const k=chars.slice(i,i+n).join('');if(/^[a-z]+$/.test(k)&&learned.counts[k]>=3)out.push(n)}return out};
 // total[i]: combined weight of all ways to build the rest of the word from i.
 const total=Array(chars.length+1).fill(1);
 for(let i=chars.length-1;i>=0;i--){total[i]=options(i).reduce((t,n)=>t+SPLIT*total[i+n],0)}
 const out=[];
 for(let i=0;i<chars.length;){
  let u=r()*total[i],pick=1;
  for(const n of options(i)){pick=n;u-=SPLIT*total[i+n];if(u<0)break}
  out.push(chars.slice(i,i+pick).join(''));i+=pick;
 }
 return out;
}
const pointSeg=(px,py,ax,ay,bx,by)=>{let dx=bx-ax,dy=by-ay,t=Math.max(0,Math.min(1,((px-ax)*dx+(py-ay)*dy)/(dx*dx+dy*dy||1)));return (px-ax-t*dx)**2+(py-ay-t*dy)**2};
function segnear(a,b,c,d,limit){if(Math.max(a[0],b[0])+limit<Math.min(c[0],d[0])||Math.max(c[0],d[0])+limit<Math.min(a[0],b[0])||Math.max(a[1],b[1])+limit<Math.min(c[1],d[1])||Math.max(c[1],d[1])+limit<Math.min(a[1],b[1]))return false;let cross=(p,q,r)=>(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]);let s1=cross(a,b,c),s2=cross(a,b,d),s3=cross(c,d,a),s4=cross(c,d,b);if(s1*s2<0&&s3*s4<0)return true;let l=limit*limit;return pointSeg(...a,...c,...d)<l||pointSeg(...b,...c,...d)<l||pointSeg(...c,...a,...b)<l||pointSeg(...d,...a,...b)<l}
function globalBox(g){return {x1:g.b.x1+g.x,x2:g.b.x2+g.x,y1:g.b.y1+g.y,y2:g.b.y2+g.y}}
function collide(a,b,pen){pen+=CLEARANCE;let A=globalBox(a),B=globalBox(b);if(A.x2+pen<=B.x1||B.x2+pen<=A.x1||A.y2+pen<=B.y1||B.y2+pen<=A.y1)return false;
 // Only segments inside the other shape's box (plus pen) can touch it.
 const near=(g,O)=>{const out=[];for(const p of g.paths){const t=p.samples;for(let i=1;i<t.length;i++){const u=[t[i-1][0]+g.x,t[i-1][1]+g.y],v=[t[i][0]+g.x,t[i][1]+g.y];if(Math.max(u[0],v[0])+pen<O.x1||Math.min(u[0],v[0])-pen>O.x2||Math.max(u[1],v[1])+pen<O.y1||Math.min(u[1],v[1])-pen>O.y2)continue;out.push([u,v])}}return out};
 const aa=near(a,B);if(!aa.length)return false;const bb=near(b,A);
 for(const u of aa)for(const v of bb)if(segnear(u[0],u[1],v[0],v[1],pen))return true;
 return false}
// Rightmost contact of two line segments at a proposed vertical offset.
// Their Minkowski difference is a parallelogram, enlarged by an ink-radius
// disk. Intersect this expanded region with the horizontal translation axis.
// This finds FIRST contact from the right rather than stepping over a collision.
function diskEdge(x1,y1,x2,y2,r){
 if(Math.min(y1,y2)>r||Math.max(y1,y2)<-r)return -Infinity;
 if(Math.abs(y2-y1)<1e-10)return Math.max(x1,x2)+Math.sqrt(Math.max(0,r*r-y1*y1));
 const m=(x2-x1)/(y2-y1),lo=Math.max(-r,Math.min(y1,y2)),hi=Math.min(r,Math.max(y1,y2));
 const y=Math.max(lo,Math.min(hi,r*m/Math.hypot(1,m)));
 return x1+(y-y1)*m+Math.sqrt(Math.max(0,r*r-y*y));
}
function firstContact(letters,g,dy,r,orderFloor){
 let limit=orderFloor;
 for(const a of letters){
  const A=globalBox(a),B=g.b;
  if(A.x2-B.x1+r<=limit||A.y2+r<B.y1+dy||B.y2+dy+r<A.y1)continue;
  for(const p of a.paths)for(const q of g.paths){
   const aa=p.samples,bb=q.samples;
   for(let i=1;i<aa.length;i++){
    const ax=aa[i-1][0]+a.x,ay=aa[i-1][1]+a.y,bx=aa[i][0]+a.x,by=aa[i][1]+a.y;
    const aymin=Math.min(ay,by),aymax=Math.max(ay,by),axmax=Math.max(ax,bx);
    if(axmax-B.x1+r<=limit||aymin>B.y2+dy+r||B.y1+dy>aymax+r)continue;
    for(let j=1;j<bb.length;j++){
     const cx=bb[j-1][0],cy=bb[j-1][1]+dy,dx=bb[j][0],dy2=bb[j][1]+dy;
     if(axmax-Math.min(cx,dx)+r<=limit||aymin>Math.max(cy,dy2)+r||Math.min(cy,dy2)>aymax+r)continue;
     const u=ax-cx,v=ay-cy,w=bx-cx,z=by-cy,h=bx-dx,k=by-dy2,l=ax-dx,n=ay-dy2;
     limit=Math.max(limit,diskEdge(u,v,w,z,r),diskEdge(w,z,h,k,r),diskEdge(h,k,l,n,r),diskEdge(l,n,u,v,r));
    }
   }
  }
 }
 return limit;
}
function makeWord(word,seed,size,s){
 let r=rng(seed),letters=[],maxx=0;
 for(const c of groupsFor(word,s.joins??true,rng(seed^0x5bd1e995))){
  let g=makeGlyph(c,Math.floor(r()*4294967295),size,s.variation,s.variants,s.heightConsistency??75,s.wiggle??0);
  if(!letters.length){g.x=-g.b.x1;letters.push(g);maxx=globalBox(g).x2;continue}
  const prev=letters.at(-1),safe=maxx+s.pen+CLEARANCE+size*.11-g.b.x1;
  const rad=s.pen+CLEARANCE+.001;
  // Broad joined units may have empty interlocking regions. Preserve reading order
  // by limiting their horizontal nesting; at natural tracking use a small ink gap.
  // Marks such as periods and commas stay to the right of the letter, not below it.
  const floor=/^[.,;:!?]$/.test(c)?maxx-g.b.x1:prev.x+Math.max(size*.16,(prev.b.x2-prev.b.x1)*.63);
  const naturalContact=firstContact(letters,g,0,rad,floor);
  const normal=Math.min(safe,naturalContact+size*.055);
  g.x=normal+size*.16*Math.max(0,(s.tracking-100)/80);g.y=0;
  if(letters.some(a=>collide(a,g,s.pen)))g.x=safe;
  if(s.tracking<100){
   const intensity=1-s.tracking/100,maxShift=size*.28;
   const offsets=[0];for(let k=1;k<=6;k++)offsets.push(k*maxShift/6,-k*maxShift/6);
   const choices=offsets.map(y=>({y,contact:firstContact(letters,g,y,rad,floor)}));
   let tightest=Math.min(...choices.map(c=>c.contact));
   // Interpolate toward maximum squeeze. Use the smallest vertical movement
   // that permits the requested x; all candidates stop before first ink contact.
   const target=normal-intensity*Math.max(0,normal-tightest);
   const feasible=choices.filter(c=>c.contact<=target+1e-7);
   let best=feasible.length?feasible[0]:choices.reduce((a,b)=>a.contact<=b.contact?a:b);
   g.x=Math.max(target,best.contact);g.y=best.y;
   // Independent conservative check for numerical edge cases. Never keep
   // an intersecting result, even if the contact formula or rounding fails.
   if(letters.some(a=>collide(a,g,s.pen))){
    g.x=safe;g.y=0;
   }
  }
  letters.push(g);maxx=Math.max(maxx,globalBox(g).x2);
 }
 let bs=letters.map(globalBox);let b={x1:Math.min(...bs.map(b=>b.x1)),x2:Math.max(...bs.map(b=>b.x2)),y1:Math.min(...bs.map(b=>b.y1)),y2:Math.max(...bs.map(b=>b.y2))};
 return {letters,b,text:word,seed}
}
// Words are immutable once made, so typing or changing the page only builds new ones.
const wordCache=new Map();
function cachedWord(word,seed,size,s){
 const config=[size,s.pen,s.variation,s.variants,s.heightConsistency,s.wiggle,s.tracking,s.joins].join();
 let words=wordCache.get(config);
 if(!words){if(wordCache.size>1)wordCache.delete(wordCache.keys().next().value);wordCache.set(config,words=new Map())}
 const key=seed+' '+word;let w=words.get(key);
 if(!w)words.set(key,w=makeWord(word,seed,size,s));
 return w;
}
const defaults=[[.025,.025],[.975,.025],[.975,.975],[.025,.975]],MAX_POINTS=32;
let poly=defaults.map(a=>a.slice()),editing=false,drag=-1,activeVertex=-1,baseSeed=60422,selected=new Set(),locked=new Set(),seeds={},rendered=[],effectiveSize=5,history=[],future=[],lastText=$('text').value;
function settings(){let val=id=>Number($(id).value);return {W:Math.max(40,Math.min(500,val('width')||150)),H:Math.max(40,Math.min(500,val('height')||115)),shape:$('shape').value,margin:val('margin'),pen:val('pen'),size:val('size'),variation:val('variation'),variants:val('variants'),heightConsistency:val('heightConsistency'),wiggle:val('wiggle'),wordgap:val('wordgap'),tracking:val('tracking'),lines:val('lines'),fit:$('fit').checked,lineMm:$('linePreset').value==='auto'?0:clamp(val('lineMm')||7.14,3,25),firstLine:Math.max(0,val('firstLine')||0),leftEdge:Math.max(0,val('leftEdge')||0),joins:$('joins').checked}}
function intervals(y,s){const {W,H,shape}=s;if(y<0||y>H)return [];if(shape==='rectangle')return [[0,W]];if(shape==='circle'){let a=Math.sqrt(Math.max(0,1-((y-H/2)/(H/2))**2));return [[W*(1-a)/2,W*(1+a)/2]]}let xs=[];for(let i=0;i<poly.length;i++){let [a,b]=poly[i],[c,d]=poly[(i+1)%poly.length];b*=H;d*=H;if((b<=y&&y<d)||(d<=y&&y<b))xs.push(W*(a+(c-a)*(y-b)/(d-b)))}xs.sort((a,b)=>a-b);let out=[];for(let i=0;i+1<xs.length;i+=2)out.push([xs[i],xs[i+1]]);return out}
function usable(y1,y2,s){let m=s.margin+s.pen/2+FLAT_TOL+.002;let top=y1-m,bottom=y2+m;let ys=[top,bottom];if(s.shape==='circle')ys.push((top+bottom)/2);if(s.shape==='polygon')for(let p of poly){let y=p[1]*s.H;if(y>top&&y<bottom)ys.push(y-.00001,y+.00001)}let a=intervals(ys[0],s);for(let y of ys.slice(1)){let bs=intervals(y,s),out=[];for(let x of a)for(let b of bs){let left=Math.max(x[0],b[0]),right=Math.min(x[1],b[1]);if(right>left)out.push([left,right])}a=out}return a.map(([l,r])=>[l+m,r-m]).filter(([l,r])=>l<r)}
function tokens(){let out=[],idx=0;const src=$('text').value;for(let m of src.matchAll(/[^\s]+|\n/g)){if(m[0]==='\n')out.push({newline:true});else out.push({id:idx++,text:m[0],start:m.index,end:m.index+m[0].length})}return out}
// Compose one coherent row at a time. Use a common ink envelope and a
// uniform, collision-safe baseline interval for the entire text. A word's
// ascenders/descenders can no longer force a partially filled row to wrap
// early or make an empty row appear when adjacent lines approach each other.
// With s.lineMm set, baselines sit at exact distances to match ruled paper and
// tall letters may reach into the line above, as they do in real writing.
function rowIntervals(y,top,bottom,s,size){
 if(!s.lineMm)return usable(y+top,y+bottom,s);
 return usable(y-size,y,s).map(([l,r])=>[Math.max(l,s.leftEdge+s.pen/2),r]).filter(([l,r])=>l<r);
}
// Text that runs past the bottom continues on another page of the same shape.
// singlePage stops early instead, for testing whether a size fits.
function layout(s,size,singlePage=false){
 const items=tokens(),placed=[],words=[];
 const gap=size*.52*s.wordgap/100+s.pen+CLEARANCE;
 const capacity=s.W*(s.H/(size*1.85)+1);let used=0;
 for(const item of items){
  if(item.newline)continue;
  const seed=seeds[item.id]??((baseSeed+item.id*41929)>>>0);
  const w={...cachedWord(item.text,seed,size,s),...item,size};words.push(w);
  used+=w.b.x2-w.b.x1;if(singlePage&&used>capacity)return {overflow:1};
 }
 let top=-size*1.55,bottom=size*.30;
 for(const w of words){top=Math.min(top,w.b.y1);bottom=Math.max(bottom,w.b.y2)}
 const safeStep=bottom-top+s.pen+CLEARANCE+.002;
 const step=s.lineMm||Math.max(size*2.2+s.pen,safeStep)*Math.max(1,s.lines/220);
 const first=s.lineMm?s.firstLine:s.margin+s.pen/2+FLAT_TOL+.003-top;
 const below=s.lineMm?0:bottom;
 let y=first,line=0,page=0,cursor=null,count=0;
 let ints=rowIntervals(y,top,bottom,s,size);
 const fits=()=>y+below+s.margin+s.pen/2<=s.H+.001;
 const advance=()=>{y+=step;line++;cursor=null;ints=rowIntervals(y,top,bottom,s,size)};
 const turn=()=>{page++;line++;y=first;cursor=null;ints=rowIntervals(y,top,bottom,s,size)};
 for(const item of items){
  if(item.newline){advance();continue}
  const w=words[count],width=w.b.x2-w.b.x1;
  let found=false,fresh=false;
  while(!found){
   if(!fits()){
    // A word that does not fit on an entirely empty page will never fit.
    if(singlePage||fresh)break;
    turn();fresh=true;continue;
   }
   for(const [left,right] of ints){
    const x=Math.max(cursor??left,left);
    if(x+width>right+1e-7)continue;
    placed.push({...w,x:x-w.b.x1,y,line,page,slot:[left,right]});
    cursor=x+width+gap;found=true;break;
   }
   if(!found)advance();
  }
  if(!found)break;
  count++;
 }
 // Reserve each word's original region, not its current ink width. A rewrite
 // can use some of the existing gap or unused row end, but never move its neighbors.
 const minGap=s.pen+CLEARANCE+size*.12,extra=Math.max(0,(step-(bottom-top)-s.pen-CLEARANCE)/2);
 for(let i=0;i<placed.length;i++){
  const w=placed[i],next=placed[i+1],left=w.x+w.b.x1,inkRight=w.x+w.b.x2;
  const right=next&&next.line===w.line?Math.min(w.slot[1],next.x+next.b.x1-minGap):w.slot[1];
  w.rewriteRegion={left,right:Math.max(inkRight,right),top:top-extra,bottom:bottom+extra};
 }
 return {placed,overflow:words.length-count,step,safeStep,manualBreaks:items.filter(t=>t.newline).length};
}
function snapshot(){return {style,formsRev,baseSeed,seeds:{...seeds},locked:[...locked],selected:[...selected],rendered:rendered.slice(),effectiveSize,over,packedPen,layoutStep,safeStep,fitFailed,manualBreaks,poly:poly.map(p=>p.slice()),settings:Object.fromEntries(['text','width','height','shape','margin','pen','size','variation','variants','heightConsistency','wiggle','wordgap','tracking','lines','linePreset','lineMm','firstLine','leftEdge'].map(id=>[id,$(id).value])),fit:$('fit').checked,joins:$('joins').checked}}
function restore(a){if(timer){clearTimeout(timer);timer=null}if(a.style!==style&&STYLES.has(a.style))useStyle(a.style);baseSeed=a.baseSeed;seeds=a.seeds;locked=new Set(a.locked);selected=new Set(a.selected);rendered=a.rendered;effectiveSize=a.effectiveSize;over=a.over;packedPen=a.packedPen??.3;layoutStep=a.layoutStep??0;safeStep=a.safeStep??layoutStep;fitFailed=a.fitFailed??false;manualBreaks=a.manualBreaks??0;poly=a.poly;activeVertex=-1;drag=-1;for(let [id,v] of Object.entries(a.settings))$(id).value=v;$('fit').checked=a.fit;$('joins').checked=a.joins??true;if($('shape').value!=='polygon')editing=false;lastText=$('text').value;draw();updateValues();if((a.formsRev??0)!==formsRev)reflow()}
function pushHistory(a){history.push(a);if(history.length>50)history.shift();future=[]}
function checkpoint(){flushLayout();typingUntil=0;pushHistory(snapshot())}
// One undo step per burst of typing. The textarea already holds the new text
// when 'input' fires, so pair the not-yet-updated drawing with the previous text.
let typingUntil=0;
function checkpointTyping(){
 if(Date.now()>typingUntil){const a=snapshot();a.settings.text=lastText;pushHistory(a)}
 typingUntil=Date.now()+1000;
}
function updateValues(){let s=settings();for(let k of ['margin','pen','size'])$(k+'Val').textContent=(k==='pen'?s[k].toFixed(2):s[k].toFixed(1))+' mm';for(let k of ['variation','variants','heightConsistency','wiggle','wordgap','lines'])$(k+'Val').textContent=s[k]+'%';
 $('linesVal').textContent=layoutStep.toFixed(1)+' mm';$('sizeNumber').value=s.size;$('lineNumber').value=Number($('lineMm').value).toFixed(2);
 const ruled=s.lineMm>0;$('autoLines').hidden=ruled;$('ruledLines').hidden=!ruled;$('fit').disabled=ruled;
 $('lineHint').textContent=ruled&&safeStep>s.lineMm+.05?'Tall and hanging letters can reach neighboring lines at this size, as in ordinary handwriting. For no contact at all, use about '+Math.max(1,Math.floor(s.size*s.lineMm/safeStep*20)/20)+' mm letters.':ruled?'Letters stay clear of the lines above and below.':'';
 $('pageSize').value=[...$('pageSize').options].find(o=>o.value===s.W+'x'+s.H)?.value??'custom';
 $('penNumber').value=s.pen.toFixed(2);$('trackingVal').textContent=s.tracking===0?'Max squeeze':s.tracking===100?'Natural':s.tracking+'%';updatePolygonControls()}
const pageOf=w=>w.page??0,pageCount=()=>rendered.reduce((n,w)=>Math.max(n,pageOf(w)+1),1);
let saveFailed=false;
let formsRev=0; // changes whenever edited letter forms are saved
let over=0,currentPage=0,fitFailed=false,packedPen=.3,layoutStep=0,safeStep=0,manualBreaks=0;
function reflow(penAtLayout=settings().pen){
 const s={...settings(),pen:penAtLayout};effectiveSize=s.size;
 const MIN=Math.min(1.5,s.size);let out=null;fitFailed=false;
 // Shrink to fit one page if that stays legible; otherwise keep the chosen size and add pages.
 // Exact line distances also keep the chosen size.
 if(s.fit&&!s.lineMm){
  out=layout(s,effectiveSize,true);
  if(out.overflow&&layout(s,MIN,true).overflow)fitFailed=true;
  else while(out.overflow&&effectiveSize>MIN){effectiveSize=Math.max(MIN,effectiveSize*.90);out=layout(s,effectiveSize,true)}
 }
 if(!out||out.overflow){effectiveSize=s.size;out=layout(s,effectiveSize)}
 rendered=out.placed;over=out.overflow;packedPen=s.pen;layoutStep=out.step;safeStep=out.safeStep;manualBreaks=out.manualBreaks;draw();updateValues();
}
function updateOutputStatus(){
 const s=settings(),wider=s.pen>packedPen+1e-6;
 const fallback=rendered.reduce((n,w)=>n+w.letters.filter(l=>!l.learned).length,0);
 const pages=pageCount(),chars=$('text').value.length.toLocaleString();
 const message=over?over+' words were left out: a word is too wide for the writing area. Use smaller letters or a wider area.':rendered.length+' words · '+chars+' characters'+(pages>1?' · '+pages+' pages'+(fitFailed?' (too long to shrink onto one)':''):'');
 $('status').textContent=message+(fallback?' · '+fallback+' characters have no samples and use the backup alphabet.':'')+(wider?' · Wider pen may cause ink overlap; adjust tracking to refit if needed.':'')+(saveFailed?' · Autosave is unavailable in this browser; export before closing.':'');
 $('status').className=over||wider||saveFailed?'warning':'';
 $('scaleStatus').textContent=`${s.W} × ${s.H} mm  ·  ${effectiveSize.toFixed(2)} mm letters  ·  ${layoutStep.toFixed(2)} mm between lines  ·  ${s.pen.toFixed(2)} mm pen`;
}
// Pen width is strictly a paint operation. It does not call reflow,
// regenerate glyphs, alter word positions, or change the page scale.
function paintPen(){
 const pen=settings().pen;
 for(const path of $('paper').querySelectorAll('.word path'))path.setAttribute('stroke-width',pen);
 updateValues();updateOutputStatus();queueSave();
}
function el(tag,attrs={},parent=$('paper')){let e=document.createElementNS(ns,tag);for(let [k,v] of Object.entries(attrs))e.setAttribute(k,v);parent.appendChild(e);return e}
// Ruled-paper lines are a preview aid only and are never exported.
function drawGuides(s){
 if(!s.lineMm)return;
 const g=el('g',{'pointer-events':'none','stroke-width':.18});
 for(let y=s.firstLine;y<=s.H;y+=s.lineMm)el('path',{d:`M0 ${fmt(y)}H${s.W}`,stroke:'#9cc3e0'},g);
 if(s.leftEdge>0)el('path',{d:`M${s.leftEdge} 0V${s.H}`,stroke:'#e3a3a3'},g);
}
function updatePages(){
 const n=pageCount();$('pages').hidden=n<2;$('pageLabel').textContent='Page '+(currentPage+1)+' of '+n;
 $('prevPage').disabled=currentPage<1;$('nextPage').disabled=currentPage>=n-1;
 $('download').textContent=n>1?'Export page '+(currentPage+1):'Export SVG';
}
function draw(){let svg=$('paper'),s=settings();svg.replaceChildren();svg.setAttribute('viewBox',`0 0 ${s.W} ${s.H}`);svg.setAttribute('width',s.W+'mm');svg.setAttribute('height',s.H+'mm');svg.style.aspectRatio=s.W+'/'+s.H;svg.classList.toggle('editing',editing);
 if(s.shape==='rectangle')el('rect',{x:.3,y:.3,width:s.W-.6,height:s.H-.6,fill:'#fafbf8',stroke:'#91aca9','stroke-width':.3,'stroke-dasharray':'1.5 1'});
 if(s.shape==='circle')el('ellipse',{cx:s.W/2,cy:s.H/2,rx:s.W/2-.3,ry:s.H/2-.3,fill:'#fafbf8',stroke:'#91aca9','stroke-width':.3,'stroke-dasharray':'1.5 1'});
 if(s.shape==='polygon')el('polygon',{points:poly.map(([x,y])=>[x*s.W,y*s.H].join(',')).join(' '),fill:'#fafbf8',stroke:'#91aca9','stroke-width':.3,'stroke-dasharray':'1.5 1'});
 currentPage=clamp(currentPage,0,pageCount()-1);
 drawGuides(s);
 for(let w of rendered){if(pageOf(w)!==currentPage)continue;let g=el('g',{class:'word'+(selected.has(w.id)?' selected':'')+(locked.has(w.id)?' locked':''),'data-id':w.id});el('rect',{class:'selectrect',x:w.x+w.b.x1-.35,y:w.y+w.b.y1-.35,width:w.b.x2-w.b.x1+.7,height:w.b.y2-w.b.y1+.7,rx:.25},g);for(let l of w.letters)for(let p of l.paths)el('path',{d:p.d,transform:`translate(${fmt(w.x+l.x)} ${fmt(w.y+l.y)})`,fill:'none',stroke:'#203b42','stroke-width':s.pen,'stroke-linecap':'round','stroke-linejoin':'round','pointer-events':'none'},g)}
 if(editing&&s.shape==='polygon'){
  if(poly.length<MAX_POINTS)poly.forEach(([x,y],i)=>{
   const [nx,ny]=poly[(i+1)%poly.length],cx=(x+nx)*s.W/2,cy=(y+ny)*s.H/2;
   if(Math.hypot((nx-x)*s.W,(ny-y)*s.H)<6)return;
   const g=el('g',{'data-edge':i,class:'edgeHandle'});
   el('circle',{cx,cy,r:3.2,fill:'transparent'},g);
   el('circle',{cx,cy,r:1.85,fill:'#fff',stroke:'#236d66','stroke-width':.32},g);
   el('path',{d:`M${cx-1} ${cy}h2 M${cx} ${cy-1}v2`,stroke:'#236d66','stroke-width':.33,'stroke-linecap':'round','pointer-events':'none'},g);
  });
  poly.forEach(([x,y],i)=>{
   const cx=x*s.W,cy=y*s.H,g=el('g',{'data-vertex':i,class:'vertexTarget'});
   el('circle',{cx,cy,r:3.4,fill:'transparent'},g);
   el('circle',{cx,cy,r:1.75,class:'handle'+(i===activeVertex?' current':'')},g);
  });
 }
 updatePages();updatePolygonControls();$('selection').textContent=selected.size?selected.size+' selected · '+[...selected].filter(x=>locked.has(x)).length+' locked':'No words selected';$('rewrite').disabled=!([...selected].some(x=>!locked.has(x)));$('lock').disabled=!selected.size;$('clear').disabled=!selected.size;$('undo').disabled=!history.length;$('redo').disabled=!future.length;updateOutputStatus();queueSave()}
function svgDocument(s,words,points,includeBoundary=true){
 const items=words.map(w=>'<g id="word-'+w.id+'">'+w.letters.map((l,i)=>'<g id="word-'+w.id+'-unit-'+i+'">'+l.paths.map(p=>'<path d="'+p.d+'" transform="translate('+fmt(w.x+l.x)+' '+fmt(w.y+l.y)+')"/>').join('')+'</g>').join('')+'</g>').join('');
 let boundary='';
 if(s.shape==='rectangle')boundary='<rect x="0" y="0" width="'+s.W+'" height="'+s.H+'"/>';
 else if(s.shape==='circle')boundary='<ellipse cx="'+s.W/2+'" cy="'+s.H/2+'" rx="'+s.W/2+'" ry="'+s.H/2+'"/>';
 else boundary='<polygon points="'+points.map(([x,y])=>fmt(x*s.W)+','+fmt(y*s.H)).join(' ')+'"/>';
 return '<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" width="'+s.W+'mm" height="'+s.H+'mm" viewBox="0 0 '+s.W+' '+s.H+'">'+
 (includeBoundary?'<g id="writing-boundary" inkscape:groupmode="layer" inkscape:label="Writing boundary" fill="none" stroke="#91aca9" stroke-width="0.2" stroke-dasharray="1.5 1">'+boundary+'</g>':'')+
 '<g id="handwriting" inkscape:groupmode="layer" inkscape:label="Handwriting" fill="none" stroke="#203b42" stroke-width="'+s.pen+'" stroke-linecap="round" stroke-linejoin="round">'+items+'</g></svg>';
}
function exportSVG(){
 if(timer){clearTimeout(timer);timer=null;reflow(pendingPen)}
 let xml=svgDocument(settings(),rendered.filter(w=>pageOf(w)===currentPage),poly,$('includeBoundary').checked);
 let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([xml],{type:'image/svg+xml'}));a.download=pageCount()>1?'handwriting-page-'+(currentPage+1)+'.svg':'handwriting.svg';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
// Compare emitted geometry, not a changed random seed.
function wordSignature(w){return JSON.stringify(w.letters.map(l=>[fmt(w.x+l.x),fmt(w.y+l.y),l.paths.map(p=>p.d)]))}
function findRewriteCandidate(w,others,s,nextSeed=()=>(Math.random()*4294967295)>>>0){
 const region=w.rewriteRegion??{left:w.x+w.b.x1,right:w.slot[1],top:w.b.y1-.12*w.size,bottom:w.b.y2+.12*w.size};
 const oldSig=wordSignature(w);
 // With all variation controls zero and no combinations there is exactly one draw.
 // Still try once, because the current word may have been composed with other settings.
 const tries=s.variation===0&&s.variants===0&&s.wiggle===0&&!s.joins?1:64;
 for(let k=0;k<tries;k++){
  const seed=nextSeed(),a=makeWord(w.text,seed,w.size,s);
  const x=region.left-a.b.x1;
  if(x+a.b.x2>region.right+1e-7||a.b.y1<region.top-1e-7||a.b.y2>region.bottom+1e-7)continue;
  const candidate={...w,...a,x,y:w.y,rewriteRegion:region};
  if(wordSignature(candidate)===oldSig)continue;
  if(!rowIntervals(w.y,a.b.y1,a.b.y2,s,w.size).some(([l,r])=>region.left>=l-1e-6&&x+a.b.x2<=r+1e-6))continue;
  const candidateBounds={x1:x+a.b.x1,x2:x+a.b.x2,y1:w.y+a.b.y1,y2:w.y+a.b.y2};
  const pad=s.pen+CLEARANCE+.005;
  const nearby=others.filter(z=>candidateBounds.x2+pad>=z.x+z.b.x1&&candidateBounds.x1-pad<=z.x+z.b.x2&&candidateBounds.y2+pad>=z.y+z.b.y1&&candidateBounds.y1-pad<=z.y+z.b.y2);
  if(nearby.some(z=>a.letters.some(l=>z.letters.some(m=>collide({...l,x:l.x+x,y:l.y+w.y},{...m,x:m.x+z.x,y:m.y+z.y},s.pen+.005)))))continue;
  return candidate;
 }
 return null;
}
function rewrite(){
 if(timer){clearTimeout(timer);timer=null;reflow(pendingPen)}
 const s=settings();let n=0,attempted=0;
 for(let i=0;i<rendered.length;i++){
  const w=rendered[i];if(!selected.has(w.id)||locked.has(w.id))continue;
  attempted++;
  const candidate=findRewriteCandidate(w,rendered.filter(z=>z.id!==w.id&&pageOf(z)===pageOf(w)),s);
  if(!candidate)continue;
  if(n===0)checkpoint(); // no empty undo entries when no distinct draw fits
  rendered[i]=candidate;seeds[w.id]=candidate.seed;n++;
 }
 draw();
 const skipped=attempted-n;
 const msg=n?(n===1?'1 word rewritten in place.':n+' words rewritten in place.')+(skipped?' '+skipped+' unchanged: no distinct form fit.':''):'No distinct alternative fits the reserved space. Try more variation, a smaller pen, or more spacing.';
 $('status').textContent=msg;$('status').className=skipped?'warning':'';
 return {n,msg,skipped};
}
$('paper').addEventListener('click',e=>{if(editing)return;let g=e.target.closest('[data-id]');if(!g)return;let id=Number(g.dataset.id);selected.has(id)?selected.delete(id):selected.add(id);draw()});
$('selectText').onclick=()=>{let a=$('text').selectionStart,b=$('text').selectionEnd;selected=new Set(tokens().filter(t=>!t.newline&&t.start<b&&t.end>a).map(t=>t.id));draw()};
$('clear').onclick=()=>{selected.clear();draw()};$('lock').onclick=()=>{checkpoint();for(let id of selected)locked.has(id)?locked.delete(id):locked.add(id);draw()};$('rewrite').onclick=rewrite;
$('reroll').onclick=()=>{if(!locked.size){checkpoint();baseSeed=(Math.random()*4294967295)>>>0;seeds={};reflow();return;}let before=new Set(selected);selected=new Set(rendered.map(w=>w.id).filter(id=>!locked.has(id)));const result=rewrite();if(result.n&&history.length)history.at(-1).selected=[...before];selected=before;draw();$('status').textContent=result.msg;$('status').className=result.skipped?'warning':''};
$('undo').onclick=()=>{flushLayout();typingUntil=0;if(history.length){future.push(snapshot());restore(history.pop())}};$('redo').onclick=()=>{flushLayout();typingUntil=0;if(future.length){history.push(snapshot());restore(future.pop())}};$('download').onclick=exportSVG;
function flushLayout(){if(timer){clearTimeout(timer);timer=null;reflow(pendingPen)}}
function updatePolygonControls(){
 const shape=$('shape').value,open=editing&&shape==='polygon';
 $('editPolygon').disabled=shape==='circle';
 $('editPolygon').textContent=open?'Done editing boundary':shape==='rectangle'?'Customize rectangle points':'Edit polygon points';
 $('polygonTools').hidden=!open;
 $('vertexCount').textContent=poly.length+' points';
 $('addVertex').disabled=poly.length>=MAX_POINTS;
 $('removeVertex').disabled=poly.length<=3||activeVertex<0||activeVertex>=poly.length;
}
function resetPoly(){poly=defaults.map(p=>p.slice());activeVertex=-1;drag=-1;}
function addPoint(i){
 if(poly.length>=MAX_POINTS)return false;
 const a=poly[i],b=poly[(i+1)%poly.length];
 if(!a||!b||Math.hypot(a[0]-b[0],a[1]-b[1])<.008)return false;
 flushLayout();checkpoint();poly.splice(i+1,0,mid(a,b));activeVertex=i+1;reflow();
 return true;
}
function longestEdge(){
 const s=settings();let best=-1,len=0;
 poly.forEach((a,i)=>{const b=poly[(i+1)%poly.length],d=Math.hypot((a[0]-b[0])*s.W,(a[1]-b[1])*s.H);if(d>len){len=d;best=i}});
 return best;
}
// Prevent dragged vertices from creating a self-intersecting writing boundary.
// Concave simple polygons remain fully editable.
function simplePolygon(points){
 const orient=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
 const on=(a,b,c)=>Math.abs(orient(a,b,c))<1e-9&&c[0]>=Math.min(a[0],b[0])-1e-9&&c[0]<=Math.max(a[0],b[0])+1e-9&&c[1]>=Math.min(a[1],b[1])-1e-9&&c[1]<=Math.max(a[1],b[1])+1e-9;
 const hit=(a,b,c,d)=>{const o1=orient(a,b,c),o2=orient(a,b,d),o3=orient(c,d,a),o4=orient(c,d,b);return (o1*o2<0&&o3*o4<0)||on(a,b,c)||on(a,b,d)||on(c,d,a)||on(c,d,b)};
 let n=points.length,area=0;
 for(let i=0;i<n;i++){
  const a=points[i],b=points[(i+1)%n];if(Math.hypot(a[0]-b[0],a[1]-b[1])<.004)return false;
  area+=a[0]*b[1]-a[1]*b[0];
  for(let j=i+2;j<n;j++){if(i===0&&j===n-1)continue;if(hit(a,b,points[j],points[(j+1)%n]))return false}
 }
 return Math.abs(area)>.0001;
}
$('editPolygon').onclick=()=>{
 flushLayout();
 if($('shape').value==='rectangle'){
  checkpoint();resetPoly();$('shape').value='polygon';editing=true;reflow();return;
 }
 editing=!editing;activeVertex=-1;draw();
};
$('addVertex').onclick=()=>addPoint(longestEdge());
$('removeVertex').onclick=()=>{
 if(poly.length<=3||activeVertex<0)return;
 const next=poly.filter((_,i)=>i!==activeVertex);
 if(!simplePolygon(next)){$('status').textContent='This point cannot be removed without crossing the boundary.';return}
 flushLayout();checkpoint();poly=next;activeVertex=-1;reflow();
};
$('resetPolygon').onclick=()=>{flushLayout();checkpoint();resetPoly();reflow()};
function coords(e){let svg=$('paper'),pt=svg.createSVGPoint();pt.x=e.clientX;pt.y=e.clientY;return pt.matrixTransform(svg.getScreenCTM().inverse())}
$('paper').addEventListener('pointerdown',e=>{
 if(!editing)return;
 const handle=e.target.closest('[data-edge],[data-vertex]');if(!handle)return;
 e.preventDefault();
 if(handle.dataset.edge!==undefined){addPoint(Number(handle.dataset.edge));return}
 flushLayout();checkpoint();drag=Number(handle.dataset.vertex);activeVertex=drag;$('paper').setPointerCapture(e.pointerId);draw();
});
let timer,pendingPen=.3;function schedule(){clearTimeout(timer);pendingPen=settings().pen;timer=setTimeout(()=>{timer=null;reflow(pendingPen)},70)}
$('paper').addEventListener('pointermove',e=>{
 if(drag<0)return;let p=coords(e),s=settings();let proposed=poly.map(a=>a.slice());
 proposed[drag]=[Math.max(.01,Math.min(.99,p.x/s.W)),Math.max(.01,Math.min(.99,p.y/s.H))];
 if(!simplePolygon(proposed))return;poly=proposed;draw();schedule();
});
function finishDrag(){if(drag<0)return;drag=-1;clearTimeout(timer);timer=null;reflow()}
$('paper').addEventListener('pointerup',finishDrag);$('paper').addEventListener('pointercancel',finishDrag);
for(let id of ['width','height','shape','margin','size','variation','variants','heightConsistency','wiggle','wordgap','tracking','lines','lineMm','firstLine','leftEdge','fit','joins']){
 $(id).addEventListener('input',()=>{if(id==='shape'&&$('shape').value!=='polygon'){editing=false;activeVertex=-1}updateValues();schedule()})
}
$('sizeNumber').addEventListener('change',()=>{$('size').value=Number($('sizeNumber').value)||5;updateValues();schedule()});
$('lineMm').addEventListener('input',()=>{$('linePreset').value='custom'});
$('lineNumber').addEventListener('change',()=>{$('lineMm').value=Number($('lineNumber').value)||7.14;$('linePreset').value='custom';updateValues();schedule()});
$('linePreset').addEventListener('change',()=>{
 const mm=Number($('linePreset').value);
 // A ruled preset also suggests a letter size: about a third of the line distance.
 if(mm){$('lineMm').value=mm;$('size').value=Math.round(mm*.35*20)/20}
 updateValues();schedule();
});
$('pageSize').addEventListener('change',()=>{const [w,h]=$('pageSize').value.split('x');if(h){$('width').value=w;$('height').value=h;schedule()}});
const showPage=n=>{flushLayout();currentPage=n;draw()};
$('prevPage').onclick=()=>showPage(currentPage-1);$('nextPage').onclick=()=>showPage(currentPage+1);
$('pen').addEventListener('input',paintPen);
$('penNumber').addEventListener('change',()=>{let v=Number($('penNumber').value);if(!Number.isFinite(v)||!v)v=.3;$('pen').value=Math.max(.1,Math.min(1,v));paintPen()});
$('text').addEventListener('beforeinput',()=>{if(Date.now()>typingUntil)flushLayout()});
$('text').addEventListener('input',()=>{if($('text').value!==lastText){checkpointTyping();lastText=$('text').value;selected.clear();locked.clear();seeds={}}queueSave();schedule()});

function formSvg(st,width){
 const b=box(st),pad=.22,svg=document.createElementNS(ns,'svg');
 svg.setAttribute('viewBox',[b.x1-pad,b.y1-pad,Math.max(.5,b.x2-b.x1+2*pad),Math.max(.5,b.y2-b.y1+2*pad)].join(' '));
 for(const p of st)el('path',{d:smooth(p).d,stroke:'#203b42','stroke-width':width,fill:'none','stroke-linecap':'round','stroke-linejoin':'round'},svg);
 return svg;
}
function showForms(){
 const key=$('inspectLabel').value, groups=learned.glyphs[key], total=learned.counts[key], grid=$('forms');
 grid.replaceChildren();
 for(const [i,g] of groups.entries()){
  const row=document.createElement('div');row.className='formRow';
  const svg=formSvg(g.samples[g.medoid],.045);svg.setAttribute('aria-label','Representative form '+(i+1));
  const t=document.createElement('span');t.textContent=g.n+' / '+total+' samples · '+Math.round(100*g.n/total)+'%'+(g.edited?' · edited':'');const edit=document.createElement('button');edit.textContent='Edit';edit.setAttribute('aria-label','Edit form '+(i+1)+' of '+key);edit.onclick=()=>openEditor(key,i);row.append(svg,t,edit);grid.append(row);
 }
}
const added=new Map(); // styles that the user added to this app, by name
function showStyle(){
 $('modelInfo').textContent=samplesText(learned.samples)+' · '+learned.labels+' characters and combinations · '+learned.forms+' forms';
 $('style').replaceChildren(...[...STYLES.keys()].map(name=>{const opt=document.createElement('option');opt.value=opt.textContent=name;return opt}));
 $('style').value=style;$('removeStyle').hidden=!added.has(style);
 $('inspectLabel').replaceChildren(...Object.keys(learned.glyphs).sort((a,b)=>a.length-b.length||a.localeCompare(b)).map(key=>{const opt=document.createElement('option');opt.value=key;opt.textContent=key+' ('+learned.counts[key]+')';return opt}));
 $('inspectLabel').value=learned.glyphs.a?'a':Object.keys(learned.glyphs)[0];showForms();
}
$('inspectLabel').addEventListener('change',showForms);showStyle();


// ---- Letter form editor ----
// Edits replace individual recorded versions of a form. The model file is untouched:
// only changed versions are stored, keyed by letter, form and version number.
// Letter edits belong to the exact samples of one style. The page belongs to the app file,
// so the text stays when a style is built again from more samples.
const formsKey=()=>'handwriting-studio-letter-edits:'+learned.id,copyGlyphs=()=>Object.fromEntries(Object.entries(learned.glyphs).map(([k,g])=>[k,g.slice()]));
let formEdits={},baseGlyphs=copyGlyphs();
const styleEdits={}; // edits of each style by id, also when the browser cannot store them
// Change the samples and letter edits. The caller draws the page again.
function useStyle(name){
 styleEdits[learned.id]={edits:formEdits,rev:formsRev};
 style=name;learned=styleSamples(name);baseGlyphs=copyGlyphs();formEdits={};formsRev=0;wordCache.clear();
 $('formsStatus').textContent='';showStyle();loadForms(styleEdits[learned.id]);
}
$('style').addEventListener('change',()=>{const name=$('style').value;checkpoint();useStyle(name);$('styleStatus').textContent='';reflow()});

// ---- Style files ----
// The browser keeps added styles for this app file, so they are there on the next open.
const PAGE=decodeURIComponent(location.pathname);
function styleStore(mode,run){
 return new Promise((done,fail)=>{
  const open=indexedDB.open('handwriting-studio',1);
  open.onupgradeneeded=()=>open.result.createObjectStore('styles');
  open.onerror=()=>fail(open.error);
  open.onsuccess=()=>{const db=open.result,t=db.transaction('styles',mode),q=run(t.objectStore('styles'));t.oncomplete=()=>{db.close();done(q.result)};t.onerror=t.onabort=()=>{db.close();fail(t.error)}};
 });
}
const storeStyles=()=>styleStore('readwrite',s=>s.put([...added.values()],PAGE)).then(()=>true,()=>false);
function putStyle(s){added.set(s.name,s);STYLES.set(s.name,s)}
async function addStyles(files){
 const names=[],problems=[];let replaced=false;flushLayout();const before=snapshot();
 for(const file of files){
  try{const s=readStyle(await file.text());replaced||=STYLES.has(s.name);putStyle(s);names.push(s.name)}
  catch(e){problems.push(file.name+' was not added: '+e.message+'.')}
 }
 if(names.length){
  // Undo cannot go back to a style that was replaced.
  if(replaced){history=[];future=[]}else pushHistory(before);
  useStyle(names.at(-1));reflow();saveNow();
  if(!await storeStyles())problems.push('This browser could not keep the style. Add it again the next time.');
 }
 $('styleStatus').textContent=[names.length?'Added: '+names.join(', ')+'.':'',...problems].filter(Boolean).join(' ');
}
$('addStyle').onclick=()=>$('styleFile').click();
$('styleFile').addEventListener('change',()=>{const files=[...$('styleFile').files];$('styleFile').value='';if(files.length)addStyles(files)});
$('removeStyle').onclick=async()=>{
 const name=style,own=builtIn.find(s=>s.name===name);
 if(!confirm('Remove "'+name+'" from this app? Your style file does not change.'))return;
 flushLayout();added.delete(name);if(own)STYLES.set(name,own);else STYLES.delete(name);
 history=[];future=[];useStyle(own?name:builtIn[0].name);reflow();saveNow();
 $('styleStatus').textContent=await storeStyles()?'Removed: '+name+'.':'This browser could not remove the style.';
};
// The saved file contains the letter edits, so the other person gets the corrected letters.
function styleFile(){
 const s=STYLES.get(style);if(!Object.keys(formEdits).length)return s;
 const round=x=>Math.round(x*1e4)/1e4;
 return {...s,id:s.id.slice(0,40)+'-'+formsRev.toString(36),trimLeadIns:false,glyphs:Object.fromEntries(Object.entries(learned.glyphs).map(([k,groups])=>[k,groups.map(({n,medoid,samples})=>({n,medoid,samples:samples.map(v=>v.map(st=>st.map(p=>p.map(round))))}))]))};
}
$('saveStyle').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(styleFile())],{type:'application/json'}));a.download=style.replace(/[\\/:*?"<>|]/g,'-')+'.style.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),1000)};

// ---- Help boxes ----
// Each (?) button opens its text next to the button. The browser closes it on Esc or a click elsewhere.
window.addEventListener('scroll',()=>{for(const t of document.querySelectorAll('.helpBox:popover-open'))t.hidePopover()});
for(const b of document.querySelectorAll('.help')){
 const text=$(b.getAttribute('popovertarget'));
 text.addEventListener('toggle',e=>{
  if(e.newState!=='open')return;
  const r=b.getBoundingClientRect(),h=text.offsetHeight,below=r.bottom+6;
  text.style.left=clamp(r.left-20,8,Math.max(8,innerWidth-text.offsetWidth-8))+'px';
  text.style.top=(below+h>innerHeight-8?Math.max(8,r.top-h-6):below)+'px';
 });
}
// Points along st where it meets another stroke (or itself), as fractional indexes.
function crossings(sample,j){
 const st=sample[j],out=[];
 sample.forEach((other,k)=>{for(let i=1;i<st.length;i++)for(let m=1;m<other.length;m++){
  if(k===j&&Math.abs(i-m)<3)continue;
  const [a,b]=st[i-1],[c,d]=st[i],[e,f]=other[m-1],[g,h]=other[m],den=(c-a)*(h-f)-(d-b)*(g-e);
  if(Math.abs(den)<1e-12)continue;
  const t=((e-a)*(h-f)-(f-b)*(g-e))/den,u=((e-a)*(d-b)-(f-b)*(c-a))/den;
  if(t>=0&&t<=1&&u>=0&&u<=1)out.push({at:i-1+t,k});
 }});
 return out.sort((a,b)=>a.at-b.at);
}
// What a cut at position pos removes: an overhang is cut back to the crossing
// it sticks out from; anywhere else, from pos to the nearer end of the stroke.
function planCut(sample,j,pos){
 const n=sample[j].length-1,hits=crossings(sample,j),first=hits[0],last=hits.at(-1);
 if(last&&pos>=last.at&&n-last.at<.4*n)return {j,side:'end',at:last.at,k:last.k};
 if(first&&pos<=first.at&&first.at<.4*n)return {j,side:'start',at:first.at,k:first.k};
 return {j,side:pos>n/2?'end':'start',at:pos,k:null};
}
// The same cut on another version: its own crossing with the same stroke, or nothing.
function matchCut(sample,plan){
 if(plan.k===null)return plan;
 const n=sample[plan.j].length-1,hits=crossings(sample,plan.j).filter(h=>h.k===plan.k&&(plan.side==='end'?n-h.at:h.at)<.4*n);
 return hits.length?{...plan,at:(plan.side==='end'?hits.at(-1):hits[0]).at}:null;
}
function splitStroke(st,at){
 const i=Math.min(st.length-2,Math.floor(at)),t=at-i,p=[0,1].map(a=>st[i][a]+t*(st[i+1][a]-st[i][a]));
 return {start:[...st.slice(0,i+1),p],end:[p,...st.slice(i+1)]};
}
function applyCut(sample,plan){
 const st=sample[plan.j],n=st.length-1,keep=plan.side==='end'?plan.at:n-plan.at;
 if(keep<.1*n)return sample;
 const parts=splitStroke(st,plan.at);
 return sample.map((s,j)=>j===plan.j?resample(plan.side==='end'?parts.start:parts.end,st.length):s);
}
// Move one point and, tapering off, its neighbors along the same stroke.
function movePoint(sample,j,i,dx,dy,reach){
 return sample.map((st,k)=>k!==j?st:st.map((p,m)=>{const d=Math.abs(m-i);if(d>reach)return p;const w=.5*(1+Math.cos(Math.PI*d/(reach+1)));return [p[0]+dx*w,p[1]+dy*w]}));
}
function cleanEdits(raw){
 const out={};let count=0,skipped=0;
 for(const [key,forms] of Object.entries(raw??{}))for(const [f,versions] of Object.entries(forms??{}))for(const [i,v] of Object.entries(versions??{})){
  const base=Object.hasOwn(baseGlyphs,key)?baseGlyphs[key][f]?.samples?.[i]:null;
  if(!base||!validVersion(v,base)){skipped++;continue}
  ((out[key]??={})[f]??={})[i]=v;count++;
 }
 return {edits:out,count,skipped};
}
function applyEdits(){
 for(const key of Object.keys(baseGlyphs))learned.glyphs[key]=baseGlyphs[key].map((g,f)=>{const e=formEdits[key]?.[f];return e?{...g,edited:true,samples:g.samples.map((s,i)=>e[i]??s)}:g});
 wordCache.clear();
}
function storeForms(){
 const data=JSON.stringify({rev:formsRev,edits:formEdits});
 try{localStorage.setItem(formsKey(),data);return true}catch{}
 // Letter edits matter more than the cached drawing, which can be redrawn.
 try{const a=JSON.parse(localStorage.getItem(SAVE_KEY));a.rendered=null;localStorage.setItem(SAVE_KEY,JSON.stringify(a));localStorage.setItem(formsKey(),data);return true}catch{return false}
}
function commitForms(edits){
 flushLayout();formEdits=edits;formsRev=Date.now();applyEdits();
 const ok=storeForms();reflow();showForms();
 $('formsStatus').textContent=ok?'Letter edits saved in this browser.':'Edits are in use, but this browser could not store them. Save them to a file before closing.';
 return ok;
}
function loadForms(known){
 try{const a=known??JSON.parse(localStorage.getItem(formsKey()));if(!a)return;formEdits=cleanEdits(a.edits).edits;formsRev=a.rev||0;applyEdits();showForms()}
 catch(e){console.warn('Could not load letter edits',e)}
}
let ed=null;
function openEditor(key,f){
 const g=learned.glyphs[key][f],b=box([...g.samples.flat(),[[0,0],[0,-1]]]),pad=.3;
 ed={key,f,samples:g.samples.slice(),start:g.samples,i:g.medoid,mode:'move',undo:[],drag:null,plan:null,view:[b.x1-pad,b.y1-pad,b.x2-b.x1+2*pad,b.y2-b.y1+2*pad]};
 $('editTitle').textContent='Edit “'+key+'” · form '+(f+1);$('editAll').checked=false;$('editNote').textContent='';
 $('editAllLabel').hidden=g.samples.length<2;
 drawEditor();$('formEditor').showModal();
}
const editorDirty=()=>ed.samples.some((s,i)=>s!==ed.start[i]);
function drawEditor(){
 const svg=$('editCanvas'),[x,y,w,h]=ed.view,u=Math.max(w,h)/100,s=ed.samples[ed.i];
 svg.replaceChildren();svg.setAttribute('viewBox',ed.view.join(' '));
 for(const [level,color] of [[0,'#9cc3e0'],[-1,'#d5e3ec']])el('path',{d:`M${x} ${level}h${w}`,stroke:color,'stroke-width':u*.3},svg);
 for(const st of s)el('path',{d:smooth(st).d,fill:'none',stroke:'#203b42','stroke-width':u*1.1,'stroke-linecap':'round','stroke-linejoin':'round'},svg);
 if(ed.plan){const gone=splitStroke(s[ed.plan.j],ed.plan.at)[ed.plan.side];el('path',{d:'M'+gone.map(p=>p.join(' ')).join('L'),fill:'none',stroke:'#d0432b','stroke-width':u*1.8,'stroke-linecap':'round','stroke-linejoin':'round'},svg)}
 if(ed.mode==='move')s.forEach((st,j)=>st.forEach((p,i)=>{const end=i===0||i===st.length-1;el('circle',{cx:p[0],cy:p[1],r:u*(end?1.7:1.05),fill:ed.drag?.j===j&&ed.drag.p===i?'#b97925':end?'#236d66':'#fff',stroke:'#236d66','stroke-width':u*.35},svg)}));
 const list=$('editVersions');
 if(!ed.drag){
  list.replaceChildren(...ed.samples.map((v,i)=>{const b=document.createElement('button');b.append(formSvg(v,.06),String(i+1)+(v!==baseGlyphs[ed.key][ed.f].samples[i]?' •':''));b.setAttribute('aria-pressed',i===ed.i);b.setAttribute('aria-label','Version '+(i+1));b.onclick=()=>{ed.i=i;ed.plan=null;drawEditor()};return b}));
 }
 $('modeMove').setAttribute('aria-pressed',ed.mode==='move');$('modeCut').setAttribute('aria-pressed',ed.mode==='cut');
 $('reachControl').hidden=ed.mode!=='move';
 $('editHelp').textContent=ed.mode==='move'?'Drag a dot to reshape the line. Large dots are where the pen starts and stops.':'Point at the piece you want gone. It turns red; click to cut. A line that sticks out past another is cut back to where they meet.';
 $('editUndo').disabled=!ed.undo.length;$('editSave').disabled=!editorDirty();
}
function editVersions(change){
 const before=ed.samples,next=before.map((s,i)=>i===ed.i||$('editAll').checked?change(s):s),n=next.filter((s,i)=>s!==before[i]).length;
 if(n){ed.undo.push(before);ed.samples=next}
 $('editNote').textContent=n?n===1?'1 version changed.':n+' versions changed.':'Nothing to change there.';
}
function editorPoint(e){const p=$('editCanvas').createSVGPoint();p.x=e.clientX;p.y=e.clientY;const q=p.matrixTransform($('editCanvas').getScreenCTM().inverse()),[x,y,w,h]=ed.view;return [clamp(q.x,x,x+w),clamp(q.y,y,y+h)]}
function nearestOnLetter([x,y]){
 let best={d:Infinity};
 ed.samples[ed.i].forEach((st,j)=>{for(let i=1;i<st.length;i++){const [a,b]=st[i-1],[c,d]=st[i],dx=c-a,dy=d-b,t=clamp(((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy||1),0,1),dist=Math.hypot(a+t*dx-x,b+t*dy-y);if(dist<best.d)best={d:dist,j,pos:i-1+t}}});
 return best.d<Math.max(ed.view[2],ed.view[3])*.06?best:null;
}
function pointCut(e){const hit=nearestOnLetter(editorPoint(e));ed.plan=hit?planCut(ed.samples[ed.i],hit.j,hit.pos):null}
$('editCanvas').addEventListener('pointerdown',e=>{
 if(ed.mode==='cut'){pointCut(e);drawEditor();return}
 const at=editorPoint(e);let best=null,dist=Math.max(ed.view[2],ed.view[3])*.05;
 ed.samples[ed.i].forEach((st,j)=>st.forEach((p,i)=>{const d=Math.hypot(p[0]-at[0],p[1]-at[1]);if(d<dist){dist=d;best={j,p:i}}}));
 if(!best)return;
 e.preventDefault();$('editCanvas').setPointerCapture(e.pointerId);ed.drag={...best,at,from:ed.samples,moved:false};drawEditor();
});
$('editCanvas').addEventListener('pointermove',e=>{
 if(ed.mode==='cut'){pointCut(e);drawEditor();return}
 const d=ed.drag;if(!d)return;const at=editorPoint(e),dx=at[0]-d.at[0],dy=at[1]-d.at[1];d.moved=true;
 ed.samples=d.from.map((s,i)=>i===ed.i||$('editAll').checked?movePoint(s,d.j,d.p,dx,dy,Number($('editReach').value)):s);drawEditor();
});
$('editCanvas').addEventListener('pointerup',()=>{
 if(ed.mode==='cut'){
  const plan=ed.plan,shown=ed.samples[ed.i];if(!plan)return;ed.plan=null;
  editVersions(s=>{const p=s===shown?plan:matchCut(s,plan);return p?applyCut(s,p):s});
 }else if(ed.drag){if(ed.drag.moved)ed.undo.push(ed.drag.from);ed.drag=null}
 drawEditor();
});
$('editCanvas').addEventListener('pointercancel',()=>{if(ed.drag){ed.samples=ed.drag.from;ed.drag=null}ed.plan=null;drawEditor()});
$('editCanvas').addEventListener('pointerleave',()=>{if(ed.plan){ed.plan=null;drawEditor()}});
for(const [id,mode] of [['modeMove','move'],['modeCut','cut']])$(id).onclick=()=>{ed.mode=mode;ed.plan=null;drawEditor()};
$('editUndo').onclick=()=>{if(ed.undo.length){ed.samples=ed.undo.pop();$('editNote').textContent='';drawEditor()}};
$('editReset').onclick=()=>{const base=baseGlyphs[ed.key][ed.f].samples;ed.undo.push(ed.samples);ed.samples=ed.samples.map((s,i)=>i===ed.i||$('editAll').checked?base[i]:s);$('editNote').textContent='Back to your original recording.';drawEditor()};
$('editSave').onclick=()=>{
 const edits=structuredClone(formEdits),base=baseGlyphs[ed.key][ed.f].samples,mine={};
 ed.samples.forEach((s,i)=>{if(s!==base[i])mine[i]=s.map(st=>st.map(p=>p.map(x=>Number(x.toFixed(4)))))});
 const forms=edits[ed.key]??={};if(Object.keys(mine).length)forms[ed.f]=mine;else delete forms[ed.f];
 if(!Object.keys(forms).length)delete edits[ed.key];
 $('formEditor').close();commitForms(edits);
};
const mayClose=()=>!editorDirty()||confirm('Discard your changes to this form?');
$('editCancel').onclick=()=>{if(mayClose())$('formEditor').close()};
$('formEditor').addEventListener('cancel',e=>{if(!mayClose())e.preventDefault()});
$('formEditor').addEventListener('keydown',e=>{if((e.metaKey||e.ctrlKey)&&!e.shiftKey&&e.key.toLowerCase()==='z'){e.preventDefault();$('editUndo').click()}});
$('saveForms').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({type:'handwriting-studio-letter-edits',edits:formEdits})],{type:'application/json'}));a.download='letter-edits.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),1000)};
$('loadForms').onclick=()=>$('formsFile').click();
$('formsFile').addEventListener('change',async()=>{
 const file=$('formsFile').files[0];$('formsFile').value='';if(!file)return;
 try{
  const a=JSON.parse(await file.text()),{edits,count,skipped}=cleanEdits(['handwriting-studio-letter-edits','handwriting-studio-forms-v1'].includes(a.type)?a.edits:null);
  if(!count){$('formsStatus').textContent='That file has no letter edits that match this handwriting.';return}
  const merged=structuredClone(formEdits);for(const k in edits)merged[k]={...merged[k],...edits[k]};
  if(commitForms(merged))$('formsStatus').textContent='Loaded '+count+' edited versions'+(skipped?'; '+skipped+' did not match and were skipped.':'.');
 }catch{$('formsStatus').textContent='That file could not be read as letter edits.'}
});

// Autosave: keep the exact drawing in this browser, including rewritten words.
// Flattened samples are bulky and derivable, so store only each path's d string.
const SAVE_KEY='handwriting-studio-page:'+PAGE,shapes=()=>'3:'+learned.id; // new samples redraw the page
function packWords(words){return words.map(w=>({...w,letters:w.letters.map(l=>({...l,paths:l.paths.map(p=>p.d)}))}))}
function pathPoints(d){return [...d.matchAll(/[MQL]([^MQL]*)/g)].map(m=>m[1].trim().split(/\s+/).slice(0,2).map(Number))}
function unpackWords(words){return words.map(w=>({...w,letters:w.letters.map(l=>({...l,paths:l.paths.map(d=>smooth(pathPoints(d)))}))}))}
let saveTimer=null,lastSaved=null,ready=false;
function saveData(){const a=snapshot();a.rendered=packWords(a.rendered);return JSON.stringify({...a,shapes:shapes(),page:currentPage,includeBoundary:$('includeBoundary').checked})}
function saveNow(){
 clearTimeout(saveTimer);saveTimer=null;if(!ready)return;flushLayout();
 const data=saveData();
 // Skip unchanged state so closing an idle second tab cannot overwrite newer work.
 if(data===lastSaved)return;
 const before=saveFailed;
 saveFailed=false;
 try{localStorage.setItem(SAVE_KEY,data)}catch{
  // Very long text: the drawing exceeds browser storage, so keep text, settings
  // and per-word seeds, and redraw from those on the next open.
  try{localStorage.setItem(SAVE_KEY,JSON.stringify({...JSON.parse(data),rendered:null}))}catch{saveFailed=true}
 }
 if(!saveFailed)lastSaved=data;
 if(saveFailed!==before)updateOutputStatus();
}
function queueSave(){clearTimeout(saveTimer);saveTimer=setTimeout(saveNow,400)}
function loadSaved(){
 const initial=snapshot();
 try{
  const raw=localStorage.getItem(SAVE_KEY);if(!raw)return false;
  const a=JSON.parse(raw);const drawn=!!a.rendered;a.rendered=unpackWords(a.rendered??[]);currentPage=a.page??0;
  restore(a);$('includeBoundary').checked=a.includeBoundary??true;if(!drawn||a.shapes!==shapes()){const page=currentPage=a.page??0;reflow();if(page<pageCount()){currentPage=page;draw()}}return true;
 }catch(e){console.warn('Could not restore autosave',e);restore(initial);return false}
}
// The browser's own form refill on reload would bypass the restored drawing.
for(const e of document.querySelectorAll('input,select,textarea'))e.autocomplete='off';
$('includeBoundary').addEventListener('change',queueSave);
window.addEventListener('pagehide',saveNow);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')saveNow()});
// Get the added styles first, because the saved page can use one of them.
(async()=>{
 try{for(const s of await styleStore('readonly',s=>s.get(PAGE))??[])putStyle(readStyle(JSON.stringify(s)))}catch(e){console.warn('Could not load the added styles',e)}
 learned=styleSamples(style);baseGlyphs=copyGlyphs();showStyle();
 loadForms();
 if(!loadSaved())reflow();
 lastSaved=saveData();ready=true;
})();
