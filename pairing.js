/* Pairing board: local captain workflow, separate from synchronized estimates. */
(function(){'use strict';
const dlg=$('pairingDialog'),open=$('openPairing');
let revealFrame=0;
let active=null,serial=0,rec=null,recKey='',decisionKey='',recError='',loading=false,confirming=false,matrixHolding=false,renderPending=false,retryAfter=0,adviceWorker=null,adviceTimer=null,workerBusy=false;
const adviceCache=new Map();
const engineURL=(()=>{try{const u=new URL('pairing-engine.js',document.currentScript.src);u.search=new URL(document.currentScript.src).search;return u.href;}catch{return null;}})();
function clearAdviceTimer(){clearTimeout(adviceTimer);adviceTimer=null;}
function cancelAdvice(){if(adviceWorker){adviceWorker.terminate();adviceWorker=null;}workerBusy=false;clearAdviceTimer();}
const clone=x=>JSON.parse(JSON.stringify(x));
const name=p=>p?.nickname||p?.name||'—';
const fresh=()=>({phase:'def',d:null,e:null,ours:[],theirs:[],x:null,y:null,matches:[]});
function getContext(){const m=match(),w=who();if(!m||w?.role!=='captain'||!pairingEnabled())return null;const own=roster(context.team),away=roster(context.away);return {m,own,away,n:own.length,ownName:teams().find(t=>t.id===context.team)?.name||TMTI18n.t("Équipe"),awayName:teams().find(t=>t.id===context.away)?.name||TMTI18n.t("Équipe adverse"),key:prefix+'pairing09:'+session.user.id+':'+m.id};}
function stop(){cancelAnimationFrame(revealFrame);revealFrame=0;dlg.style.removeProperty('min-height');cancelAdvice();adviceCache.clear();clearSelectionToast();matrixHolding=false;renderPending=false;serial++;recKey='';decisionKey='';rec=null;loading=false;retryAfter=0;active=null;dlg.hidden=true;dlg.replaceChildren();}
function isOpen(){return !dlg.hidden&&!!active;}
function close(){stop();if(inWorkspace()&&workspaceTab==='pairing')selectWorkspaceTab('summary');}
function refresh(){const c=getContext(),workspace=inWorkspace();open.hidden=workspace||matrixMode||!pairingEnabled();open.disabled=!c;
 const wants=workspace&&workspaceTab==='pairing'&&pairingEnabled();
 if(!c){stop();if(wants){dlg.hidden=false;dlg.append(el('h2',TMTI18n.t("Appariement")),el('p',TMTI18n.t("Enregistre d’abord une rencontre dans le Résumé."),'muted'));}return;}
 if(workspace&&!wants){if(!dlg.hidden)stop();return;}
 if(!workspace&&dlg.hidden)return;
 if(!active||c.key!==active.key||JSON.stringify([c.own.map(p=>p.id),c.away.map(p=>p.id)])!==JSON.stringify([active.own.map(p=>p.id),active.away.map(p=>p.id)])){stop();if(wants)launch();return;}
 active.own=c.own;active.away=c.away;updateAdvice();}
function persist(){try{write(active.key,{version:1,rosters:[active.own.map(p=>p.id),active.away.map(p=>p.id)],strategy:active.strategy,state:active.state,history:active.history});return true;}catch{active.storageError=TMTI18n.t("Stockage local indisponible : les décisions ne sont pas sauvegardées.");return false;}}
function launch(){const c=getContext();if(!c)return;cancelAnimationFrame(revealFrame);revealFrame=0;cancelAdvice();adviceCache.clear();serial++;warnedPlayers.clear();active={...c,strategy:'global',state:fresh(),history:[],storageError:''};let saved=read(c.key,null);if(saved?.version===1&&JSON.stringify(saved.rosters)===JSON.stringify([c.own.map(p=>p.id),c.away.map(p=>p.id)])&&['defensive','global','balanced','high'].includes(saved.strategy)&&['def','offer','accept','done'].includes(saved.state?.phase)&&Array.isArray(saved.history)){active.strategy=saved.strategy==='defensive'?'global':saved.strategy;active.state=saved.state;active.history=saved.history;}rec=null;recKey='';decisionKey='';recError='';confirming=false;dlg.hidden=false;updateAdvice(true);scheduleBoardLayout();}
function snapshot(){active.history.push(clone(active.state));}
function previous(){if(!active.history.length)return;warnedPlayers.clear();clearSelectionToast();active.state=active.history.pop();persist();updateAdvice(true);}
function remaining(side){return active[side].map((p,i)=>i).filter(i=>!active.state.matches.some(m=>m[side==='own'?0:1]===i));}
function score(i,j){return value(active.m.id,active.own[i].id,active.away[j].id);}
function matrix(){return active.own.map((p,i)=>active.away.map((q,j)=>labels.indexOf(score(i,j)))).map(r=>r.map(v=>v<0?null:estimateMidpoints[v]));}
// The decision snapshot contains only information revealed in previous phases.
function adviceSnapshot(s){const out={phase:s.phase,matches:s.matches.map(m=>m.slice())};if(s.phase==='offer'||s.phase==='accept'){out.d=s.d;out.e=s.e;}if(s.phase==='accept'){out.ours=s.ours.slice();out.theirs=s.theirs.slice();}return out;}
function adviceDecisionKey(){return JSON.stringify([active.key,active.strategy,adviceSnapshot(active.state)]);}
function currentAdvice(){return !loading&&!recError&&rec?.phase===active.state.phase&&decisionKey===adviceDecisionKey()?rec:null;}
function updateAdvice(forceRender=false){if(!active||!isOpen())return;const s=active.state,mat=matrix(),n=active.n;
 const dk=adviceDecisionKey();
 const k=JSON.stringify([dk,mat]);
 if(k===recKey&&(!retryAfter||Date.now()<retryAfter)){if(forceRender)render();return;}
 if(workerBusy)cancelAdvice();recKey=k;decisionKey=dk;rec=null;recError='';loading=false;retryAfter=0;const id=++serial;
 if(s.phase==='done'||n!==active.away.length||![4,5,6,8].includes(n)){render();return;}
 const missing=remaining('own').flatMap(i=>remaining('away').map(j=>mat[i][j])).filter(v=>v===null).length;
 if(missing){recError=missing+TMTI18n.t(" estimation(s) manquante(s) ou hors fourchette dans les joueurs restants. Suivi manuel possible ; aucune recommandation calculée.");render();return;}
 const snapshot=adviceSnapshot(s),strategy=active.strategy;
 if(adviceCache.has(k)){const cached=adviceCache.get(k);adviceCache.delete(k);adviceCache.set(k,cached);rec=cached;render();return;}
 loading=true;render();
 function finish(result){if(id!==serial||!isOpen())return;clearAdviceTimer();workerBusy=false;loading=false;if(result){rec={...result,phase:snapshot.phase};adviceCache.set(k,rec);if(adviceCache.size>24)adviceCache.delete(adviceCache.keys().next().value);}else{cancelAdvice();recError=TMTI18n.t("Calcul local indisponible. Le suivi manuel reste possible.");retryAfter=Date.now()+15000;}if(!refreshAdviceInPlace())render();}
 function mainThread(){try{finish(window.TMTLocalPairing.calculate(mat,strategy,snapshot));}catch{finish(null);}}
 // Keep 8-player computation off the UI thread when a Worker can start.
 if(engineURL&&typeof Worker==='function'){
   try{const worker=adviceWorker||new Worker(engineURL);adviceWorker=worker;workerBusy=true;
     worker.onmessage=e=>{if(id===serial&&adviceWorker===worker&&workerBusy)finish(e.data?.result||null);};
     worker.onerror=e=>{e.preventDefault();if(id===serial&&adviceWorker===worker&&workerBusy){cancelAdvice();mainThread();}};
     adviceTimer=setTimeout(()=>{if(id===serial&&adviceWorker===worker)finish(null);},30000);
     worker.postMessage({matrix:mat,strategy,state:snapshot});return;
   }catch{cancelAdvice();}
 }
 // Same solver, no network fallback. Also supports browsers without Worker.
 mainThread();}

function button(text,fn,cls){const b=el('button',text,cls);b.type='button';b.onclick=fn;return b;}
function select(side,i){if(matrixHolding)return;const s=active.state,mine=side==='own';if(!eligible(side,i))return;let selected=false;
 if(s.phase==='def'){const k=mine?'d':'e';s[k]=s[k]===i?null:i;selected=s[k]===i;}
 else if(s.phase==='offer'){const arr=mine?s.ours:s.theirs;const k=arr.indexOf(i);if(k>=0)arr.splice(k,1);else if(arr.length<2){arr.push(i);selected=true;}}
 else if(s.phase==='accept'){const k=mine?'x':'y';s[k]=s[k]===i?null:i;selected=s[k]===i;}
 clearSelectionToast();if(selected)notifySelection(side,i);persist();render(true);}
function eligible(side,i){const s=active.state,mine=side==='own';if(!remaining(side).includes(i))return false;if(s.phase==='def')return true;if(s.phase==='offer')return i!==(mine?s.d:s.e)&&((mine?s.ours:s.theirs).length<2||(mine?s.ours:s.theirs).includes(i));if(s.phase==='accept')return (mine?s.ours:s.theirs).includes(i);return false;}
function isRecommended(side,i){const a=currentAdvice(),phase=active.state.phase;if(!a||phase==='done')return false;const source=phase==='accept'?'away':'own';return side===source&&(phase==='offer'?a[side]:(a.equivalentChoices||a[side]))?.includes(i);}
// A11r2 — apply the completed advice to the existing card nodes. Do not rebuild
// the board (or restart its layout fitter) merely to add a visual recommendation.
// A11r3: advance from the first browser frame with the new cards, not
// from result arrival or a CSS animation that can elapse during a redraw.
// A single clock serves all recommended cards and survives ordinary renders.
function prepareReveal(){
 const advice=currentAdvice();
 if(active.revealAdvice===advice)return;
 cancelAnimationFrame(revealFrame);revealFrame=0;
 active.revealAdvice=advice;
 active.revealElapsed=advice&&!matchMedia('(prefers-reduced-motion: reduce)').matches?0:1000;
 active.revealTick=null;
 if(active.revealElapsed<1000)queueRevealFrame();
}
function revealIntensity(){const t=Math.min(1,active.revealElapsed/1000);return t*t*(3-2*t);}
function queueRevealFrame(){
 if(revealFrame)return;
 const owner=active,advice=active.revealAdvice;
 revealFrame=requestAnimationFrame(now=>{
  revealFrame=0;
  if(!isOpen()||active!==owner||currentAdvice()!==advice)return;
  const cards=dlg.querySelectorAll('.p-card.a11-reveal');
  if(!cards.length||document.hidden||matrixHolding){owner.revealTick=null;queueRevealFrame();return;}
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)owner.revealElapsed=1000;
  else if(owner.revealTick!==null)owner.revealElapsed=Math.min(1000,owner.revealElapsed+Math.max(0,Math.min(50,now-owner.revealTick)));
  owner.revealTick=now;
  const intensity=revealIntensity();
  for(const card of cards){
   if(owner.revealElapsed>=1000){card.classList.remove('a11-reveal');card.style.removeProperty('--a11-glow');}
   else card.style.setProperty('--a11-glow',String(intensity));
  }
  if(owner.revealElapsed<1000)queueRevealFrame();
 });
}
function setCardReveal(b,suggested){
 b.classList.toggle('recommended',suggested);
 if(!suggested||active.revealElapsed>=1000){b.classList.remove('a11-reveal');b.style.removeProperty('--a11-glow');return;}
 b.style.setProperty('--a11-glow',String(revealIntensity()));b.classList.add('a11-reveal');
 queueRevealFrame();
}
function refreshAdviceInPlace(){
 if(matrixHolding){renderPending=true;return true;}
 const board=dlg.querySelector('.p-active-board'),hints=board?.querySelector('.p-decision-hints');
 if(!hints||dlg.dataset.phase!==active.state.phase)return false;
 const before=hints.offsetHeight;
 active.hintHeight=Math.max(active.hintHeight||0,before);board.style.setProperty('--advice-reserve',active.hintHeight+'px');
 const old=hints.querySelector('.p-pool-advice'),tmp=document.createDocumentFragment();
 recommendationNote(tmp,active.state.phase==='accept'?'away':'own');
 if(old)old.replaceWith(tmp);else hints.prepend(tmp);
 prepareReveal();
 for(const b of board.querySelectorAll('.p-card[data-pairing-side]')){
   const side=b.dataset.pairingSide,i=Number(b.dataset.pairingIndex),p=active[side][i],suggested=isRecommended(side,i);
   setCardReveal(b,suggested);
   b.setAttribute('aria-label',name(p)+' · '+factionLabel(p.faction)+(suggested?TMTI18n.t(" · Recommandé"):'')+(b.getAttribute('aria-pressed')==='true'?TMTI18n.t(" · Sélectionné"):''));
 }
 // Exception: an unusually long recommendation must remain completely visible.
 // Do not impose a fixed height or reintroduce an internal scrollbar.
 if(hints.offsetHeight>before+1){active.hintHeight=Math.max(active.hintHeight,hints.offsetHeight);board.style.setProperty('--advice-reserve',active.hintHeight+'px');scheduleBoardLayout();}
 return true;
}
function card(side,i,central=false){const s=active.state,p=active[side][i],mine=side==='own',sel=i===(mine?s.d:s.e)||(s.phase==='offer'&&(mine?s.ours:s.theirs).includes(i))||(s.phase==='accept'&&i===(mine?s.x:s.y));const suggested=isRecommended(side,i);const b=button('',()=>select(side,i),'p-card'+(sel||central?' selected':'')+(suggested?' recommended':''));b.dataset.pairingSide=side;b.dataset.pairingIndex=String(i);setCardReveal(b,suggested);const code=factionCodes[p.faction]||'?';b.dataset.faction=code;b.style.setProperty('--faction-tint',factionTints[code]||'#ede9df');const nick=playerNameNode(p,'span','p-name');nick.dataset.armyPlayer=p.id;nick.dataset.nickname=nick.title;nick.title='';nick.querySelector('.captain-star')?.removeAttribute('title');b.append(el('span',null,'p-aura'),nick,iconFor(p),el('span',factionLabel(p.faction),'p-code'));b.disabled=central&&!eligible(side,i);if(!central&&!eligible(side,i))b.setAttribute('aria-disabled','true');if(central&&!b.disabled){b.classList.add('p-central-action');}b.setAttribute('aria-pressed',String(sel));b.setAttribute('aria-label',name(p)+' · '+factionLabel(p.faction)+(suggested?TMTI18n.t(" · Recommandé"):'')+(sel?TMTI18n.t(" · Sélectionné"):''));b.title=name(p)+' · '+factionLabel(p.faction)+(central&&!b.disabled?' · '+(sel?TMTI18n.t("Cliquer pour retirer cette sélection"):TMTI18n.t("Cliquer pour retenir cet attaquant")):'');return b;}
function slot(label){const box=el('div',null,'p-slot');box.append(el('b','+'),el('span',label));return box;}
function pool(side){const box=el('div',null,'p-pool '+side),a=remaining(side);const cards=el('div',null,'p-cards');cards.dataset.count=a.length;cards.style.setProperty("--pool-count",String(a.length));for(const i of a)cards.append(card(side,i));box.append(cards);return box;}
function lane(attackSide) {
 const s=active.state, mine=attackSide==='own';
 const defenceSide=mine?'away':'own', defender=mine?s.e:s.d;
 const attackers=mine?s.ours:s.theirs, retained=mine?s.x:s.y;
 const row=el('div',null,'p-lane '+attackSide);
 const role=(text,side,group)=>{
   const caption=el('div',null,'p-role '+side+' '+group);
   caption.append(el('b',text),el('span',active[side+'Name']));
   return caption;
 };
 const attackRole=role(TMTI18n.t("Attaquants"),attackSide,'attack');
 if(s.phase==='offer')attackRole.firstChild.append(' '+attackers.length+'/2');
 if(s.phase==='accept'&&retained!=null)attackRole.title=TMTI18n.t("Retenu · ")+name(active[attackSide][retained]);
 const defenderCard=defender==null?slot(TMTI18n.t("Défenseur")):card(defenceSide,defender,true);
 defenderCard.classList.add('p-defender');
 row.append(role(TMTI18n.t("Défenseur"),defenceSide,'defence'),attackRole,defenderCard,el('span',TMTI18n.t("contre"),'p-vs'));
 for(let k=0;k<2;k++){
   const i=attackers[k];
   const item=i==null?slot(TMTI18n.t("Attaquant ")+(k+1)):card(attackSide,i,true);
   item.classList.add(k===0?'p-first-attacker':'p-second-attacker');
   if(i!=null&&s.phase==='accept'&&retained!==i){
     item.classList.remove('selected');item.classList.add('offered');
     if(isRecommended(attackSide,i))item.classList.add('recommended');
   }
   row.append(item);
 }
 return row;
}
function valid(){const s=active.state;return s.phase==='def'?s.d!=null&&s.e!=null:s.phase==='offer'?s.ours.length===2&&s.theirs.length===2:s.phase==='accept'?s.x!=null&&s.y!=null:false;}
// Ignore provisional recommendations while the matrix is being recalculated.
function extremeHints(kind){const s=active.state;if(loading||recError||!rec||rec.phase!==s.phase)return [];const range=kind==='truck'?'0-3':'17-20';return (rec[kind]||[]).filter(({i,j,opponentDefender})=>score(i,j)===range);}
// Display the exact objective used by the engine, without confusing weighted
// utility with battle points or a worst-case branch with a prediction.
function formatUtility(v){
 const fmt=x=>x.toLocaleString(TMTI18n.locale,{maximumFractionDigits:1});
 if(active.strategy==='global')return fmt(v)+TMTI18n.t(" points collectifs estimés");
 if(active.strategy==='balanced')return fmt(v)+TMTI18n.t(" points d’indice équilibré");
 const top=Math.floor(v/10000),rest=v-top*10000,good=Math.floor(rest/200);
 return top+' × 17-20, '+good+' × 14-16, '+fmt(rest-good*200)+TMTI18n.t(" points estimés");
}
function comparisonText(c){
 if(!c||!Number.isFinite(c.recommended))return '';
 if(c.alternative===null)return TMTI18n.t("Seul choix possible.");
 if(c.recommended===c.alternative)return TMTI18n.t("Équivalent à la meilleure alternative.");
 const fmt=x=>x.toLocaleString(TMTI18n.locale,{maximumFractionDigits:1});
 if(active.strategy==='global')return TMTI18n.t("Scénario défavorable : ")+fmt(c.recommended)+TMTI18n.t(" pts contre ")+fmt(c.alternative)+TMTI18n.t(" pts pour la meilleure alternative.");
 if(active.strategy==='balanced')return TMTI18n.t("Indice équilibré : ")+fmt(c.recommended)+TMTI18n.t(" contre ")+fmt(c.alternative)+TMTI18n.t(" pour la meilleure alternative.");
 const parts=v=>{const t=Math.floor(v/10000),r=v-t*10000,g=Math.floor(r/200);return [t,g,r-g*200];};
 const a=parts(c.recommended),b=parts(c.alternative),k=a.findIndex((v,i)=>v!==b[i]);
 return TMTI18n.t("Scénario défavorable : ")+fmt(a[k])+TMTI18n.t(" contre ")+fmt(b[k])+' '+[TMTI18n.t("match(s) à 17-20"),TMTI18n.t("match(s) à 14-16"),TMTI18n.t("points collectifs")][k]+'.';
}
function recommendationNote(pool,side){
 const s=active.state,source=s.phase==='accept'?'away':'own';
 if(side!==source)return;
 if(loading||decisionKey!==adviceDecisionKey()||recError){
   if(!loading){pool.append(el('p',decisionKey!==adviceDecisionKey()?TMTI18n.t("Calcul de la suggestion…"):recError,'p-pool-advice'));return;}
   // Reserve enough real text lines before the solver returns. The sizing text
   // is invisible and never exposed to assistive technology or the engine.
   const indices=s.phase==='accept'?s.theirs:remaining(source).filter(i=>s.phase!=='offer'||i!==s.d);
   const candidates=indices.map(i=>name(active[source][i])).sort((a,b)=>b.length-a.length);
   const longest=candidates[0]||'—',other=candidates[1]||longest;
   const title=s.phase==='def'?TMTI18n.t("Défenseur conseillé : ")+longest:s.phase==='offer'?TMTI18n.t("Attaquants conseillés : ")+longest+' + '+other:TMTI18n.t("Attaquant adverse à retenir : ")+longest;
   const against=s.phase==='def'?'':TMTI18n.t("Contre ")+name(s.phase==='offer'?active.away[s.e]:active.own[s.d])+(s.phase==='offer'?' : 17-20 / 17-20. ':' : 17-20. ');
   const detail=comparisonText({recommended:159.5,alternative:158.5});
   const alt=TMTI18n.t(" Alternative : ")+longest+(s.phase==='offer'?' + '+other:'')+'.';
   const tie=s.phase==='offer'?alt:' '+TMTI18n.t("Choix équivalents : ")+candidates.join(' / ')+'.';
   const note=el('div',null,'p-pool-advice a11-loading-note');
   const reserve=el('div',null,'a11-loading-reserve');reserve.setAttribute('aria-hidden','true');
   // Measure both plausible shapes separately. Never reserve a fictional long
   // comparison plus the full tie list (those cannot occur together).
   for(const text of [against+detail+alt,against+comparisonText({recommended:10,alternative:10})+tie]){const sample=el('div');sample.append(el('strong','✧ '+title),el('span',text));reserve.append(sample);}
   const status=el('p',TMTI18n.t("Calcul de la suggestion…"),'a11-loading-label');status.setAttribute('role','status');note.append(reserve,status);pool.append(note);return;
 }
 const advice=currentAdvice();if(!advice)return;
 const own=advice.own||[],away=advice.away||[],comparison=advice.comparison;
 const offer=s.phase==='offer',accept=s.phase==='accept',chosen=accept?away:own;
 if(chosen.length!==(offer?2:1)||chosen.some(i=>!remaining(source).includes(i)))return;
 const ties=advice.equivalentChoices||[];
 const title=s.phase==='def'?TMTI18n.t("Défenseur conseillé : ")+name(active.own[own[0]]):offer?TMTI18n.t("Attaquants conseillés : ")+own.map(i=>name(active.own[i])).join(' + '):TMTI18n.t("Attaquant adverse à retenir : ")+name(active.away[away[0]]);
 const alternative=comparison?.alternativeChoice;
 const altNames=(Array.isArray(alternative)?alternative:alternative==null?[]:[alternative]).map(i=>name(active[source][i])).join(' + ');
 const detail=comparisonText(comparison);
 const contextText=s.phase==='def'?'':offer?TMTI18n.t("Contre ")+name(active.away[s.e])+' : '+own.map(i=>score(i,s.e)).join(' / ')+'. ':TMTI18n.t("Contre ")+name(active.own[s.d])+' : '+score(s.d,away[0])+'. ';
 const tieNames=ties.length>1&&!offer?ties.map(i=>name(active[source][i])).join(' / '):'';
 const altText=tieNames?' '+TMTI18n.t("Choix équivalents : ")+tieNames+'.':altNames?TMTI18n.t(" Alternative : ")+altNames+'.':'';
 const box=el('div',null,'p-pool-advice');
 box.append(el('strong','✧ '+title),el('span',contextText+(detail||TMTI18n.t("Comparaison chiffrée non fournie par le moteur."))+altText));
 pool.append(box);
}
function selectionProgress(s){
 if(s.phase==='offer')return (s.ours.length+s.theirs.length)+'/4 · '+active.ownName+' '+s.ours.length+'/2 · '+active.awayName+' '+s.theirs.length+'/2';
 const defending=s.phase==='def', us=defending?s.d:s.y, them=defending?s.e:s.x;
 // In the acceptance phase we choose y, the opponent chooses x.
 const count=Number(us!=null)+Number(them!=null);
 if(count===2)return TMTI18n.t("2/2 · Prêt à valider");
 if(count===0)return '0/2 · '+(defending?TMTI18n.t("Choisis les défenseurs"):TMTI18n.t("Indique les attaquants retenus"));
 return '1/2 · '+(defending?(us==null?TMTI18n.t("Ton défenseur à choisir"):TMTI18n.t("Défenseur adverse à renseigner")):(us==null?TMTI18n.t("Ton choix à indiquer"):TMTI18n.t("Choix adverse à renseigner")));
}
function decisionBar(help){
 const s=active.state, bar=el('div',null,'p-decision');
 const progress=el('span',selectionProgress(s),'p-progress');
 progress.setAttribute('role','status');
 const controls=el('div',null,'p-controls');
 const back=button(TMTI18n.t("← Retour"),previous);back.disabled=!active.history.length;
 const label=s.phase==='def'?TMTI18n.t("Valider les défenseurs"):s.phase==='offer'?TMTI18n.t("Valider les attaquants"):TMTI18n.t("Valider l’appariement · cycle ")+(Math.floor(s.matches.length/2)+1);
 const next=button(label,validate,'primary');next.disabled=!valid();
 const hints=el('div',null,'p-decision-hints');recommendationNote(hints,s.phase==='accept'?'away':'own');hints.append(el('p',help,'p-help'),progress);controls.append(back,next);bar.append(hints,controls);
 return bar;
}
function extremeTitle(i,kind,confirmed=false){const player=name(active.own[i]);return kind==='truck'?(confirmed?player+TMTI18n.t(" a bien été jeté sous le bus pour le bien de l’équipe. Merci à lui 👍"):TMTI18n.t("Jeter ")+player+TMTI18n.t(" sous le bus 👍")):(confirmed?player+TMTI18n.t(" est officiellement chauffeur de bus. À lui de rouler sur son adversaire ! 👍"):TMTI18n.t("Mettre ")+player+TMTI18n.t(" au volant du bus 👍"));}
// Transient feedback belongs to the explicit user action, never to render() or a stored state.
let selectionToast=null,selectionTimer=null;
function clearSelectionToast(){clearTimeout(selectionTimer);selectionTimer=null;selectionToast?.remove();selectionToast=null;}
function showSelectionToast(items){
 clearSelectionToast();if(!items.length)return;
 const overlay=el('div',null,'p-selection-toast');overlay.setAttribute('role','status');overlay.setAttribute('aria-live','polite');
 for(const item of items){const box=el('div',null,'p-selection-message '+(item.kind==='basher'?'p-selection-basher':'p-selection-truck'));box.tabIndex=0;box.setAttribute('role','button');box.setAttribute('aria-label',extremeTitle(item.i,item.kind,!!item.confirmed)+TMTI18n.t(" — Fermer"));box.addEventListener('click',e=>{e.stopPropagation();clearSelectionToast();});box.addEventListener('keydown',e=>{if(['Enter',' ','Escape'].includes(e.key)){e.preventDefault();e.stopPropagation();clearSelectionToast();}});box.append(el('strong',extremeTitle(item.i,item.kind,!!item.confirmed)),el('small',item.detail));overlay.append(box);}
 document.body.append(overlay);selectionToast=overlay;selectionTimer=setTimeout(clearSelectionToast,5000);
}
// A warning describes a possible forced reply; only final validation confirms a pairing.
const bandKind=v=>v==='0-3'?'truck':v==='17-20'?'basher':null;
const warnedPlayers=new Set();
function notifySelection(side,i){
 // A provisional notice is feedback on the selected allied card only.
 if(side!=='own')return;
 const s=active.state,items=[];
 function add(player,kind,detail){if(player!==i||!kind)return;const key=JSON.stringify([active.key,s.matches.length,s.phase,s.d,s.e,s.ours,s.theirs,s.x,s.y,player,kind]);if(warnedPlayers.has(key))return;warnedPlayers.add(key);items.push({i:player,kind,detail});}
 function checkDefender(opponents,offered){if(s.d==null)return;for(const kind of ['truck','basher']){const replies=opponents.filter(j=>bandKind(score(s.d,j))===kind);if(replies.length<2)continue;const list=replies.slice(0,2).map(j=>name(active.away[j])+' ('+score(s.d,j)+')').join(TMTI18n.t(" et "));add(s.d,kind,(kind==='truck'?(offered?TMTI18n.t("Les deux attaquants proposés sont à 0–3. "):TMTI18n.t("L’adversaire peut proposer deux attaquants à 0–3. ")):(offered?TMTI18n.t("Les deux attaquants proposés sont à 17–20. "):TMTI18n.t("L’adversaire peut proposer deux attaquants à 17–20. ")))+replies.slice(0,2).map(j=>name(active.away[j])).join(TMTI18n.t(" et "))+'.');}}
 if(s.phase==='def')checkDefender(remaining('away'),false);
 if(s.phase==='offer'){
   if(s.e!=null&&s.ours.length===2){const kinds=s.ours.map(a=>bandKind(score(a,s.e)));if(kinds[0]&&kinds[0]===kinds[1])for(const a of s.ours)add(a,kinds[0],TMTI18n.t("Les deux attaquants proposés sont dans cette catégorie contre ")+name(active.away[s.e])+TMTI18n.t(" ; seul celui retenu sera confirmé."));}
 }
 if(items.length)showSelectionToast(items);
}

function confirmRound(){const s=active.state,add=PairingRules.resolve(active.n,s);const lines=add.map(([i,j])=>name(active.own[i])+TMTI18n.t(" contre ")+name(active.away[j])+' · '+(score(i,j)||'…'));const left=active.n-s.matches.length;const explanation=left===3?TMTI18n.t("Les deux attaquants refusés s’affrontent."):left===4?TMTI18n.t("Chaque attaquant refusé affronte le joueur adverse non proposé."):TMTI18n.t("Les attaquants refusés réintègrent le pool pour le cycle suivant.");clearSelectionToast();if(!confirm(TMTI18n.t("Voulez-vous valider l’appariement ?\n\n")+lines.join('\n')+'\n\n'+explanation))return;
 const notifications=add.flatMap(([i,j])=>{const range=score(i,j),kind=bandKind(range);return kind?[{i,kind,confirmed:true,detail:name(active.away[j])+' · '+range+TMTI18n.t(" · Appariement validé")}]:[];});
 snapshot();const matches=[...s.matches,...add];active.state={...fresh(),matches,phase:matches.length===active.n?'done':'def'};persist();updateAdvice(true);showSelectionToast(notifications);
}
function validate(){if(matrixHolding||!valid())return;clearSelectionToast();const s=active.state;if(s.phase==='accept'){confirmRound();return;}snapshot();delete s.truckNotice;delete s.basherNotice;s.phase=s.phase==='def'?'offer':'accept';persist();updateAdvice(true);}
function results(){const s=active.state,box=el('details',null,'p-results');box.open=s.phase==='done';box.append(el('summary',s.matches.length+' / '+active.n+TMTI18n.t(" matchs validés")));let lo=0,hi=0,known=0;for(const [i,j] of s.matches){const v=score(i,j),index=labels.indexOf(v),row=el('div',null,'p-result');if(index>=0){lo+=estimateBounds[index][0];hi+=estimateBounds[index][1];known++;}row.append(el('span',name(active.own[i])),el('span',name(active.away[j])),el('span',v||'…',color(v)));box.append(row);}if(s.matches.length)box.append(el('p',known===s.matches.length?TMTI18n.t("Somme des fourchettes : ")+lo+'–'+hi+' / '+(20*active.n):TMTI18n.t("Total non calculable : estimation(s) manquante(s)."),'p-footnote'));return box;}
function matrixPanel(){const panel=el('aside',null,'p-matrix-panel'),h=el('div',null,'p-matrix-heading');h.append(el('h3',TMTI18n.t("Matrice de l’équipe")),el('span',localDemo?TMTI18n.t("Démonstration · données locales"):online?TMTI18n.t("Synchronisation automatique"):TMTI18n.t("Hors ligne · données locales"),'p-sync'));panel.dataset.size=String(active.n);panel.style.setProperty('--matrix-rows',String(active.own.length+1));panel.append(h,el('p',active.ownName+' / '+active.awayName,'p-footnote'));const wrap=el('div',null,'p-matrix-wrap matrix-scroll'),tbl=el('table',null,'p-matrix');wrap.setAttribute('role','region');wrap.setAttribute('aria-label',TMTI18n.t("Matrice des estimations, adversaires en colonnes"));tbl.setAttribute('aria-label',TMTI18n.t("Matrice de l’équipe — estimations"));tbl.style.setProperty('--cols',active.away.length+1);const header=el('tr');header.append(el('th',''));const a=remaining('own'),b=remaining('away');for(let j=0;j<active.away.length;j++){const th=el('th');th.scope='col';th.append(person(active.away[j]));if(!b.includes(j))th.classList.add('p-paired');header.append(th)}const thead=el('thead');thead.append(header);tbl.append(thead);const body=el('tbody');for(let i=0;i<active.own.length;i++){const tr=el('tr'),th=el('th');th.scope='row';th.append(person(active.own[i]));if(!a.includes(i))th.classList.add('p-paired');tr.append(th);for(let j=0;j<active.away.length;j++){const v=score(i,j),needed=a.includes(i)&&b.includes(j),paired=active.state.matches.some(m=>m[0]===i&&m[1]===j);const td=el('td',v||'…',color(v)|| (v?'legacy':'empty'));if(!needed)td.classList.add('p-paired');if(needed&&!labels.includes(v))td.classList.add('p-missing');markCaptainEstimate(td,active.m.id,active.own[i].id,active.away[j].id);if(paired){td.classList.add('p-confirmed');td.append(el('span','✓','p-matrix-check'))}td.title=name(active.own[i])+' / '+name(active.away[j])+': '+(v||TMTI18n.t("à renseigner"))+(v&&!labels.includes(v)?TMTI18n.t(" (ancienne fourchette)"):'');if(needed&&!paired)wireMissingEstimate(td,active.m,active.own[i],active.away[j]);tr.append(td)}body.append(tr)}tbl.append(body);wrap.append(tbl);panel.append(wrap);panel.append(el('p',TMTI18n.t("Contour rouge : estimation à actualiser. ✓ : match validé. Survole un pseudo pour lire sa liste d’armée, ou clique pour ouvrir la fiche."),'p-footnote'));return panel;}
let layoutRequest=0;
// R01 card captions: one responsive font for the entire board, including
// factions not present in the current roster. No per-faction shrinking.
function factionLines(full,room,ctx){
 const width=t=>{const m=ctx.measureText(t);return Math.max(m.width,m.actualBoundingBoxLeft+m.actualBoundingBoxRight);};
 if(width(full)<=room)return [full];
 const words=full.split(/\s+/);let lines=[full],best=Infinity;
 for(let i=1;i<words.length;i++){
   const a=words.slice(0,i).join(' '),b=words.slice(i).join(' '),w=Math.max(width(a),width(b));
   if(w<best){best=w;lines=[a,b];}
 }
 return lines;
}
function fitFactionCaptions(cards,base,ctx,mobile){
 const entries=cards.map(card=>({card,caption:card.querySelector('.p-code')})).filter(x=>x.caption);
 if(!entries.length)return;
 for(const {caption} of entries){
   if(!caption.dataset.fullFaction)caption.dataset.fullFaction=caption.textContent.trim();
   caption.style.setProperty('--caption-band',2.08*base+'px');
   caption.style.setProperty('--caption-shift','0px');
 }
 const style=getComputedStyle(entries[0].caption),family=style.fontFamily,weight=style.fontWeight;
 // Reserve space inside the decorative frame, not merely inside the card box.
 const room=Math.max(1,Math.min(...entries.map(({card,caption})=>Math.min(caption.clientWidth,card.getBoundingClientRect().width-2*Math.max(5,Math.min(8,card.clientWidth*.065)))-1)));
 const bounds=({card,caption})=>{const c=card.getBoundingClientRect(),b=caption.getBoundingClientRect();return {top:b.top+1,bottom:c.bottom-(mobile?3:4)};};
 const height=Math.max(1,Math.min(...entries.map(e=>{const b=bounds(e);return b.bottom-b.top-3;})));
 const all=[...new Set([...factions,...entries.map(({caption})=>caption.dataset.fullFaction)])];
 const font=s=>{ctx.font=`${weight} ${s}px ${family}`;};
 const fits=s=>{font(s);return all.every(full=>{
   const lines=factionLines(full,room,ctx),ms=lines.map(t=>ctx.measureText(t));
   const inkHeight=ms[0].actualBoundingBoxAscent+ms[ms.length-1].actualBoundingBoxDescent+(ms.length-1)*s;
   return ms.every(m=>Math.max(m.width,m.actualBoundingBoxLeft+m.actualBoundingBoxRight)<=room)&&inkHeight<=height;
 });};
 let size=Math.floor((base+2)*10)/10;
 while(size>.5&&!fits(size))size=Math.round((size-.1)*10)/10;
 font(size);
 for(const {card,caption} of entries){
   const lines=factionLines(caption.dataset.fullFaction,room,ctx);
   caption.style.setProperty('font-size',size+'px','important');
   if(caption.dataset.lines!==lines.join('\n')||!caption.querySelector('.p-faction-baseline')){
     caption.replaceChildren(...lines.map(line=>{const span=el('span',line,'p-faction-line'),marker=el('i',null,'p-faction-baseline');marker.setAttribute('aria-hidden','true');span.append(marker);return span;}));
     caption.dataset.lines=lines.join('\n');
   }
   // Use actual glyph ascent/descent, rather than centering CSS line boxes.
   const nodes=[...caption.children],ink=nodes.map((node,i)=>{
     const baseline=node.lastElementChild.getBoundingClientRect().top,m=ctx.measureText(lines[i]);
     return {top:baseline-m.actualBoundingBoxAscent,bottom:baseline+m.actualBoundingBoxDescent};
   });
   const b=bounds({card,caption}),top=Math.min(...ink.map(x=>x.top)),bottom=Math.max(...ink.map(x=>x.bottom));
   caption.style.setProperty('--caption-shift',((b.top+b.bottom-top-bottom)/2)+'px');
 }
}
function spacePoolNames(board){
 const cards=[...board.querySelectorAll('.p-card')].filter(c=>c.clientWidth>0),mobile=phoneLayout();
 if(!cards.length)return;
 const minWidth=Math.min(...cards.map(c=>c.clientWidth));
 const base=mobile?Math.min(10,Math.max(7,minWidth*.17)):Math.min((innerWidth>=1024?Math.max(12,innerHeight*.012):12),Math.max(9,minWidth*.14));
 const size=Math.floor((base+(mobile?.5:1))*10)/10,ctx=document.createElement('canvas').getContext('2d');
 const sample=getComputedStyle(cards[0].querySelector('.p-name'));
 for(const card of cards){const nick=card.querySelector('.p-name');if(!nick)continue;const reserve=nick.querySelector('.captain-star')?2*(size*.85+3):0;const room=Math.max(1,card.clientWidth-2*Math.max(5,Math.min(8,card.clientWidth*.075)));const label=nick.dataset.nickname||nick.textContent.replace('★','');ctx.font=`${sample.fontWeight} ${size}px ${sample.fontFamily}`;const scale=Math.min(1,room/Math.max(1,ctx.measureText(label).width+reserve));nick.style.setProperty('font-size',size+'px','important');nick.style.transform='scaleX('+scale+')';}
 fitFactionCaptions(cards,Math.min(mobile?9:(innerWidth>=1024?Math.max(11,innerHeight*.011):10),Math.max(7,base*.95)),ctx,mobile);
}
function scheduleBoardLayout(){
 if(layoutRequest)return;
 layoutRequest=requestAnimationFrame(()=>{
   layoutRequest=0;
   const board=dlg.querySelector('.p-active-board');
   if(!board||dlg.hidden)return;
   if(phoneLayout()){const v=window.visualViewport,w=Math.min(board.clientWidth||innerWidth,v?.width||innerWidth),h=v?.height||innerHeight;const target=Math.floor(h*.125/1.5);board.style.setProperty("--phone-card",Math.max(28,Math.min(target,Math.floor((w-18-(active.n-1)*3)/active.n)))+"px");}
   fitPhoneFocus(board);
   const topPool=board.querySelector('.p-pool.away'),bottomPool=board.querySelector('.p-pool.own');
   if(!topPool||!bottomPool)return;
   if(window.matchMedia('(min-width:1024px)').matches&&!phoneLayout()){
     if(innerHeight>=601){
       // D16: target 14% of the usable viewport in height, then fit the actual
       // common board geometry. No per-mode or per-phase hard-coded reservation.
       const available=Math.min(innerWidth*14/15,innerWidth-96);
       const horizontal=Math.floor((available-16-(active.n-1)*10)/active.n);
       const lane=board.querySelector('.p-lane'),lc=lane&&getComputedStyle(lane);
       const tracks=lc?.gridTemplateColumns.split(/\s+/).map(parseFloat)||[];
       const laneRoom=tracks.length===4?Math.floor(Math.min(tracks[0],tracks[2],tracks[3])):Math.floor((available*.44-96)/3);
       const target=Math.max(32,Math.min(Math.ceil(innerHeight*.14/1.5),horizontal,laneRoom));
       const parts=['.p-pool.away','.p-team-edge.away','.p-layout','.p-team-edge.own','.p-pool.own','.p-bottom-dock'].map(sel=>board.querySelector(sel));
       const bc=getComputedStyle(board),gap=parseFloat(bc.rowGap)||0;
       const chrome=(parseFloat(bc.getPropertyValue('--d16-focus-top'))||48)+(parseFloat(bc.getPropertyValue('--d16-focus-bottom'))||7);
       const outer=e=>{const c=getComputedStyle(e);return e.getBoundingClientRect().height+(parseFloat(c.marginTop)||0)+(parseFloat(c.marginBottom)||0);};
       const needed=()=>chrome+gap*(parts.length-1)+parts.reduce((sum,e)=>sum+(e?outer(e):0),0);
       let width=target;
       board.style.setProperty('--card-width',width+'px');
       // Shrink only where the actual board cannot fit, keeping matrix minimums
       // and every control intact. Very short viewports may scroll rather than clip.
       while(width>32&&needed()>innerHeight-2){
         width=Math.max(32,width-Math.max(1,Math.ceil((needed()-innerHeight+2)/6)));
         board.style.setProperty('--card-width',width+'px');
       }
       board.dataset.d16Fit=needed()<=innerHeight-2?'fit':'scroll';
     }else{
     const focused=document.body.classList.contains('workspace-focused');
     // Preserve one row of cards, including the 10px gaps and 6px side margins.
     const horizontal=Math.floor((board.clientWidth-24-12-(active.n-1)*10)/active.n);
     // Stable sizing per viewport, never per phase or recommendation text.
     const center=board.querySelector('.p-center');
     const laneRoom=Math.floor(((center?.clientWidth||board.clientWidth/2)-66)/3);
     const vertical=focused?Math.floor((window.innerHeight-390)/6):Math.round(window.innerHeight*.13);
     const target=Math.max(32,Math.min(focused?126:138,vertical,horizontal,laneRoom));
     board.style.setProperty('--card-width',target+'px');
     if(focused){
       const layout=board.querySelector('.p-layout');
       // Fit the whole centre, not just its visible scroll viewport. Keep a safe scroll fallback if the viewport is unusually short.
       let width=target;
       for(let i=0;i<30&&layout&&center;i++){
         const overflow=Math.max(layout.scrollHeight-layout.clientHeight,center.scrollHeight-center.clientHeight,board.scrollHeight-board.clientHeight);
         if(overflow<=1||width<=32)break;
         width=Math.max(32,width-Math.max(1,Math.ceil(overflow/6)));
         board.style.setProperty('--card-width',width+'px');
       }
     }
     }
   }
   if(document.body.classList.contains('workspace-focused')&&window.matchMedia('(orientation:landscape) and (any-pointer:coarse) and (max-width:950px) and (max-height:600px)').matches){
     const ref=topPool.querySelector('.p-card')||bottomPool.querySelector('.p-card');
     if(ref){board.style.setProperty('--landscape-slot-width',ref.offsetWidth+'px');board.style.setProperty('--landscape-slot-height',ref.offsetHeight+'px');}
   }
   spacePoolNames(board);
   updateMatrixLayout();
 });
}
window.addEventListener('resize',()=>{
 if(!isOpen())return;
 dlg.style.removeProperty('min-height');active.hintSizeKey=null;active.hintHeight=0;
 const board=dlg.querySelector('.p-active-board');if(board){board.style.removeProperty('--advice-reserve');spacePoolNames(board);}
 scheduleBoardLayout();
});

function cycleProgress(n,s){
 const count=n===8?3:n===4?1:2,done=s.phase==='done',cycle=done?count:Math.min(count,Math.floor(s.matches.length/2)+1),phase=done?3:['def','offer','accept'].indexOf(s.phase),labels=[TMTI18n.t("Défenseurs"),TMTI18n.t("Attaquants"),TMTI18n.t("Appariement")],completed=done?count*3:(cycle-1)*3+phase;
 const box=el('div',null,'p-cycle-progress p-timeline');box.setAttribute('role','progressbar');box.setAttribute('aria-label',TMTI18n.t("Progression de l’appariement"));box.setAttribute('aria-valuemin','0');box.setAttribute('aria-valuemax',String(count*3));box.setAttribute('aria-valuenow',String(completed));
 // Compact cycle indicator; accessible progress label is preserved.
 const track=el('div',null,'p-cycle-track'),icons=["<g transform=\"translate(1.5 1.5) scale(0.041015625)\" fill=\"currentColor\"><path d=\"M256 0c4.6 0 9.2 1 13.4 2.9L457.7 82.8c22 9.3 38.4 31 38.3 57.2c-.5 99.2-41.3 280.7-213.6 363.2c-16.7 8-36.1 8-52.8 0C57.3 420.7 16.5 239.2 16 140c-.1-26.2 16.3-47.9 38.3-57.2L242.7 2.9C246.8 1 251.4 0 256 0zm0 66.8l0 378.1C394 378 431.1 230.1 432 141.4L256 66.8s0 0 0 0z\"/></g>", "<g transform=\"translate(12 12) rotate(-42) scale(.94) translate(-12 -12)\"><path d=\"M12 1 15 5 14 14 18 14 18 16 13.5 16 13.5 20.5 15 21.5 12 23 9 21.5 10.5 20.5 10.5 16 6 16 6 14 10 14 9 5Z\" fill=\"var(--step-paper,#eee6d4)\" stroke=\"var(--step-paper,#eee6d4)\" stroke-width=\"2.6\" stroke-linejoin=\"round\"/><path d=\"M12 1 15 5 14 14 18 14 18 16 13.5 16 13.5 20.5 15 21.5 12 23 9 21.5 10.5 20.5 10.5 16 6 16 6 14 10 14 9 5Z\" fill=\"currentColor\" stroke-linejoin=\"round\"/><path d=\"M12 5V12.5\" fill=\"none\" stroke=\"var(--step-paper,#eee6d4)\" stroke-width=\".75\" stroke-linecap=\"round\"/></g><g transform=\"translate(12 12) rotate(42) scale(.94) translate(-12 -12)\"><path d=\"M12 1 15 5 14 14 18 14 18 16 13.5 16 13.5 20.5 15 21.5 12 23 9 21.5 10.5 20.5 10.5 16 6 16 6 14 10 14 9 5Z\" fill=\"var(--step-paper,#eee6d4)\" stroke=\"var(--step-paper,#eee6d4)\" stroke-width=\"2.6\" stroke-linejoin=\"round\"/><path d=\"M12 1 15 5 14 14 18 14 18 16 13.5 16 13.5 20.5 15 21.5 12 23 9 21.5 10.5 20.5 10.5 16 6 16 6 14 10 14 9 5Z\" fill=\"currentColor\" stroke-linejoin=\"round\"/><path d=\"M12 5V12.5\" fill=\"none\" stroke=\"var(--step-paper,#eee6d4)\" stroke-width=\".75\" stroke-linecap=\"round\"/></g>", "<g transform=\"translate(1.5 3.5999999999999996) scale(0.0328125)\" fill=\"currentColor\"><path d=\"M323.4 85.2l-96.8 78.4c-16.1 13-19.2 36.4-7 53.1c12.9 17.8 38 21.3 55.3 7.8l99.3-77.2c7-5.4 17-4.2 22.5 2.8s4.2 17-2.8 22.5l-20.9 16.2L512 316.8 512 128l-.7 0-3.9-2.5L434.8 79c-15.3-9.8-33.2-15-51.4-15c-21.8 0-43 7.5-60 21.2zm22.8 124.4l-51.7 40.2C263 274.4 217.3 268 193.7 235.6c-22.2-30.5-16.6-73.1 12.7-96.8l83.2-67.3c-11.6-4.9-24.1-7.4-36.8-7.4C234 64 215.7 69.6 200 80l-72 48 0 224 28.2 0 91.4 83.4c19.6 17.9 49.9 16.5 67.8-3.1c5.5-6.1 9.2-13.2 11.1-20.6l17 15.6c19.5 17.9 49.9 16.6 67.8-2.9c4.5-4.9 7.8-10.6 9.9-16.5c19.4 13 45.8 10.3 62.1-7.5c17.9-19.5 16.6-49.9-2.9-67.8l-134.2-123zM16 128c-8.8 0-16 7.2-16 16L0 352c0 17.7 14.3 32 32 32l32 0c17.7 0 32-14.3 32-32l0-224-80 0zM48 320a16 16 0 1 1 0 32 16 16 0 1 1 0-32zM544 128l0 224c0 17.7 14.3 32 32 32l32 0c17.7 0 32-14.3 32-32l0-208c0-8.8-7.2-16-16-16l-80 0zm32 208a16 16 0 1 1 32 0 16 16 0 1 1 -32 0z\"/></g>"];
 for(let c=0;c<count;c++){const group=el('div',null,'p-cycle-group'+(c+1===cycle&&!done?' current':''));group.append(el('small',TMTI18n.t("Cycle ")+(c+1)));const row=el('div',null,'p-cycle-icons');labels.forEach((label,i)=>{const index=c*3+i,state=index<completed?'past':index===completed&&!done?'current':'future';const cell=el('span',null,'p-cycle-icon '+state);cell.title=label;cell.setAttribute('aria-label',label+' '+(state==='past'?TMTI18n.t("validé"):state==='current'?TMTI18n.t("en cours"):TMTI18n.t("à venir")));if(state==='current')cell.setAttribute('aria-current','step');const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');svg.classList.add("p-icon-mobile");svg.innerHTML=icons[i];const desktop=svg.cloneNode(false);desktop.classList.remove("p-icon-mobile");desktop.classList.add("p-icon-desktop");const old=document.createElementNS(svg.namespaceURI,"path");old.setAttribute("d",["M12 2 3 6v6c0 5 5 9 9 10 4-1 9-5 9-10V6z","M3 3l7 7m4 4 7 7M21 3l-7 7m-4 4-7 7M3 7l4-4m10 18 4-4M17 3l4 4M3 17l4 4","M2 12l5-5 5 3 5-3 5 5-5 7-5-3-5 3z M9 13l3 3 3-3"][i]);old.setAttribute("fill","none");old.setAttribute("stroke","currentColor");old.setAttribute("stroke-width","1.8");old.setAttribute("stroke-linejoin","round");old.setAttribute("stroke-linecap","round");desktop.append(old);cell.append(desktop,svg,el('small',[TMTI18n.t("Déf."),TMTI18n.t("Att."),TMTI18n.t("App.")][i]));row.append(cell);if(i<2)row.append(el('i',null,'p-cycle-connector'+(index<completed?' past':'')));});group.append(row);track.append(group);}
 box.append(track,el('div',done?TMTI18n.t("Appariement terminé"):labels[phase],'p-cycle-status'));return box;
}
function syncPairingFocus(){const focused=document.body.classList.contains('workspace-focused');for(const b of dlg.querySelectorAll('.p-focus')){b.setAttribute('aria-pressed',String(focused));b.querySelector('span').textContent=focused?TMTI18n.t("Quitter le plein écran"):TMTI18n.t("Plein écran");b.title=focused?TMTI18n.t("Quitter le plein écran"):TMTI18n.t("Plein écran");b.setAttribute('aria-label',b.title);b.querySelector('path').setAttribute('d',focused?'M5 5l10 10M15 5L5 15':'M2 8V2h6m4 0h6v6m0 4v6h-6m-4 0H2v-6');}}
function pairingFocusButton(){const b=button('',()=>{releaseMatrix();const focused=document.body.classList.toggle('workspace-focused');dlg.style.removeProperty('min-height');if(active){active.hintSizeKey=null;active.hintHeight=0;}dlg.querySelector('.p-active-board')?.style.removeProperty('--advice-reserve');if(active?.state.phase==='done')render();syncPairingFocus();syncWorkspaceFocus();scheduleBoardLayout();if(phoneLayout()){window.scrollTo(0,0);return;}requestAnimationFrame(()=>requestAnimationFrame(()=>{if(!focused){window.scrollTo({top:0,behavior:'instant'});return;}const board=dlg.querySelector('.p-active-board');if(!board)return;const a=board.querySelector('.p-pool.away'),z=board.querySelector('.p-pool.own');if(!a||!z)return;const top=a.getBoundingClientRect().top+window.scrollY,bottom=z.getBoundingClientRect().bottom+window.scrollY;const start=top;const span=bottom-start;window.scrollTo({top:Math.max(0,span<=window.innerHeight?start-(window.innerHeight-span)/2:top-8),behavior:'instant'});scheduleBoardLayout();}));},'p-focus');b.type='button';const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 20 20');svg.setAttribute('aria-hidden','true');const path=document.createElementNS(svg.namespaceURI,'path');path.setAttribute('d','M2 8V2h6m4 0h6v6m0 4v6h-6m-4 0H2v-6');path.setAttribute('fill','none');path.setAttribute('stroke','currentColor');path.setAttribute('stroke-width','1.6');svg.append(path);b.append(svg,el('span',TMTI18n.t("Plein écran")));return b;}
document.addEventListener('keydown',e=>{if(e.key==='Escape')syncPairingFocus();});
const phoneLayout=()=>matchMedia('(max-width:700px), (any-pointer:coarse) and (max-width:950px) and (max-height:600px)').matches;
function fitPhoneFocus(board){
 const focused=phoneLayout()&&document.body.classList.contains('workspace-focused');
 const keys=['--focus-x','--focus-y','--focus-w','--focus-h','--focus-scale','--focus-dock',...['top','right','bottom','left'].map(k=>'--focus-safe-'+k)];
 if(!focused){for(const k of keys)board.style.removeProperty(k);return;}
 const v=window.visualViewport,w=v?.width||innerWidth,h=v?.height||innerHeight;
 const landscape=w>h,computed=getComputedStyle(board);
 const safe=Object.fromEntries(['top','right','bottom','left'].map(k=>[k,Math.max(0,parseFloat(computed.getPropertyValue('--tmt-safe-'+k))||0)]));
 // Reserve the actual safe-area pixels even when the board is scaled down.
 // Do not assume the browser chrome will hide or use screen.height.
 const minH=landscape?360:600,usableH=Math.max(1,h-safe.top-safe.bottom);
 let scale=Math.min(1,usableH/minH);
 function applyScale(){
   for(const [k,val] of Object.entries({'--focus-x':(v?.offsetLeft||0)+'px','--focus-y':(v?.offsetTop||0)+'px','--focus-w':w/scale+'px','--focus-h':h/scale+'px','--focus-scale':scale}))board.style.setProperty(k,val);
   for(const [k,val] of Object.entries(safe))board.style.setProperty('--focus-safe-'+k,val/scale+'px');
 }
 applyScale();
 // The CSS lanes use viewport-relative sizes. With safe areas or long advice,
 // measure the actual overlap and give the flex layout enough logical height.
 // Fit the already validated layout rather than hiding or reordering controls.
 if(!board.classList.contains('p-show-matrix'))for(let i=0;i<10;i++){
   const bottom=selector=>board.querySelector(selector)?.getBoundingClientRect().bottom;
   const top=selector=>board.querySelector(selector)?.getBoundingClientRect().top;
   // The allied team label sits BEFORE the pool. Reserve it explicitly, even
   // when asynchronously updated recommendations wrap onto additional lines.
   const overlaps=[['.p-pool.away','.p-lane.away'],['.p-lane.away','.p-lane.own'],['.p-lane.own','.p-decision'],['.p-decision .p-controls','.p-pool.own'],['.p-decision','.p-pool.own'],['.p-decision-hints','.p-pool.own'],['.p-pool.own','.p-bottom-dock'],[':scope.p-focus-completed > .p-controls','.p-bottom-dock']];
   if(!landscape)overlaps.push(['.p-decision','.p-team-edge.own'],['.p-decision-hints','.p-team-edge.own'],['.p-decision .p-controls','.p-team-edge.own'],['.p-team-edge.own','.p-pool.own']);
   const excess=Math.max(0,...overlaps.map(([a,b,gap=0])=>(bottom(a)??-Infinity)-(top(b)??Infinity)+gap));
   if(excess<=1)break;
   scale=Math.max(.2,scale*usableH/(usableH+excess+8));applyScale();
 }
 else {
   // The overlay must not change the scale already fitted to the board.
   const saved=Number(board.dataset.fitScale);
   if(saved>0&&saved<scale){scale=saved;applyScale();}
 }
 board.dataset.fitScale=String(scale);
 const dock=board.querySelector('.p-bottom-dock');if(dock)board.style.setProperty('--focus-dock',Math.max(1,board.offsetHeight-dock.offsetTop)+'px');
}
window.visualViewport?.addEventListener('resize',()=>{if(isOpen())scheduleBoardLayout();});
window.visualViewport?.addEventListener('scroll',()=>{if(isOpen())scheduleBoardLayout();});
function positionMatrix(board){const panel=board.querySelector('.p-matrix-panel'),dock=board.querySelector('.p-bottom-dock');if(!panel||!dock)return;
 const focused=document.body.classList.contains('workspace-focused');
 if(focused&&phoneLayout()){fitPhoneFocus(board);return;}
 const top=focused?0:6,bottom=Math.min(innerHeight,dock.getBoundingClientRect().top-(focused?0:6));
 panel.style.setProperty('--hold-top',Math.round(top)+'px');panel.style.setProperty('--hold-bottom',Math.max(0,Math.round(innerHeight-bottom))+'px');
}
function releaseMatrix(){if(!matrixHolding)return;matrixHolding=false;const board=dlg.querySelector('.p-active-board');board?.classList.remove('p-show-matrix');const b=board?.querySelector('.p-matrix-hold');b?.setAttribute('aria-pressed','false');if(renderPending){renderPending=false;render();}}
function matrixHoldButton(board){const b=button('',null,'p-matrix-hold');b.setAttribute('aria-label',TMTI18n.t("Afficher la matrice tant que le bouton est maintenu"));b.setAttribute('aria-pressed','false');
 b.innerHTML='<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><path d="M2 2h5v5H2zM9.5 2h5v5h-5zM17 2h5v5h-5zM2 9.5h5v5H2zM9.5 9.5h5v5h-5zM17 9.5h5v5h-5zM2 17h5v5H2zM9.5 17h5v5h-5zM17 17h5v5h-5z"/></svg><span><b></b><small></small></span>';b.querySelector('b').textContent=TMTI18n.t('MATRICE');b.querySelector('small').textContent=TMTI18n.t('Maintenir');
 function show(){if(!phoneLayout()||!isOpen()||matrixHolding)return;matrixHolding=true;board.classList.add('p-show-matrix');b.setAttribute('aria-pressed','true');positionMatrix(board);requestAnimationFrame(()=>{const w=board.querySelector('.p-matrix-wrap');if(matrixHolding&&w)fitMatrix(w);});}
 b.addEventListener('pointerdown',e=>{if(e.button!==0||!e.isPrimary)return;e.preventDefault();try{b.setPointerCapture(e.pointerId);}catch{}show();});
 for(const event of ['pointerup','pointercancel','lostpointercapture','blur'])b.addEventListener(event,releaseMatrix);
 for(const type of ['contextmenu','selectstart','dragstart'])b.addEventListener(type,e=>e.preventDefault());
 b.addEventListener('keydown',e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();show();}});b.addEventListener('keyup',e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();releaseMatrix();}});
 return b;
}
window.addEventListener('blur',releaseMatrix);window.addEventListener('resize',releaseMatrix);document.addEventListener('visibilitychange',()=>{if(document.hidden)releaseMatrix();});document.addEventListener('keydown',e=>{if(e.key==='Escape')releaseMatrix();});
function render(reuseMatrix=false){if(!active||!isOpen())return;if(matrixHolding){renderPending=true;return;}
 prepareReveal();
const s=active.state,n=active.n,scroll=dlg.scrollTop,oldWrap=dlg.querySelector('.p-matrix-wrap'),matrixScroll=oldWrap?.scrollLeft||0,resultsOpen=dlg.querySelector('.p-results')?.open,guideOpen=dlg.querySelector('.p-demo-guide')?.open;
 const previousBoard=dlg.querySelector('.p-active-board');
 const retainedMatrix=reuseMatrix?previousBoard?.querySelector('.p-matrix-panel'):null;
 const previousCardWidth=previousBoard?.style.getPropertyValue('--card-width'),previousPhoneCard=previousBoard?.style.getPropertyValue('--phone-card');
 // Preserve the current document position on both desktop and mobile while replacing the board.
 const pageScroll=previousBoard?window.scrollY:null;
 const boardScroll=previousBoard?.scrollTop||0;
 const activePhase=previousBoard&&!previousBoard.classList.contains('p-focus-completed')&&s.phase!=='done';
 // Keep the document tall enough during DOM replacement (which can otherwise
 // clamp scrollY before the replacement has been laid out). Preserve the
 // maximum advice height for this viewport to avoid loading/result oscillation.
 const focused=document.body.classList.contains('workspace-focused');
 const sizeKey=[innerWidth,innerHeight,focused].join(':');
 if(active.hintSizeKey!==sizeKey){active.hintSizeKey=sizeKey;active.hintHeight=0;}
 if(activePhase){const h=previousBoard.querySelector('.p-decision-hints');if(h)active.hintHeight=Math.max(active.hintHeight,h.offsetHeight);}
 if(activePhase&&!focused)dlg.style.minHeight=dlg.offsetHeight+'px';else dlg.style.removeProperty('min-height');
 const poolOffsets=Array.from(dlg.querySelectorAll('.p-pool .p-cards'),e=>e.scrollLeft);
 const layoutScroll=previousBoard?.querySelector('.p-layout')?.scrollTop||0;
 const centerScroll=previousBoard?.querySelector('.p-center')?.scrollTop||0;
 dlg.dataset.phase=s.phase;dlg.replaceChildren();const head=el('div',null,'p-head');head.append(el('h2',TMTI18n.t("Assistant d’appariement")));if(!inWorkspace())head.append(button(TMTI18n.t("Fermer"),close));const headingRow=el('div',null,'p-heading-row');headingRow.append(head,el('p',inWorkspace()?'':TMTI18n.t("Ronde ")+context.r,'p-summary'));if(inWorkspace()&&s.phase!=='done')headingRow.append(pairingFocusButton());dlg.append(headingRow);
 if(n!==active.away.length||![4,5,6,8].includes(n)){dlg.append(el('p',TMTI18n.t("Format non pris en charge : les équipes doivent avoir chacune 4, 5, 6 ou 8 joueurs."),'warning'));return;}
 const strategies=el('div',null,'p-strategies');strategies.setAttribute('role','radiogroup');strategies.setAttribute('aria-label',TMTI18n.t("Stratégie d’appariement"));const options=[['global',TMTI18n.t("Défensive"),TMTI18n.t("Maximise le score collectif estimé.")],['balanced',TMTI18n.t("Équilibrée"),TMTI18n.t("Privilégie le score collectif et les gros scores (+4 pour 17-20, +2 pour 14-16).")],['high',TMTI18n.t("Offensive"),TMTI18n.t("Privilégie les 17-20, puis les 14-16, puis le total.")]];for(const [v,t,desc] of options){const l=el('label'),r=el('input');r.type='radio';r.name='pairing-strategy';r.value=v;r.checked=active.strategy===v;r.onchange=()=>{active.strategy=v;persist();updateAdvice(true)};l.title=desc;const art=el('span',null,'p-strategy-art');const img=el('img',null,'p-strategy-emblem');img.alt='';img.src='./emblems/strategy-'+v+'.webp?v=0.10.38';art.append(img);const copy=el('span',null,'p-strategy-copy');copy.append(el('span',t,'p-strategy-name'),el('small',desc,'p-strategy-detail'));if(v==='balanced')copy.append(el('em','(A4 approved)','p-strategy-credit'));l.append(r,art,copy);strategies.append(l)}dlg.append(strategies);
 if(localDemo){const guide=el('details',null,'demo-guide p-demo-guide');guide.open=!!guideOpen;guide.append(el('summary',TMTI18n.t("Exemple guidé · Choisir les attaquants")));guide.append(el('p',TMTI18n.t("Charge l’exemple guidé dans Estimations, ou renseigne A1 avec les six valeurs suivantes (dans l’ordre de la liste adverse) : 7-9, 7-9, 14-16, 10, 14-16, 14-16.")));const ol=el('ol');for(const line of [TMTI18n.t("Choisis l’une des trois stratégies. A4 doit être recommandé comme défenseur."),TMTI18n.t("Défenseurs : A4 (Team Alpha) et B2 (Team Beta). Valide."),TMTI18n.t("Attaquants Team Alpha : A5 et A6. Attaquants Team Beta : B1 et B5. Valide."),TMTI18n.t("Retenir B1 contre A4 (0-3) et indiquer que Team Beta retient A6. Compare les deux estimations avant de valider.")])ol.append(el('li',line));guide.append(ol,el('small',TMTI18n.t("Scénario fictif calculé par le moteur, pas une recommandation forcée. Si les estimations ou choix changent, le résultat peut changer.")));dlg.append(guide);}


 const board=el('div',null,'p-board');board.dataset.size=String(n);dlg.append(board);
 if(s.phase!=='done'){
   board.classList.add('p-active-board');if(active.hintHeight)board.style.setProperty('--advice-reserve',active.hintHeight+'px');if(previousCardWidth)board.style.setProperty('--card-width',previousCardWidth);if(previousPhoneCard)board.style.setProperty('--phone-card',previousPhoneCard);
   const layout=el('div',null,'p-layout'),center=el('div',null,'p-center');
   const help=s.phase==='def'?TMTI18n.t("Choisis ton défenseur. Indique celui de l’adversaire après sa révélation."):s.phase==='offer'?TMTI18n.t("Propose tes deux attaquants. Renseigne ceux révélés par l’adversaire."):TMTI18n.t("Retiens un attaquant adverse. Renseigne le choix réel de l’adversaire.");
   const bar=decisionBar(help);
   center.append(lane('away'),lane('own'),bar);layout.append(retainedMatrix||matrixPanel(),center);
   const edge=el('div',null,'p-team-edge away');edge.append(el('span',active.awayName));if(inWorkspace()){const exit=pairingFocusButton();exit.classList.add('p-focus-exit');const mobileHead=el('div',null,'p-mobile-focus-head');const mobileLogo=el('img',null,'p-mobile-focus-logo');mobileLogo.src='./tmt-logo.webp?v=0.14.0-r3';mobileLogo.alt='TMT';mobileLogo.width=28;mobileLogo.height=28;mobileHead.append(mobileLogo,el('span','Team Matchup Tool'));board.append(mobileHead,exit);}
   board.append(pool('away'),edge,layout,el('div',active.ownName,'p-team-edge own'),pool('own'));syncPairingFocus();
   spacePoolNames(board);
   board.querySelectorAll('.p-pool .p-cards').forEach((e,i)=>{e.scrollLeft=poolOffsets[i]||0;});
 }else if(document.body.classList.contains('workspace-focused')&&inWorkspace()&&phoneLayout()){
   board.classList.add('p-active-board','p-focus-completed');
   const exit=pairingFocusButton();exit.classList.add('p-focus-exit');
   const mobileHead=el('div',null,'p-mobile-focus-head');const mobileLogo=el('img',null,'p-mobile-focus-logo');mobileLogo.src='./tmt-logo.webp?v=0.14.0-r3';mobileLogo.alt='TMT';mobileLogo.width=28;mobileLogo.height=28;mobileHead.append(mobileLogo,el('span','Team Matchup Tool'));board.append(mobileHead,exit);
   const layout=el('div',null,'p-layout');layout.append(matrixPanel());board.append(layout,el('p',TMTI18n.t("Appariement terminé. Tous les matchs sont validés."),'p-completed-message'));syncPairingFocus();
 }else {document.body.classList.remove('workspace-focused');syncWorkspaceFocus();board.append(matrixPanel(),el('p',TMTI18n.t("Appariement terminé. Tous les matchs sont validés.")));}
 const completedFocus=board.classList.contains('p-focus-completed');
 const dock=el('div',null,'p-bottom-dock');dock.append(cycleProgress(n,s));if(s.phase!=='done'||completedFocus)dock.append(matrixHoldButton(board));board.append(dock);
 const result=results();if(resultsOpen&&s.phase!=='done')result.open=true;if(completedFocus){const rows=el('div',null,'p-completed-rows');for(const row of result.querySelectorAll('.p-result'))rows.append(row);result.querySelector('summary').after(rows);}board.append(result);
 if(s.phase==='done'){
   const controls=el('div',null,'p-controls');
   const back=button(TMTI18n.t("← Retour"),previous);back.disabled=!active.history.length;
   controls.append(back);if(!completedFocus)controls.append(button(inWorkspace()?TMTI18n.t("Retour au résumé"):TMTI18n.t("Fermer"),close,'primary'));board.append(controls);
 }
 board.append(el('div',TMTI18n.t("✓ Sélectionnée · ✧ Recommandée (doré)"),'p-legend'),el('p',TMTI18n.t("Suivi sauvegardé sur cet appareil uniquement."),'p-footnote'));if(active.storageError)board.append(el('p',active.storageError,'warning'));dlg.scrollTop=scroll;const newWrap=dlg.querySelector('.p-matrix-wrap');if(newWrap)newWrap.scrollLeft=matrixScroll;const newLayout=board.querySelector('.p-layout'),newCenter=board.querySelector('.p-center');if(newLayout)newLayout.scrollTop=layoutScroll;if(newCenter)newCenter.scrollTop=centerScroll;board.scrollTop=boardScroll;
 updateMatrixLayout();scheduleBoardLayout();
 if(pageScroll!==null&&window.scrollY!==pageScroll)window.scrollTo({top:pageScroll,behavior:'instant'});
 // The layout fitter runs in the next frame and may resize cards. Restore
 // only if the user hasn't scrolled in the meantime, and only on this board.
 const expectedScroll=window.scrollY;
 requestAnimationFrame(()=>{if(!board.isConnected||!isOpen())return;
   if(pageScroll!==null&&window.scrollY===expectedScroll&&window.scrollY!==pageScroll)window.scrollTo({top:pageScroll,behavior:'instant'});
   const h=board.querySelector('.p-decision-hints');if(h&&active.hintSizeKey===sizeKey)active.hintHeight=Math.max(active.hintHeight,h.offsetHeight);
 });
}
open.onclick=launch;window.PairingUI={refresh,isOpen,syncStatus:()=>{const t=dlg.querySelector('.p-sync');if(t)t.textContent=localDemo?TMTI18n.t("Démonstration · données locales"):online?TMTI18n.t("Synchronisation automatique"):TMTI18n.t("Hors ligne · données locales");if(isOpen())updateAdvice();}};if(session&&data)refresh();
})();
