/* TMT: advisory, read-only per-session rollback preflight. It never authorizes a global rollback. */
(()=>{'use strict';
const plain=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.getPrototypeOf(x)===Object.prototype;
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function inspect({account,currentSession,oldSession,base,online,busy,drafts,queue,journal,operations,receipt,legacyQueue,legacyQueueHash,changedPairings,changedContext,serverVerified}){
 const blockers=[],bridge=[];
 const add=(arr,x)=>{if(!arr.includes(x))arr.push(x);};
 if(!account||!TMTMigration.projectSession(currentSession,base)||currentSession?.user?.id!==account)add(blockers,'CURRENT_IDENTITY_UNVERIFIED');
 if(!online||!serverVerified)add(blockers,'SERVER_IDENTITY_UNVERIFIED');
 if(busy||drafts)add(blockers,'WORK_IN_PROGRESS');
 if(!TMTRecovery.validQueue(queue)||!journal||journal.account!==account||!TMTRecovery.validQueue(journal.queue)||!same(queue,journal.queue))add(blockers,'JOURNAL_MISSING_OR_DIVERGENT');
 else if(journal.state!=='settled'||journal.attempted?.length||Object.keys(queue).length)add(blockers,'ESTIMATES_PENDING');
 if(!plain(operations))add(blockers,'CONTEXT_JOURNAL_UNVERIFIED');else if(Object.keys(operations).length)add(blockers,'CONTEXT_PENDING');
 if(!receipt||receipt.account!==account||receipt.state!=='complete'||!receipt.legacyQueueHash)add(blockers,'LEGACY_RECEIPT_MISSING');
 else if(receipt.legacyQueueHash!==legacyQueueHash)add(blockers,'LEGACY_QUEUE_CHANGED');
 if(!TMTMigration.projectSession(oldSession,base)||oldSession?.user?.id!==account)add(blockers,'LEGACY_IDENTITY_MISSING_OR_FOREIGN');
 else if(oldSession.access_token!==currentSession?.access_token||oldSession.refresh_token!==currentSession?.refresh_token||Number(oldSession.expires_at)<=Date.now()/1000+60)add(bridge,'SESSION_ROTATION');
 if(!TMTRecovery.validQueue(legacyQueue))add(blockers,'LEGACY_QUEUE_INVALID');else if(Object.keys(legacyQueue).length)add(bridge,'LEGACY_QUEUE_MUST_NOT_REPLAY');
 if(changedPairings)add(bridge,'PAIRINGS_CHANGED');if(changedContext)add(bridge,'CONTEXT_CHANGED');
 // Even a clean current session is not proof that every client and old tab is quiescent.
 return {blockers,bridgeRequired:bridge,eligibleForLocalBridge:blockers.length===0,directRollbackAuthorized:false};
}
window.TMTRollbackCheck=Object.freeze({inspect});
})();
