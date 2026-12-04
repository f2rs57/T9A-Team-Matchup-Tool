/* v0.12: only public tournament pairing rules. Solver is deployed separately. */
(function(root){
'use strict';
function resolve(n,st){const a=Array.from({length:n},(_,i)=>i).filter(i=>!st.matches.some(m=>m[0]===i)),b=Array.from({length:n},(_,i)=>i).filter(i=>!st.matches.some(m=>m[1]===i));const add=[[st.d,st.y],[st.x,st.e]];if(a.length===3)add.push([a.find(i=>i!==st.d&&i!==st.x),b.find(i=>i!==st.e&&i!==st.y)]);if(a.length===4){const rx=st.ours.find(i=>i!==st.x),ry=st.theirs.find(i=>i!==st.y);add.push([rx,b.find(i=>i!==st.e&&!st.theirs.includes(i))],[a.find(i=>i!==st.d&&!st.ours.includes(i)),ry]);}return add;}
root.PairingRules={resolve};
})(globalThis);

(function(root){
'use strict';
/* Historical simultaneous pure-action maximin; A08r2 exposes exact ties without conditioning on unrevealed decisions. */
let lastMemoKey=null,lastMemo=null;
function solve(matrix,strategy,st){
 const n=matrix.length,full=(1<<n)-1;
 if(![4,5,6,8].includes(n)||matrix.some(r=>r.length!==n||r.some(v=>![1.5,5,8,10,12,15,18.5].includes(v))))throw Error('Matrice incomplète ou format non pris en charge.');
 if(!['global','balanced','high'].includes(strategy))throw Error('Stratégie inconnue.');
 // Lexicographic objectives: 200 > maximum total-score difference (8 × 17),
 // and 10000 > every possible secondary bonus plus total difference.
 // Balanced utility: collective midpoint total + 4 per 17–20 + 2 per 14–16.
 // This is a soft trade-off, not a hard cap on the loss of collective score.
 const W=matrix.map(r=>r.map(v=>strategy==='high'?v+(v===18.5?10000:v===15?200:0):strategy==='balanced'?v+(v===18.5?4:v===15?2:0):v));
 const ids=Array.from({length:full+1},(_,m)=>Array.from({length:n},(_,i)=>i).filter(i=>m&(1<<i)));
 const pairs=ids.map(a=>a.flatMap((i,k)=>a.slice(k+1).map(j=>[i,j])));
 const memoKey=JSON.stringify([strategy,matrix]);
 if(lastMemoKey!==memoKey){lastMemoKey=memoKey;lastMemo=new Float64Array((full+1)**2);lastMemo.fill(NaN);}
 const memo=lastMemo;
 const bit=i=>1<<i;
 function outcome(a,b,d,e,x,y,ours,theirs){
  const aa=a&~(bit(d)|bit(x)),bb=b&~(bit(e)|bit(y));
  let v=W[d][y]+W[x][e];
  if(ids[a].length===4){const rx=ours[0]===x?ours[1]:ours[0],ry=theirs[0]===y?theirs[1]:theirs[0]; const u=ids[aa&~bit(rx)][0],t=ids[bb&~bit(ry)][0];return v+W[rx][t]+W[u][ry];}
  return v+V(aa,bb);
 }
 function accept(a,b,d,e,ours,theirs,exclude=null){let best=-Infinity,choice=null;for(const y of theirs){if(y===exclude)continue;let worst=Infinity;for(const x of ours)worst=Math.min(worst,outcome(a,b,d,e,x,y,ours,theirs));if(worst>best){best=worst;choice=y}}return [best,choice];}
 // Cache scores shared by different attacker pairs within a single offer.
 // With four players remaining, rejected attackers determine two extra matches,
 // so the shortcut must not be used in that terminal case.
 function offer(a,b,d,e,exclude=null){
  let best=-Infinity,choice=null,witness=null;
  const ao=pairs[a&~bit(d)],bo=pairs[b&~bit(e)];
  const table=n===8&&ids[a].length>=6?new Float64Array(n*n).fill(NaN):null;
  function score(x,y){const k=x*n+y;let v=table[k];if(Number.isNaN(v))table[k]=v=W[d][y]+W[x][e]+V(a&~(bit(d)|bit(x)),b&~(bit(e)|bit(y)));return v;}
  for(const ours of ao){
   if(Array.isArray(exclude)?(ours[0]===exclude[0]&&ours[1]===exclude[1]):ours.includes(exclude))continue;
   let worst=Infinity,y=null;
   for(const theirs of bo){
    let v,reply;
    if(table){const x0=ours[0],x1=ours[1],y0=theirs[0],y1=theirs[1];const v0=Math.min(score(x0,y0),score(x1,y0)),v1=Math.min(score(x0,y1),score(x1,y1));if(v1>v0){v=v1;reply=y1;}else{v=v0;reply=y0;}}
    else{const result=accept(a,b,d,e,ours,theirs);v=result[0];reply=result[1];}
    if(v<worst){worst=v;y=reply;}if(worst<=best)break;
   }
   if(worst>best){best=worst;choice=ours;witness=y;}
  }
  return [best,choice,witness];
 }
 const rootOffers=new Map();
 function rootOffer(a,b,d,e){if(a!==rootA||b!==rootB)return offer(a,b,d,e);const k=d*n+e;if(!rootOffers.has(k))rootOffers.set(k,offer(a,b,d,e));return rootOffers.get(k);}
 function defender(a,b,exclude=null){let best=-Infinity,choice=null,witness=null;for(const d of ids[a]){if(d===exclude)continue;let worst=Infinity,branch=null;for(const e of ids[b]){const result=rootOffer(a,b,d,e);if(result[0]<worst){worst=result[0];branch={e,y:result[2]};}if(worst<=best)break;}if(worst>best){best=worst;choice=d;witness=branch}}return [best,choice,witness];}
 function V(a,b){if(!a)return 0;if(ids[a].length===1)return W[ids[a][0]][ids[b][0]];const k=a*(full+1)+b;if(!Number.isNaN(memo[k]))return memo[k];return memo[k]=defender(a,b)[0];}
 let a=full,b=full;for(const [x,y] of st.matches){a&=~bit(x);b&=~bit(y)}
 const rootA=a,rootB=b;
 if(st.phase==='done')return {own:[],away:[]};
 let out;
 // Evaluate the strongest alternative excluding the current recommended action.
 // Same remaining players, information, objective and pure-action maximin.
 // A null alternative denotes a forced choice, not a score of zero.
 const comparison=(best,alt)=>({recommended:best,alternative:Number.isFinite(alt[0])?alt[0]:null,alternativeChoice:alt[1]});
 // The witness is one deterministic worst-case branch of the same maximin
 // calculation, not a probability or a prediction of the opponent's choice.
 // Extreme estimates on current-phase recommendations only. Both types use
 // the same choice and objective; neither changes the optimisation.
 const extreme=(i,j,cmp,extra={})=>({i,j,comparison:cmp,...extra});
 const split=hints=>({truck:hints.filter(h=>matrix[h.i][h.j]===1.5),basher:hints.filter(h=>matrix[h.i][h.j]===18.5)});
 // The original primary action, utility, alternative and witness stay unchanged.
 // Enumerate equally optimal roots only; stop a candidate as soon as its
 // worst-case utility is strictly below the optimum (not on equality).
 const tiedDefenders=(best,primary)=>ids[a].filter(d=>{
  if(d===primary)return true;
  for(const e of ids[b])if(rootOffer(a,b,d,e)[0]<best)return false;
  return true;
 });
 const tiedOffers=(best,primary)=>pairs[a&~bit(st.d)].filter(ours=>{
  if(ours[0]===primary[0]&&ours[1]===primary[1])return true;
  for(const theirs of pairs[b&~bit(st.e)])if(accept(a,b,st.d,st.e,ours,theirs)[0]<best)return false;
  return true;
 });
 if(st.phase==='def'){out=defender(a,b);const w=out[2],i=out[1],cmp=comparison(out[0],defender(a,b,i));return {own:[i],away:[],equivalentChoices:tiedDefenders(out[0],i),utility:out[0],comparison:cmp,...split(w?[extreme(i,w.y,cmp,{opponentDefender:w.e})]:[])};}
 if(st.phase==='offer'){out=offer(a,b,st.d,st.e);const cmp=comparison(out[0],offer(a,b,st.d,st.e,out[1]));return {own:out[1],away:[],equivalentChoices:tiedOffers(out[0],out[1]),utility:out[0],comparison:cmp,...split(out[1].filter(i=>[1.5,18.5].includes(matrix[i][st.e])).map(i=>extreme(i,st.e,comparison(out[0],offer(a,b,st.d,st.e,i)))))};}
 if(st.phase==='accept'){out=accept(a,b,st.d,st.e,st.ours,st.theirs);const cmp=comparison(out[0],accept(a,b,st.d,st.e,st.ours,st.theirs,out[1]));const ties=st.theirs.filter(y=>y===out[1]||Math.min(...st.ours.map(x=>outcome(a,b,st.d,st.e,x,y,st.ours,st.theirs)))===out[0]);return {own:[],away:[out[1]],equivalentChoices:ties,utility:out[0],comparison:cmp,...split([extreme(st.d,out[1],cmp)])};}
 throw Error('Étape inconnue.');
}

// Validate the local state and incomplete matrix exactly as the historical Edge adapter.
function calculate(matrix,strategy,s){
 const n=matrix?.length, allowed=[1.5,5,8,10,12,15,18.5];
 const invalid=()=>{throw Error('Invalid pairing input');};
 if(!Array.isArray(matrix)||![4,5,6,8].includes(n)||!matrix.every(r=>Array.isArray(r)&&r.length===n&&r.every(v=>v===null||allowed.includes(v)))||!['global','balanced','high'].includes(strategy)||!s||!['def','offer','accept','done'].includes(s.phase)||!Array.isArray(s.matches))invalid();
 const idx=i=>Number.isInteger(i)&&i>=0&&i<n;
 if(s.matches.some(m=>!Array.isArray(m)||m.length!==2||!m.every(idx)))invalid();
 const usedO=new Set(s.matches.map(m=>m[0])),usedA=new Set(s.matches.map(m=>m[1]));
 if(usedO.size!==s.matches.length||usedA.size!==s.matches.length)invalid();
 if(s.phase==='done'){if(s.matches.length!==n)invalid();return {own:[],away:[]};}
 if(s.matches.length%2||s.matches.length>n-3)invalid();
 const own=i=>idx(i)&&!usedO.has(i),away=i=>idx(i)&&!usedA.has(i);
 // Explicit information boundary: ignore the in-progress decisions of BOTH sides.
 const st={phase:s.phase,matches:s.matches.map(m=>m.slice())};
 if(s.phase!=='def'){if(!own(s.d)||!away(s.e))invalid();st.d=s.d;st.e=s.e;}
 if(s.phase==='accept'){
  const pair=(a,ok,d)=>Array.isArray(a)&&a.length===2&&a[0]!==a[1]&&a.every(i=>ok(i)&&i!==d);
  if(!pair(s.ours,own,s.d)||!pair(s.theirs,away,s.e))invalid();st.ours=s.ours.slice();st.theirs=s.theirs.slice();
 }
 if(matrix.some((row,i)=>!usedO.has(i)&&row.some((v,j)=>!usedA.has(j)&&v===null)))invalid();
 return solve(matrix.map(r=>r.map(v=>v??10)),strategy,st);
}
root.TMTLocalPairing=Object.freeze({calculate});
// The same script is the sole solver source for the page and its dedicated worker.
if(typeof document==='undefined'&&typeof root.postMessage==='function'&&typeof root.addEventListener==='function')root.addEventListener('message',e=>{
 try{root.postMessage({result:calculate(e.data.matrix,e.data.strategy,e.data.state)});}catch{root.postMessage({error:true});}
});
})(globalThis);
