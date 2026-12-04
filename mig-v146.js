/* TMT 0.15: one-time, project-bound migration from 0.14.6. No legacy data deletion. */
(()=>{'use strict';
const LEGACY='t9a-cloud-04:';
const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.getPrototypeOf(x)===Object.prototype;
const parse=raw=>raw===null?null:JSON.parse(raw);
const fail=()=>{throw Error('Legacy migration requires review');};
function claims(s){try{const p=s.access_token.split('.');if(p.length!==3)return null;const b=p[1].replace(/-/g,'+').replace(/_/g,'/');return JSON.parse(atob(b.padEnd(Math.ceil(b.length/4)*4,'=')));}catch{return null;}}
function projectSession(s,base){const j=claims(s);return !!(j&&uuid(s?.user?.id)&&j.sub===s.user.id&&j.iss===base+'/auth/v1'&&Number.isFinite(j.exp));}
function knownForeign(s,base){const j=claims(s);return !!(j&&uuid(s?.user?.id)&&j.sub===s.user.id&&typeof j.iss==='string'&&/^https:\/\/[a-z0-9]+\.supabase\.co\/auth\/v1$/.test(j.iss)&&j.iss!==base+'/auth/v1'&&Number.isFinite(j.exp));}
const rawKeys=s=>Array.from({length:s.length},(_,i)=>s.key(i)).filter(k=>typeof k==='string');
async function hashToken(t){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(t))),b=>b.toString(16).padStart(2,'0')).join('');}
function snapshot(storage,ns,account){const root=ns+LEGACY;const names=['queue:','context:','tournament-contexts:'].map(k=>root+k+account);const pairs=root+'pairing09:'+account+':';return Object.fromEntries([...new Set([...names,...rawKeys(storage).filter(k=>k.startsWith(pairs))])].sort().map(k=>[k,storage.getItem(k)]));}
function inScope(t,cache,demo){return cache.tournaments.some(x=>x.id===t)&&(!demo||demo.tournament_id===t);}
function owns(team,cache,account,demo,captain=false){return (!demo||demo.team_id===team)&&cache.members.some(m=>m.team_id===team&&m.user_id===account&&(!captain||m.role==='captain'));}
function validContext(c,cache,account,demo){if(!obj(c)||!uuid(c.t)||!inScope(c.t,cache,demo))return false;if(!c.team)return cache.admin===true&&!demo&&!c.away;if(!uuid(c.team)||!cache.teams.some(t=>t.id===c.team&&t.tournament_id===c.t)||!(cache.admin===true&&!demo||owns(c.team,cache,account,demo)))return false;if(c.r!==undefined&&c.r!==''&&!cache.rounds.some(r=>r.tournament_id===c.t&&r.round_number===Number(c.r)))return false;if(c.away&&(!uuid(c.away)||c.away===c.team||!cache.teams.some(t=>t.id===c.away&&t.tournament_id===c.t)))return false;return true;}
function validPairing(s,match,cache,account,demo){if(!obj(s)||s.version!==1||!['defensive','global','balanced','high'].includes(s.strategy)||!match||!inScope(match.tournament_id,cache,demo)||!owns(match.own_team_id,cache,account,demo,true))return false;const team=cache.teams.find(t=>t.id===match.own_team_id&&t.tournament_id===match.tournament_id),tour=cache.tournaments.find(t=>t.id===match.tournament_id);if(!team||!(team.pairing_enabled===true||tour.demo_number!=null)||!cache.teams.some(t=>t.id===match.opponent_team_id&&t.tournament_id===match.tournament_id))return false;
 const roster=t=>cache.players.filter(p=>p.team_id===t).sort((a,b)=>a.display_order-b.display_order||a.name.localeCompare(b.name)).map(p=>p.id),own=roster(match.own_team_id),away=roster(match.opponent_team_id),n=own.length;
 if(![4,5,6,8].includes(n)||n!==away.length||JSON.stringify(s.rosters)!==JSON.stringify([own,away]))return false;
 const ix=i=>Number.isInteger(i)&&i>=0&&i<n,optional=i=>i===null||ix(i),arr=a=>Array.isArray(a)&&a.every(ix)&&new Set(a).size===a.length;
 const state=v=>{if(!obj(v)||!['def','offer','accept','done'].includes(v.phase)||!['d','e','x','y'].every(k=>optional(v[k]))||!arr(v.ours)||!arr(v.theirs)||!Array.isArray(v.matches)||!v.matches.every(p=>Array.isArray(p)&&p.length===2&&p.every(ix)))return false;return new Set(v.matches.map(p=>p[0])).size===v.matches.length&&new Set(v.matches.map(p=>p[1])).size===v.matches.length&&(v.phase!=='done'||v.matches.length===n);};
 return state(s.state)&&Array.isArray(s.history)&&s.history.every(state);
}
function plan(source,ns,prefix,account,cache,demo,recovery){if(!obj(cache)||!['tournaments','teams','members','players','rounds','matches','estimates'].every(k=>Array.isArray(cache[k])))fail();const root=ns+LEGACY;const queue=parse(source[root+'queue:'+account]??null)??{};if(!recovery.validQueue(queue)||!recovery.permitted(queue,cache,account,demo))fail();const entries={[prefix+'queue:'+account]:JSON.stringify(queue),[prefix+'cache:'+account]:JSON.stringify(cache)};let skipped=0;const get=k=>parse(source[root+k]??null);const c=get('context:'+account);if(c&&validContext(c,cache,account,demo))entries[prefix+'context:'+account]=JSON.stringify(c);else if(c)skipped++;
 const recent=get('tournament-contexts:'+account);if(recent){if(!obj(recent))fail();const out={};for(const [k,v] of Object.entries(recent)){if(k===v?.t&&validContext(v,cache,account,demo))out[k]=v;else skipped++;}if(Object.keys(out).length)entries[prefix+'tournament-contexts:'+account]=JSON.stringify(out);}
 const pairRoot=root+'pairing09:'+account+':';for(const [k,v] of Object.entries(source)){if(!k.startsWith(pairRoot)||v===null)continue;const id=k.slice(pairRoot.length),s=parse(v);if(uuid(id)&&validPairing(s,cache.matches.find(m=>m.id===id),cache,account,demo))entries[prefix+'pairing09:'+account+':'+id]=v;else skipped++;}
 return {entries,skipped,queued:Object.keys(queue).length};}
