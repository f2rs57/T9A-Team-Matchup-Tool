/* A16 — read-only, role- and round-aware preparation guide. */
(()=>{'use strict';
const t=key=>TMTI18n.t(key);
const node=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
const button=(text,cls,fn)=>{const b=node('button',text,cls);b.type='button';b.addEventListener('click',fn);return b;};
const trigger=button(null,'a16-trigger',openGuide);trigger.id='a16GuideButton';trigger.hidden=true;trigger.setAttribute('aria-haspopup','dialog');trigger.setAttribute('aria-controls','a16Guide');trigger.setAttribute('aria-expanded','false');
trigger.innerHTML='<svg viewBox="0 0 110 110" width="34" height="34" aria-hidden="true"><defs><radialGradient id="a16BookHalo"><stop stop-color="#f8d775" stop-opacity=".85"/><stop offset="1" stop-color="#f8d775" stop-opacity="0"/></radialGradient><filter id="a16BookBlur" x="-40%" y="-50%" width="180%" height="200%"><feGaussianBlur stdDeviation="3"/></filter></defs><circle class="a16-ring-track" cx="55" cy="55" r="44"/><circle class="a16-ring-progress" cx="55" cy="55" r="44" pathLength="100" stroke-dasharray="0 100" transform="rotate(-90 55 55)"/><circle class="a16-book-light" cx="55" cy="55" r="42" fill="url(#a16BookHalo)"/><g transform="translate(27 33)"><path class="a16-book-light" d="M4 1Q18 -2 28 8Q39 -2 52 1V36Q39 33 28 42Q17 33 4 36Z" fill="#ffe5a0" stroke="#e9b33a" stroke-width="7" filter="url(#a16BookBlur)"/><g stroke="#96743c" stroke-width="2.8" stroke-linejoin="round" stroke-linecap="round"><path d="M4 5L0 8V43Q15 37 28 45Q41 37 56 43V8L52 5" fill="#d9c49c"/><path class="a16-book-pages" d="M4 1Q18 -2 28 8Q39 -2 52 1V36Q39 33 28 42Q17 33 4 36Z" fill="#fcf3dc"/><path d="M28 8V42" fill="none"/><path d="M34 0H46V25L40 20L34 25Z" fill="#a9823d" stroke-width="1"/><path d="M40 4Q35 10 40 14Q45 10 40 4M40 15Q34 7 36 15L40 18L44 15Q46 7 40 15M37 18H43M40 16V21" fill="#fff1cd" stroke="#fff1cd" stroke-width=".8"/></g></g></svg>';
$('workspaceRoundBar').append(trigger);
const dialog=node('dialog',null,'a16-dialog');dialog.id='a16Guide';dialog.setAttribute('aria-labelledby','a16Title');
const header=node('div',null,'a16-heading'),title=node('h2');title.id='a16Title';
const close=button('×','a16-close',()=>dialog.close());close.setAttribute('aria-label',t('Fermer'));header.append(title,close);
const subtitle=node('p',null,'a16-subtitle'),progress=node('div',null,'a16-progress'),track=node('progress'),count=node('strong');track.max=1;track.setAttribute('aria-label',t('Progression de la préparation'));progress.append(track,count);
const stepsHost=node('ol',null,'a16-steps'),foot=node('p',null,'a16-foot');dialog.append(header,subtitle,progress,stepsHost,foot);document.body.append(dialog);
let frame=0,previousSignature='',ackScope='',listsRead=false,dialogScope='',navigateAfterClose=false;
const phaseNames={def:'Choisir les défenseurs',offer:'Choisir les attaquants',accept:'Retenir les attaquants',done:'Appariement terminé'};
const strategyNames={defensive:'Défensive',global:'Défensive',balanced:'Équilibrée',high:'Offensive'};
function savedPairing(m,own,away){
 if(!m||!pairingEnabled()||own.length!==away.length||![4,5,6,8].includes(own.length))return null;
 const s=read(prefix+'pairing09:'+session.user.id+':'+m.id,null);
 if(s?.version!==1||JSON.stringify(s.rosters)!==JSON.stringify([own.map(p=>p.id),away.map(p=>p.id)])||!Object.hasOwn(strategyNames,s.strategy)||!Object.hasOwn(phaseNames,s.state?.phase)||!Array.isArray(s.history)||!Array.isArray(s.state.matches))return null;
 const pairs=s.state.matches,n=own.length;
 if(pairs.length>n||!pairs.every(p=>Array.isArray(p)&&p.length===2&&p.every(i=>Number.isInteger(i)&&i>=0&&i<n))||new Set(pairs.map(p=>p[0])).size!==pairs.length||new Set(pairs.map(p=>p[1])).size!==pairs.length||(s.state.phase==='done')!==(pairs.length===n))return null;
 return s;
}
function snapshot(){
 if(!inWorkspace()||$('app').hidden||demoUnavailable||demoDenied()||!tour())return null;
 const w=who(),own=roster(context.team),p=own.find(x=>x.id===w?.player_id);
 if(!p||!['captain','player'].includes(w?.role))return null;
 const captain=w.role==='captain',m=match(),away=m?roster(m.opponent_team_id):[],r=round(),n=away.length;
 const scope=JSON.stringify([session.user.id,w.id,context.t,context.team,context.r,m?.id||'',away.map(q=>q.id)]);
 if(ackScope!==scope){ackScope=scope;listsRead=false;}
 const hasMatch=!!m&&n>0,hasScenario=!!r?.deployment&&!!r?.primary_objective&&!(captain&&roundDrafts.has(roundKey()));
 // Match the existing value() precedence without repeatedly scanning the full tournament.
 const records=new Map();if(hasMatch)for(const e of data.estimates||[]){if(e.matchup_id===m.id){const k=key(m.id,e.player_id,e.opponent_player_id);if(!records.has(k))records.set(k,e.estimate);}}
 const filledFor=x=>away.filter(q=>{const k=key(m.id,x.id,q.id);return labels.includes(queue[k]?.value??records.get(k)??'');}).length;
 const personal=hasMatch?filledFor(p):0;
 const total=hasMatch?own.length*n:0,filled=hasMatch&&captain?own.reduce((a,x)=>a+filledFor(x),0):0;
 const enabled=captain&&pairingEnabled(),saved=enabled?savedPairing(m,own,away):null;
 const pending=Object.keys(queue).length+pendingContext(),problem=conflicts.size+ctxConflicts.size>0||off01Failed||off01QueueReadFailed||recoveryBlocked||ctxBlocked||ctxFailed;
 const sync=off01State({demo:!!localDemo,network:navigator.onLine,backend:online,flushing,pending:pending>0,conflict:conflicts.size+ctxConflicts.size>0,failed:problem,checking:off01Checking||recoveryStarting||ctxFlushing});
 const personalDone=hasMatch&&personal===n,steps=[];
 const step=(id,label,done,detail,action)=>steps.push({id,label:t(label),done:!!done,detail:detail||'',action:action||''});
 step('match',captain?'Enregistrer la rencontre':'Équipe adverse disponible',hasMatch,hasMatch?(teams().find(x=>x.id===m.opponent_team_id)?.name||''):t(captain?'Choisis et enregistre ton adversaire.':'Le capitaine doit enregistrer la rencontre.'),captain?'opponent':'summary');
 step('scenario',captain?'Renseigner le scénario':'Scénario disponible',hasScenario,hasScenario?[scenarioLabel(r.deployment),scenarioLabel(r.primary_objective)].join(' · '):t(captain?'Enregistre le déploiement et l’objectif.':'Le scénario est renseigné par le capitaine.'),captain?'scenario':'summary');
 if(!captain)step('lists','Consulter les listes adverses',hasMatch&&listsRead,hasMatch?t('Confirmation manuelle, pour cette ronde et cette page.'):t('En attente de la rencontre.'),hasMatch?'lists':'');
 step('estimates','Compléter mes estimations',personalDone,hasMatch?personal+'/'+n+' '+t('estimations renseignées'):t('En attente de la rencontre.'),hasMatch?'estimates':'');
 if(captain){
  step('matrix','Compléter la matrice collective',total>0&&filled===total,hasMatch?filled+'/'+total+' '+t('estimations renseignées'):t('En attente de la rencontre.'),hasMatch?'matrix':'');
  if(enabled){
   step('strategy','Choisir une stratégie',!!saved,saved?t(strategyNames[saved.strategy]):t('Choisis une stratégie ou commence avec celle par défaut.'),hasMatch?'strategy':'');
   step('pairing','Effectuer les appariements',saved?.state.phase==='done',hasMatch?(saved?.state.matches.length||0)+'/'+own.length+' · '+t(phaseNames[saved?.state.phase||'def']):t('En attente de la rencontre.'),hasMatch?'pairing':'');
  }
 }
 if(!localDemo){
  const detail=problem?t('Erreur ou conflit : vérifie la synchronisation.'):
    pending?pending+' '+t('saisie(s) en attente sur cet appareil'):
    sync==='ready'?t('Aucune saisie en attente sur cet appareil.'):
    sync==='offline'?t('Hors connexion : confirmation serveur indisponible.'):t('Vérification en cours.');
  step('sync','Synchroniser les saisies',personalDone&&sync==='ready'&&pending===0&&!problem,detail,'');
 }
 return {scope,captain,steps,foot:[captain&&enabled?t('L’appariement est sauvegardé sur cet appareil uniquement.'):null,captain&&!enabled?t('Assistant d’appariement non activé pour cette équipe.'):null,localDemo?t('Démonstration locale : aucune synchronisation serveur.'):null,t('Le guide ne bloque aucune action.')].filter(Boolean).join(' '),round:t('Ronde ')+context.r};
}
function go(action){
 const routes={opponent:['summary','opponent'],scenario:['summary','deploy'],summary:['summary','summaryPanel'],lists:['estimates','entries'],estimates:['estimates','entries'],matrix:['summary','matrixSection'],strategy:['pairing','pairingDialog'],pairing:['pairing','pairingDialog']};
 const route=routes[action];if(!route)return;navigateAfterClose=true;dialog.close();selectWorkspaceTab(route[0]);
 requestAnimationFrame(()=>{const target=action==='strategy'?$('pairingDialog').querySelector('.p-strategies'):$(route[1]);if(!target||!target.getClientRects().length)return;const focus=target.matches('select,button')&&!target.disabled?target:target.querySelector('button:not([disabled]),select:not([disabled]),input:not([disabled])');if(focus)focus.focus({preventScroll:true});target.scrollIntoView({block:'start',behavior:'instant'});});
}
function render(){
 const s=snapshot();trigger.hidden=!s;
 if(!s){previousSignature='';ackScope='';listsRead=false;if(dialog.open)dialog.close();return;}
 const done=s.steps.filter(x=>x.done).length,total=s.steps.length,complete=done===total;
 const aria=t('Guide de préparation')+' · '+done+'/'+total;trigger.title=aria;trigger.setAttribute('aria-label',aria);trigger.classList.toggle('a16-complete',complete);trigger.querySelector('.a16-ring-progress').setAttribute('stroke-dasharray',`${100*done/total} 100`);
 if(!dialog.open)return;
 if(dialogScope!==s.scope||[...document.querySelectorAll('dialog[open]')].some(x=>x!==dialog)){dialog.close();return;}
 const signature=JSON.stringify([s,listsRead]);if(signature===previousSignature)return;previousSignature=signature;
 const focusId=document.activeElement?.dataset?.a16Focus;
 title.textContent=t(s.captain?'Mon appariement':'Ma préparation');subtitle.textContent=s.round;track.max=total;track.value=done;count.textContent=done+'/'+total;foot.textContent=s.foot;
 const first=s.steps.find(x=>!x.done)?.id;const fragment=document.createDocumentFragment();
 for(const row of s.steps){const li=node('li',null,'a16-step'+(row.done?' a16-done':row.id===first?' a16-next':''));const status=node('span',row.done?'✓':row.id===first?'•':'○','a16-status');status.setAttribute('aria-hidden','true');const copy=node('div',null,'a16-copy');copy.append(node('strong',row.label),node('small',row.detail));const state=node('span',t(row.done?'Terminé':row.id===first?'À faire maintenant':'À faire'),'a16-state');copy.append(state);li.append(status,copy);
  if(row.action){const b=button('→','a16-go',()=>go(row.action));b.setAttribute('aria-label',t('Ouvrir cette étape')+' : '+row.label);b.dataset.a16Focus=row.id;li.append(b);}
  if(row.id==='lists'&&row.action){const label=node('label',null,'a16-check');const check=node('input');check.type='checkbox';check.checked=listsRead;check.dataset.a16Focus='confirm-lists';check.addEventListener('change',()=>{listsRead=check.checked;render();});label.append(check,document.createTextNode(t('J’ai consulté les listes.')));copy.append(label);}
  fragment.append(li);
 }
 stepsHost.replaceChildren(fragment);if(focusId){const next=[...stepsHost.querySelectorAll('[data-a16-focus]')].find(x=>x.dataset.a16Focus===focusId);next?.focus({preventScroll:true});}
}
function openGuide(){const s=snapshot();if(!s||dialog.open||document.querySelector('dialog[open]'))return;dialogScope=s.scope;previousSignature='';navigateAfterClose=false;dialog.showModal();trigger.setAttribute('aria-expanded','true');render();close.focus({preventScroll:true});}
dialog.addEventListener('close',()=>{trigger.setAttribute('aria-expanded','false');previousSignature='';if(!navigateAfterClose&&!trigger.hidden)trigger.focus({preventScroll:true});navigateAfterClose=false;});
dialog.addEventListener('click',e=>{if(e.target!==dialog)return;const b=dialog.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)dialog.close();});
function refresh(){if(frame)return;frame=requestAnimationFrame(()=>{frame=0;try{render();}catch(e){trigger.hidden=true;if(dialog.open)dialog.close();console.warn('A16 guide unavailable',e?.name||'Error');}});}
window.TMTGuide=Object.freeze({refresh});
// Pairing saves and rebuilds its board on user decisions; do not observe per-frame animation attributes.
new MutationObserver(refresh).observe($('pairingDialog'),{childList:true});
document.addEventListener('change',e=>{if(e.target.id==='deploy'||e.target.id==='primary')refresh();});
window.addEventListener('storage',e=>{if(e.key?.includes(prefix+'pairing09:'))refresh();});
window.addEventListener('online',refresh);window.addEventListener('offline',refresh);refresh();
})();
