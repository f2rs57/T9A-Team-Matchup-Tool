/* OFF02.1: versioned, account-scoped IndexedDB checkpoints. Legacy storage remains authoritative. */
(()=>{'use strict';
function create({prefix,storage,indexedDB,snapshotId=null}){
 const name=prefix+(snapshotId?'off03-demo-checkpoints':'off02-checkpoints'),storeName='checkpoints';
 const recordKey=key=>snapshotId?key+':snapshot:'+snapshotId:key;
 const owns=row=>!snapshotId||row.snapshotId===snapshotId;
 let opening=null;
 function user(){try{return JSON.parse(storage.getItem(prefix+'session'))?.user?.id||null;}catch{return null;}}
 function accountOK(account){return typeof account==='string'&&account.length>0&&user()===account;}
 function allowed(account,key){return typeof key==='string'&&['cache:','queue:','context:','tournament-contexts:'].some(k=>key===prefix+k+account)||typeof key==='string'&&key.startsWith(prefix+'pairing09:'+account+':')&&key.length>(prefix+'pairing09:'+account+':').length;}
 function open(){
  if(opening)return opening;
  opening=new Promise((resolve,reject)=>{
   if(!indexedDB){reject(Error('IndexedDB unavailable'));return;}
   const req=indexedDB.open(name,1);let settled=false;
   const timer=setTimeout(()=>fail(Error('IndexedDB open timeout')),3000);
   const fail=err=>{if(settled)return;settled=true;clearTimeout(timer);reject(err);};
   req.onupgradeneeded=()=>{const s=req.result.createObjectStore(storeName,{keyPath:['account','key']});s.createIndex('account','account');};
   req.onerror=()=>fail(req.error||Error('IndexedDB open failed'));
   req.onblocked=()=>fail(Error('IndexedDB upgrade blocked'));
   req.onsuccess=()=>{const db=req.result;if(settled){db.close();return;}settled=true;clearTimeout(timer);db.onversionchange=()=>{db.close();opening=null;};resolve(db);};
  }).catch(e=>{opening=null;throw e;});return opening;
 }
 async function transaction(mode,work){
  const db=await open();return new Promise((resolve,reject)=>{
   let tx;try{tx=mode==='readwrite'?db.transaction(storeName,mode,{durability:'strict'}):db.transaction(storeName,mode);}catch(e){try{tx=db.transaction(storeName,mode);}catch(err){reject(err);return;}}
   let output,problem;const timer=setTimeout(()=>{problem=Error('IndexedDB transaction timeout');try{tx.abort();}catch{}},3000);tx.oncomplete=()=>{clearTimeout(timer);resolve(output);};tx.onabort=()=>{clearTimeout(timer);reject(problem||tx.error||Error('IndexedDB transaction aborted'));};tx.onerror=()=>{};
   // A first request schedules work inside the active, serialized transaction, not before it.
   const s=tx.objectStore(storeName),gate=s.get(['','']);gate.onsuccess=()=>{try{output=work(s,tx);}catch(e){problem=e;tx.abort();}};
  });
 }
 function parse(key,raw){const value=JSON.parse(raw);if(key.startsWith(prefix+'queue:')&&(!value||typeof value!=='object'||Array.isArray(value)))throw Error('Invalid legacy queue');return value;}
 async function checkpoint(account,keys=null){
  if(!accountOK(account))return {skipped:true};
  return transaction('readwrite',s=>{
   if(!accountOK(account))return {skipped:true};
   const selected=keys===null?Array.from({length:storage.length},(_,i)=>storage.key(i)).filter(k=>allowed(account,k)):[...new Set(keys)].filter(k=>allowed(account,k));
   const records=selected.map(key=>{const raw=storage.getItem(key);return {key,raw,value:raw===null?null:parse(key,raw)};});
   for(const r of records){if(r.raw===null)s.delete([account,recordKey(r.key)]);else s.put({account,key:recordKey(r.key),...(snapshotId?{snapshotId,logicalKey:r.key}:{}),schema:1,value:r.value,updatedAt:Date.now()});}
   return {count:records.length,skipped:false};
  });
 }
 // Never restore automatically: an absent legacy record may mean logout, revocation or a completed sync.
 async function inspect(account){if(!accountOK(account))throw Error('Account mismatch');const db=await open();return new Promise((resolve,reject)=>{const tx=db.transaction(storeName,'readonly'),req=tx.objectStore(storeName).index('account').getAll(account);let rows;req.onsuccess=()=>{rows=req.result;};tx.oncomplete=()=>{if(!accountOK(account))reject(Error('Account changed'));else resolve(rows.filter(owns));};tx.onabort=()=>reject(tx.error||Error('Read aborted'));});}
 // Only called for explicit logout after the legacy session has been removed. No other account is touched.
 async function purge(account){if(typeof account!=='string'||!account||user())throw Error('Purge requires signed-out storage');return transaction('readwrite',s=>{if(user())throw Error('Account changed');const req=s.index('account').openCursor(account);req.onsuccess=()=>{const cursor=req.result;if(cursor){if(owns(cursor.value))cursor.delete();cursor.continue();}};});}
 return Object.freeze({name,allowed,checkpoint,inspect,purge});
}
// Only the current demo's sessionStorage namespace is visible. Never persist its bearer link or auth session.
function createHostedDemo({prefix,storage,indexedDB,demoToken,snapshotId}){
 if(!/^[0-9a-f]{64}$/.test(demoToken)||!/^[0-9a-f-]{36}$/i.test(snapshotId))throw Error('Invalid demo scope');
 const namespace=prefix+'demo:'+demoToken+':';
 const keys=()=>Array.from({length:storage.length},(_,i)=>storage.key(i)).filter(k=>k?.startsWith(namespace)).map(k=>k.slice(namespace.length));
 const scoped={get length(){return keys().length;},key:i=>keys()[i]??null,getItem:key=>storage.getItem(namespace+key)};
 return create({prefix,storage:scoped,indexedDB,snapshotId});
}
window.TMTDurable=Object.freeze({create,createHostedDemo});
})();