// All data except fresh server cache must compare exactly with any partially staged destination.
function commit(storage,ns,entries,session,marker,account,skipped,queued,legacyQueueHash){const sessionKey=ns+marker.prefix+'session',receipt=ns+marker.prefix+'migration-v146';if(storage.getItem(sessionKey)!==null)fail();const prior=parse(storage.getItem(receipt));if(prior&&(!obj(prior)||prior.state!=='prepared'||prior.account!==account))fail();for(const [k,v] of Object.entries(entries)){const old=storage.getItem(ns+k);if(old!==null&&old!==v&&!(prior?.state==='prepared'&&k===marker.prefix+'cache:'+account))fail();}
 storage.setItem(receipt,JSON.stringify({state:'prepared',account,legacyQueueHash}));for(const [k,v] of Object.entries(entries))storage.setItem(ns+k,v);
 // No account is exposed until all data writes have succeeded. Marker prevents old data resurrection after logout.
 storage.setItem(sessionKey,JSON.stringify(session));storage.setItem(receipt,JSON.stringify({state:'complete',account,skipped,queued,legacyQueueHash}));}
async function run({base,prefix,storage,tabStorage,demoToken=null,hostOK,online,locks,request,loadSnapshot,recovery}){
 if(!hostOK)return {state:'outside'};
 const ns=demoToken?'tmt-demo:'+demoToken+':':'',destNS=demoToken?prefix+'demo:'+await hashToken(demoToken)+':':'',src=demoToken?tabStorage:storage,sourceSession=ns+LEGACY+'session',destSession=destNS+prefix+'session',receipt=destNS+prefix+'migration-v146';
 const prior=parse(storage.getItem(receipt)),existing=parse(storage.getItem(destSession));
 if(existing){if(!projectSession(existing,base))fail();if(prior?.state==='prepared'){if(prior.account!==existing.user?.id)fail();storage.setItem(receipt,JSON.stringify({...prior,state:'complete'}));}return {state:'existing'};}
 if(prior?.state==='complete')return {state:'complete'};
 // A 0.15 transient demo session is not a legacy source. Do not mix identities.
 if(demoToken&&tabStorage.getItem(prefix+'demo:'+demoToken+':'+prefix+'session')!==null)return {state:'existing'};
 const old=parse(src.getItem(sourceSession));if(!old){const orphaned=rawKeys(src).some(k=>{if(!k.startsWith(ns+LEGACY+'queue:'))return false;try{const q=parse(src.getItem(k));return !obj(q)||Object.keys(q).length>0;}catch{return true;}});if(demoToken&&orphaned)fail();return {state:orphaned?'orphaned':'none'};}
 if(!projectSession(old,base)){if(knownForeign(old,base))return {state:'foreign-or-unverifiable'};fail();}
 if(!online||!locks)fail();
 const account=old.user.id;
 return locks.request(prefix+'migration-v146:'+destNS,async()=>locks.request(LEGACY+'queue:'+account+':write',async()=>locks.request(LEGACY+'refresh',async()=>{
  const live=parse(storage.getItem(destSession));if(live){if(!projectSession(live,base))fail();return {state:'existing'};}
  if(parse(storage.getItem(receipt))?.state==='complete')return {state:'complete'};
  let original=src.getItem(sourceSession),s=parse(original);if(!projectSession(s,base)||s.user.id!==account)fail();
  if(claims(s).exp<=Date.now()/1000+60){if(typeof s.refresh_token!=='string'||!s.refresh_token)fail();const refreshed=await request('/auth/v1/token?grant_type=refresh_token',{method:'POST',body:{refresh_token:s.refresh_token}});if(!projectSession(refreshed,base)||refreshed.user.id!==account||src.getItem(sourceSession)!==original)fail();s={...refreshed,expires_at:claims(refreshed).exp};original=JSON.stringify(s);src.setItem(sourceSession,original);}
  const confirmed=await request('/auth/v1/user',{token:s.access_token});if(confirmed?.id!==account||demoToken&&confirmed.is_anonymous!==true)fail();s={...s,user:confirmed,expires_at:claims(s).exp};
  const before=snapshot(src,ns,account),cache=await loadSnapshot(s.access_token);
  let demo=null;if(demoToken){
   // Opening a demo can create a tournament. Require the previous instance to be visible first.
   const previous=parse(before[ns+LEGACY+'context:'+account]??null);
   if(!previous||!validContext(previous,cache,account,null)||!cache.members.some(m=>m.user_id===account&&m.team_id===previous.team&&m.role==='captain')||!cache.tournaments.some(t=>t.id===previous.t&&t.demo_number!=null))fail();
   demo=await request('/rest/v1/rpc/tmt_demo_open_v14',{method:'POST',token:s.access_token,body:{p_token:demoToken}});
   if(!demo||!['tournament_id','team_id','away_id'].every(k=>uuid(demo[k]))||demo.tournament_id!==previous.t||demo.team_id!==previous.team||!cache.teams.some(t=>t.id===demo.away_id&&t.tournament_id===demo.tournament_id))fail();
  }
  const p=plan(before,ns,prefix,account,cache,demo,recovery);
  if(demo){p.entries['demo-authorized']=JSON.stringify({account,...demo});p.entries['demo-opened']='true';const marker=destNS+'recovery-document';p.entries['recovery-document']=storage.getItem(marker)||crypto.randomUUID();}
  const legacyQueueHash=await hashToken(JSON.stringify(before[ns+LEGACY+'queue:'+account]??null));
  if(src.getItem(sourceSession)!==original||JSON.stringify(snapshot(src,ns,account))!==JSON.stringify(before))fail();
  commit(storage,destNS,p.entries,s,{prefix},account,p.skipped,p.queued,legacyQueueHash);return {state:'migrated',skipped:p.skipped,queued:p.queued};
 })));
}
window.TMTMigration=Object.freeze({run,projectSession,plan,validContext,validPairing,legacyQueueHash:raw=>hashToken(JSON.stringify(raw))});
})();
