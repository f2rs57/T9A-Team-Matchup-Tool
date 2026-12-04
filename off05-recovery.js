/* dev.5: durable outbox journal. No session tokens; account and scope are required. */
(()=>{'use strict';
const plain=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.getPrototypeOf(x)===Object.prototype;
const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
const scores=['0-3','4-6','7-9','10','11-13','14-16','17-20'];
const ids=['matchup_id','own_team_id','opponent_team_id','player_id','opponent_player_id'];
function validQueue(q){return plain(q)&&Object.entries(q).every(([k,i])=>plain(i)&&plain(i.row)&&ids.every(id=>uuid(i.row[id]))&&k===[i.row.matchup_id,i.row.player_id,i.row.opponent_player_id].join(':')&&scores.includes(i.value)&&uuid(i.revision)&&(i.base===null||(typeof i.base==='string'&&Number.isFinite(Date.parse(i.base))))&&Object.keys(i).every(k=>['row','value','base','revision','source'].includes(k))&&(i.source===undefined||i.source==='captain'||i.source==='player')&&Object.keys(i.row).every(k=>ids.includes(k)));}
function permitted(q,cache,account,demo=null){
 if(!validQueue(q))return false;if(!Object.keys(q).length)return true;
 if(!cache||!['matches','players','members','teams','tournaments'].every(k=>Array.isArray(cache[k])))return false;
 return Object.values(q).every(({row:r,source})=>{
  const m=cache.matches.find(x=>x.id===r.matchup_id),own=cache.teams.find(x=>x.id===r.own_team_id),away=cache.teams.find(x=>x.id===r.opponent_team_id);
  return !!(m&&own&&away&&m.own_team_id===own.id&&m.opponent_team_id===away.id&&own.tournament_id===m.tournament_id&&away.tournament_id===m.tournament_id&&cache.tournaments.some(t=>t.id===m.tournament_id)&&(!demo||(demo.tournament_id===m.tournament_id&&demo.team_id===own.id))&&cache.players.some(p=>p.id===r.player_id&&p.team_id===own.id)&&cache.players.some(p=>p.id===r.opponent_player_id&&p.team_id===away.id)&&cache.members.some(p=>p.user_id===account&&p.team_id===own.id&&(source==='captain'?p.role==='captain'&&!!p.player_id&&p.player_id!==r.player_id:p.player_id===r.player_id)));
 });
}
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const revisions=q=>Object.values(q).map(i=>i.revision);
const validAttempts=(q,attempted)=>Array.isArray(attempted)&&new Set(attempted).size===attempted.length&&attempted.every(x=>revisions(q).includes(x));
function decide({legacy,record,cache,account,demo,oldPending=false}){
 if(legacy!==null&&!validQueue(legacy))return 'blocked';
 if(!record)return legacy===null&&oldPending?'blocked':'seed';
 if(legacy!==null)return same(legacy,record.queue)?'keep':'blocked';
 if(record.state==='uncertain')return 'blocked';
 return permitted(record.queue,cache,account,demo)?'restore':'blocked';
}
async function digest(payload){const bytes=new TextEncoder().encode(JSON.stringify(payload));return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');}
function create({prefix,indexedDB,account,scope,isCurrent}){
 if(!uuid(account)||typeof scope!=='string'||!scope||!indexedDB)throw Error('Recovery scope unavailable');
 const name=prefix+'off05-outbox-journal-v2',store='outbox',key=[account,scope];let opening;
 function guard(){if(!isCurrent())throw Error('Recovery account changed');}
 function open(){if(opening)return opening;opening=new Promise((resolve,reject)=>{const r=indexedDB.open(name,1);let settled=false;const finish=(err,db)=>{if(settled){db?.close();return;}settled=true;clearTimeout(timer);if(err)reject(err);else resolve(db);};const timer=setTimeout(()=>finish(Error('Recovery open timeout')),4000);r.onupgradeneeded=()=>r.result.createObjectStore(store,{keyPath:['account','scope']});r.onblocked=()=>finish(Error('Recovery blocked'));r.onerror=()=>finish(r.error);r.onsuccess=()=>{r.result.onversionchange=()=>{r.result.close();opening=null;};finish(null,r.result);};}).catch(e=>{opening=null;throw e;});return opening;}
 async function tx(mode,fn){guard();const db=await open();guard();return new Promise((resolve,reject)=>{let t;try{t=db.transaction(store,mode,mode==='readwrite'?{durability:'strict'}:undefined);}catch{t=db.transaction(store,mode);}let result,problem;const timer=setTimeout(()=>{problem=Error('Recovery transaction timeout');try{t.abort();}catch{}},4000);t.oncomplete=()=>{clearTimeout(timer);try{guard();resolve(result);}catch(e){reject(e);}};t.onabort=()=>{clearTimeout(timer);reject(problem||t.error||Error('Recovery aborted'));};const s=t.objectStore(store),r=s.get(key);r.onsuccess=()=>{try{guard();result=fn(s,r.result??null);}catch(e){problem=e;t.abort();}};});}
 async function read(){const rec=await tx('readonly',(_,r)=>r);if(!rec)return null;const {hash,...payload}=rec;if(payload.schema!==2||payload.account!==account||payload.scope!==scope||!Number.isSafeInteger(payload.seq)||payload.seq<1||!['pending','uncertain','settled'].includes(payload.state)||!validQueue(payload.queue)||!validAttempts(payload.queue,payload.attempted)||(payload.state==='settled')!==(!Object.keys(payload.queue).length)||(payload.state==='uncertain')!==(payload.attempted.length>0)||hash!==await digest(payload))throw Error('Recovery integrity failed');guard();return rec;}
 async function put(queue,state,expected,attempted=null){guard();if(!validQueue(queue))throw Error('Invalid recovery queue');queue=structuredClone(queue);if(!['pending','uncertain','settled'].includes(state))throw Error('Invalid recovery state');if(attempted===null)attempted=state==='uncertain'?revisions(queue):[];if(!validAttempts(queue,attempted))throw Error('Invalid attempted revisions');attempted=[...attempted];state=Object.keys(queue).length?(attempted.length?'uncertain':'pending'):'settled';const payload={schema:2,account,scope,seq:(expected?.seq||0)+1,state,attempted,queue};const rec={...payload,hash:await digest(payload)};guard();return tx('readwrite',(s,old)=>{if((old?.hash??null)!==(expected?.hash??null))throw Error('Recovery revision changed');s.put(rec);return rec;});}
 // Explicit logout only. Keep the settled receipt (no estimates) rather than allowing old snapshots to reappear.
 async function close(){const pending=opening;opening=null;if(pending){const db=await pending;db.close();}}
 return Object.freeze({name,read,put,close});
}
window.TMTRecovery=Object.freeze({create,validQueue,permitted,decide});
})();
