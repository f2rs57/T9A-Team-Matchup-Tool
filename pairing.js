/* Pairing board: local captain workflow, separate from synchronized estimates. */
(function(){'use strict';
const dlg=$('pairingDialog'),open=$('openPairing');
let active=null,worker=null,serial=0,rec=null,recKey='',decisionKey='',recError='',loading=false,confirming=false;
const clone=x=>JSON.parse(JSON.stringify(x));
const name=p=>p?.nickname||p?.name||'—';
const fresh=()=>({phase:'def',d:null,e:null,ours:[],theirs:[],x:null,y:null,matches:[]});
function getContext(){const m=match(),w=who();if(!m||w?.role!=='captain')return null;const own=roster(context.team),away=roster(context.away);return {m,own,away,n:own.length,ownName:teams().find(t=>t.id===context.team)?.name||'Équipe',awayName:teams().find(t=>t.id===context.away)?.name||'Équipe adverse',key:prefix+'pairing09:'+session.user.id+':'+m.id};}
function stop(){clearSelectionToast();serial++;worker?.terminate();worker=null;recKey='';decisionKey='';rec=null;loading=false;active=null;dlg.hidden=true;dlg.replaceChildren();}
function isOpen(){return !dlg.hidden&&!!active;}
function close(){stop();if(inWorkspace()&&workspaceTab==='pairing')selectWorkspaceTab('summary');}
function refresh(){const c=getContext(),workspace=inWorkspace();open.hidden=workspace||matrixMode||who()?.role!=='captain';open.disabled=!c;
 const wants=workspace&&workspaceTab==='pairing'&&who()?.role==='captain';
 if(!c){stop();if(wants){dlg.hidden=false;dlg.append(el('h2','Appariement'),el('p','Enregistre d’abord une rencontre dans le Résumé.','muted'));}return;}
 if(workspace&&!wants){if(!dlg.hidden)stop();return;}
 if(!workspace&&dlg.hidden)return;
 if(!active||c.key!==active.key||JSON.stringify([c.own.map(p=>p.id),c.away.map(p=>p.id)])!==JSON.stringify([active.own.map(p=>p.id),active.away.map(p=>p.id)])){stop();if(wants)launch();return;}
 active.own=c.own;active.away=c.away;updateAdvice();}
function persist(){try{write(active.key,{version:1,rosters:[active.own.map(p=>p.id),active.away.map(p=>p.id)],strategy:active.strategy,state:active.state,history:active.history});return true;}catch{active.storageError='Stockage local indisponible : les décisions ne sont pas sauvegardées.';return false;}}
function launch(){const c=getContext();if(!c)return;active={...c,strategy:'global',state:fresh(),history:[],storageError:''};let saved=read(c.key,null);if(saved?.version===1&&JSON.stringify(saved.rosters)===JSON.stringify([c.own.map(p=>p.id),c.away.map(p=>p.id)])&&['defensive','global','balanced','high'].includes(saved.strategy)&&['def','offer','accept','done'].includes(saved.state?.phase)&&Array.isArray(saved.history)){active.strategy=saved.strategy==='defensive'?'global':saved.strategy;active.state=saved.state;active.history=saved.history;}rec=null;recKey='';decisionKey='';recError='';confirming=false;dlg.hidden=false;render();updateAdvice();}
function snapshot(){active.history.push(clone(active.state));}
function previous(){if(!active.history.length)return;clearSelectionToast();active.state=active.history.pop();persist();render();updateAdvice();}
function remaining(side){return active[side].map((p,i)=>i).filter(i=>!active.state.matches.some(m=>m[side==='own'?0:1]===i));}
function score(i,j){return value(active.m.id,active.own[i].id,active.away[j].id);}
function matrix(){return active.own.map((p,i)=>active.away.map((q,j)=>labels.indexOf(score(i,j)))).map(r=>r.map(v=>v<0?null:estimateMidpoints[v]));}
function updateAdvice(){if(!active||!isOpen())return;const s=active.state,mat=matrix(),n=active.n;
 const dk=JSON.stringify([active.key,active.strategy,s.phase,s.matches,s.phase==='def'?null:[s.d,s.e],s.phase==='accept'?[s.ours,s.theirs]:null]);const k=JSON.stringify([dk,active.own.map((p,i)=>active.away.map((q,j)=>score(i,j)))]);if(k===recKey)return;recKey=k;if(dk!==decisionKey)rec=null;decisionKey=dk;recError='';loading=false;serial++;if(worker){worker.terminate();worker=null;}
 if(s.phase==='done'||n!==active.away.length||![4,5,6,8].includes(n)){render();return;}
 const missing=remaining('own').flatMap(i=>remaining('away').map(j=>mat[i][j])).filter(v=>v===null).length;
 if(missing){rec=null;recError=missing+' estimation(s) manquante(s) ou hors fourchette dans les joueurs restants. Suivi manuel possible ; aucune recommandation calculée.';render();return;}
 // Cells for players already paired are never consulted by the solver.
 const complete=mat.map(r=>r.map(v=>v??10));loading=true;render();const id=serial;
 try{worker=new Worker('./pairing-engine.js?v=0.10.30');worker.onmessage=e=>{if(id!==serial||!isOpen())return;loading=false;rec=e.data.result?{...e.data.result,phase:s.phase}:null;recError=e.data.error||'';worker?.terminate();worker=null;render();};worker.onerror=()=>{if(id!==serial)return;loading=false;rec=null;recError='Calcul indisponible. Le suivi manuel reste possible.';render();worker?.terminate();worker=null;};worker.postMessage({id,matrix:complete,strategy:active.strategy,state:clone(s)});}catch{loading=false;rec=null;recError='Calcul indisponible. Le suivi manuel reste possible.';render();}}
function button(text,fn,cls){const b=el('button',text,cls);b.type='button';b.onclick=fn;return b;}
function select(side,i){const s=active.state,mine=side==='own';if(!eligible(side,i))return;let selected=false;
 if(s.phase==='def'){const k=mine?'d':'e';s[k]=s[k]===i?null:i;selected=s[k]===i;}
 else if(s.phase==='offer'){const arr=mine?s.ours:s.theirs;const k=arr.indexOf(i);if(k>=0)arr.splice(k,1);else if(arr.length<2){arr.push(i);selected=true;}}
 else if(s.phase==='accept'){const k=mine?'x':'y';s[k]=s[k]===i?null:i;selected=s[k]===i;}
 clearSelectionToast();if(selected)notifySelection(side,i);persist();render();}
function eligible(side,i){const s=active.state,mine=side==='own';if(!remaining(side).includes(i))return false;if(s.phase==='def')return true;if(s.phase==='offer')return i!==(mine?s.d:s.e)&&((mine?s.ours:s.theirs).length<2||(mine?s.ours:s.theirs).includes(i));if(s.phase==='accept')return (mine?s.ours:s.theirs).includes(i);return false;}
function card(side,i,central=false){const s=active.state,p=active[side][i],mine=side==='own',sel=i===(mine?s.d:s.e)||(s.phase==='offer'&&(mine?s.ours:s.theirs).includes(i))||(s.phase==='accept'&&i===(mine?s.x:s.y));const suggested=!!rec?.[side]?.includes(i)&&!sel;const b=button('',()=>select(side,i),'p-card'+(sel||central?' selected':'')+(suggested?' recommended':'')+(!eligible(side,i)&&!central?' ineligible':''));const code=factionCodes[p.faction]||'?';b.dataset.faction=code;b.style.setProperty('--faction-tint',factionTints[code]||'#ede9df');b.append(el('span',null,'p-aura'),playerNameNode(p,'span','p-name'),iconFor(p),el('span',code,'p-code'));b.disabled=!eligible(side,i);if(central&&!b.disabled){b.classList.add('p-central-action');}b.setAttribute('aria-pressed',String(sel));b.setAttribute('aria-label',name(p)+' · '+factionLabel(p.faction)+(suggested?' · Recommandé':'')+(sel?' · Sélectionné':''));b.title=name(p)+' · '+factionLabel(p.faction)+(central&&!b.disabled?' · '+(sel?'Cliquer pour retirer cette sélection':'Cliquer pour retenir cet attaquant'):'');return b;}
function slot(label){const box=el('div',null,'p-slot');box.append(el('b','+'),el('span',label));return box;}
function pool(side){const box=el('div',null,'p-pool '+side),a=remaining(side);const cards=el('div',null,'p-cards');cards.dataset.count=a.length;for(const i of a)cards.append(card(side,i));box.append(cards);return box;}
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
 const attackRole=role('Attaquants',attackSide,'attack');
 if(s.phase==='offer')attackRole.firstChild.append(' '+attackers.length+'/2');
 if(s.phase==='accept'&&retained!=null)attackRole.title='Retenu · '+name(active[attackSide][retained]);
 const defenderCard=defender==null?slot('Défenseur'):card(defenceSide,defender,true);
 defenderCard.classList.add('p-defender');
 row.append(role('Défenseur',defenceSide,'defence'),attackRole,defenderCard,el('span','contre','p-vs'));
 for(let k=0;k<2;k++){
   const i=attackers[k];
   const item=i==null?slot('Attaquant '+(k+1)):card(attackSide,i,true);
   item.classList.add(k===0?'p-first-attacker':'p-second-attacker');
   if(i!=null&&s.phase==='accept'&&retained!==i){
     item.classList.remove('selected');item.classList.add('offered');
     if(rec?.[attackSide]?.includes(i))item.classList.add('recommended');
   }
   row.append(item);
 }
 return row;
}
function valid(){const s=active.state;return s.phase==='def'?s.d!=null&&s.e!=null:s.phase==='offer'?s.ours.length===2&&s.theirs.length===2:s.phase==='accept'?s.x!=null&&s.y!=null:false;}
// Ignore provisional recommendations while the matrix is being recalculated.
function extremeHints(kind){const s=active.state;if(loading||recError||!rec||rec.phase!==s.phase)return [];const range=kind==='truck'?'0-3':'17-20';return (rec[kind]||[]).filter(({i,j,opponentDefender})=>score(i,j)===range&&(s.phase!=='def'||s.e==null||s.e===opponentDefender));}
// Display the exact objective used by the engine, without confusing weighted
// utility with battle points or a worst-case branch with a prediction.
function formatUtility(v){
 const fmt=x=>x.toLocaleString('fr-FR',{maximumFractionDigits:1});
 if(active.strategy==='global')return fmt(v)+' points collectifs estimés';
 if(active.strategy==='balanced')return fmt(v)+' points d’indice équilibré';
 const top=Math.floor(v/10000),rest=v-top*10000,good=Math.floor(rest/200);
 return top+' × 17-20, '+good+' × 14-16, '+fmt(rest-good*200)+' points estimés';
}
function comparisonText(c){
 if(!c||!Number.isFinite(c.recommended))return '';
 if(c.alternative===null)return 'Seul choix possible.';
 if(c.recommended===c.alternative)return 'Équivalent à la meilleure alternative.';
 const fmt=x=>x.toLocaleString('fr-FR',{maximumFractionDigits:1});
 if(active.strategy==='global')return 'Scénario défavorable : '+fmt(c.recommended)+' pts contre '+fmt(c.alternative)+' pts pour la meilleure alternative.';
 if(active.strategy==='balanced')return 'Indice équilibré : '+fmt(c.recommended)+' contre '+fmt(c.alternative)+' pour la meilleure alternative.';
 const parts=v=>{const t=Math.floor(v/10000),r=v-t*10000,g=Math.floor(r/200);return [t,g,r-g*200];};
 const a=parts(c.recommended),b=parts(c.alternative),k=a.findIndex((v,i)=>v!==b[i]);
 return 'Scénario défavorable : '+fmt(a[k])+' contre '+fmt(b[k])+' '+['match(s) à 17-20','match(s) à 14-16','points collectifs'][k]+'.';
}
function recommendationNote(board){
 if(loading||recError||!rec||rec.phase!==active.state.phase||!rec.comparison)return;
 const s=active.state,own=rec.own||[],away=rec.away||[];
 const title=s.phase==='def'?'Défenseur conseillé : '+name(active.own[own[0]]):s.phase==='offer'?'Attaquants conseillés : '+own.map(i=>name(active.own[i])).join(' + '):'Attaquant adverse conseillé : '+name(active.away[away[0]]);
 const contextText=s.phase==='def'?'':s.phase==='offer'?'Contre '+name(active.away[s.e])+' : '+own.map(i=>name(active.own[i])+' ('+score(i,s.e)+')').join(' et ')+'. ':'Contre '+name(active.own[s.d])+' : '+score(s.d,away[0])+'. ';
 const box=el('div',null,'p-advice');
 const details=el('details',null,'p-why');
 details.append(el('summary','Pourquoi ce choix ?'),el('p',contextText+comparisonText(rec.comparison)));
 box.append(el('strong','✧ '+title),details);
 board.append(box);
}
function selectionProgress(s){
 if(s.phase==='offer')return (s.ours.length+s.theirs.length)+'/4 · '+active.ownName+' '+s.ours.length+'/2 · '+active.awayName+' '+s.theirs.length+'/2';
 const defending=s.phase==='def', us=defending?s.d:s.y, them=defending?s.e:s.x;
 // In the acceptance phase we choose y, the opponent chooses x.
 const count=Number(us!=null)+Number(them!=null);
 if(count===2)return '2/2 · Prêt à valider';
 if(count===0)return '0/2 · '+(defending?'Choisis les défenseurs':'Indique les attaquants retenus');
 return '1/2 · '+(defending?(us==null?'Ton défenseur à choisir':'Défenseur adverse à renseigner'):(us==null?'Ton choix à indiquer':'Choix adverse à renseigner'));
}
function decisionBar(){
 const s=active.state, bar=el('div',null,'p-decision');
 if(loading||recError)bar.append(el('p',loading?(rec?'Actualisation du calcul… Suggestion précédente provisoire.':'Calcul des suites possibles…'):recError,'p-decision-message'));
 else if(rec)recommendationNote(bar);
 const progress=el('span',selectionProgress(s),'p-progress');
 progress.setAttribute('role','status');
 const controls=el('div',null,'p-controls');
 const back=button('← Retour',previous);back.disabled=!active.history.length;
 const label=s.phase==='def'?'Valider les défenseurs':s.phase==='offer'?'Valider les attaquants':'Valider l’appariement · cycle '+(Math.floor(s.matches.length/2)+1);
 const next=button(label,validate,'primary');next.disabled=!valid();
 controls.append(back,progress,next);bar.append(controls);
 return bar;
}
function extremeTitle(i,kind,confirmed=false){const player=name(active.own[i]);return kind==='truck'?(confirmed?player+' a bien été jeté sous le bus pour le bien de l’équipe. Merci à lui 👍':'Jeter '+player+' sous le bus 👍'):(confirmed?player+' est officiellement chauffeur de bus. À lui de rouler sur son adversaire ! 👍':'Mettre '+player+' au volant du bus 👍');}
// Transient feedback belongs to the explicit user action, never to render() or a stored state.
let selectionToast=null,selectionTimer=null;
function clearSelectionToast(){clearTimeout(selectionTimer);selectionTimer=null;selectionToast?.remove();selectionToast=null;}
function showSelectionToast(items){
 clearSelectionToast();if(!items.length)return;
 const overlay=el('div',null,'p-selection-toast');overlay.setAttribute('role','status');overlay.setAttribute('aria-live','polite');
 for(const item of items){const box=el('div',null,'p-selection-message '+(item.kind==='basher'?'p-selection-basher':'p-selection-truck'));box.append(el('strong',extremeTitle(item.i,item.kind,!!item.confirmed)),el('small',item.detail));overlay.append(box);}
 document.body.append(overlay);selectionToast=overlay;selectionTimer=setTimeout(clearSelectionToast,3200);
}
function notifySelection(side,i){const s=active.state,mine=side==='own',items=[];
 const add=(a,b,hypothetical=false)=>{if(a==null||b==null)return;const range=score(a,b);if(range!=='0-3'&&range!=='17-20')return;items.push({i:a,kind:range==='0-3'?'truck':'basher',detail:(hypothetical?'Scénario possible : ':'')+name(active.away[b])+' · '+range});};
 if(s.phase==='def'&&mine){
  // Before attackers are revealed, this is a possible matchup, not a confirmed pairing.
  const possible=remaining('away').filter(j=>j!==s.e);
  for(const [kind,range] of [['truck','0-3'],['basher','17-20']]){
   const hint=extremeHints(kind).find(h=>h.i===i&&possible.includes(h.j));
   const j=hint?.j??(kind==='truck'?possible.find(j=>score(i,j)===range):undefined);
   if(j!=null)add(i,j,true);
  }
 }
 else if(s.phase==='offer'){if(mine)add(i,s.e,true);else add(s.d,i,true);}
 else if(s.phase==='accept'){if(mine)add(i,s.e);else add(s.d,i);}
 if(items.length)showSelectionToast(items);
}
function confirmRound(){const s=active.state,add=PairingEngine.resolve(active.n,s);const lines=add.map(([i,j])=>name(active.own[i])+' contre '+name(active.away[j])+' · '+(score(i,j)||'…'));const left=active.n-s.matches.length;const explanation=left===3?'Les deux attaquants refusés s’affrontent.':left===4?'Chaque attaquant refusé affronte le joueur adverse non proposé.':'Les attaquants refusés réintègrent le pool pour le cycle suivant.';clearSelectionToast();if(!confirm('Voulez-vous valider l’appariement ?\n\n'+lines.join('\n')+'\n\n'+explanation))return;
 const notifications=add.filter(([i,j])=>['0-3','17-20'].includes(score(i,j))).map(([i,j])=>({i,kind:score(i,j)==='0-3'?'truck':'basher',confirmed:true,detail:name(active.away[j])+' · '+score(i,j)+' · Appariement validé'}));
 snapshot();const matches=[...s.matches,...add];active.state={...fresh(),matches,phase:matches.length===active.n?'done':'def'};persist();render();updateAdvice();showSelectionToast(notifications);
}
function validate(){if(!valid())return;clearSelectionToast();const s=active.state;if(s.phase==='accept'){confirmRound();return;}snapshot();delete s.truckNotice;delete s.basherNotice;s.phase=s.phase==='def'?'offer':'accept';persist();render();updateAdvice();}
function results(){const s=active.state,box=el('details',null,'p-results');box.open=s.phase==='done';box.append(el('summary',s.matches.length+' / '+active.n+' matchs validés'));let lo=0,hi=0,known=0;for(const [i,j] of s.matches){const v=score(i,j),index=labels.indexOf(v),row=el('div',null,'p-result');if(index>=0){lo+=estimateBounds[index][0];hi+=estimateBounds[index][1];known++;}row.append(el('span',name(active.own[i])),el('span',name(active.away[j])),el('span',v||'…',color(v)));box.append(row);}if(s.matches.length)box.append(el('p',known===s.matches.length?'Somme des fourchettes : '+lo+'–'+hi+' / '+(20*active.n):'Total non calculable : estimation(s) manquante(s).','p-footnote'));return box;}
function matrixPanel(){const panel=el('aside',null,'p-matrix-panel'),h=el('div',null,'p-matrix-heading');h.append(el('h3','Matrice de l’équipe'),el('span',localDemo?'Démonstration · données locales':online?'Synchronisation automatique':'Hors ligne · données locales','p-sync'));panel.dataset.size=String(active.n);panel.append(h,el('p',active.ownName+' / '+active.awayName,'p-footnote'));const wrap=el('div',null,'p-matrix-wrap matrix-scroll'),tbl=el('table',null,'p-matrix');wrap.tabIndex=0;wrap.setAttribute('role','region');wrap.setAttribute('aria-label','Matrice des estimations, adversaires en colonnes');tbl.setAttribute('aria-label','Matrice de l’équipe — estimations');tbl.style.setProperty('--cols',active.away.length+1);const header=el('tr');header.append(el('th',''));const a=remaining('own'),b=remaining('away');for(let j=0;j<active.away.length;j++){const th=el('th');th.scope='col';th.append(person(active.away[j]));if(!b.includes(j))th.classList.add('p-paired');header.append(th)}const thead=el('thead');thead.append(header);tbl.append(thead);const body=el('tbody');for(let i=0;i<active.own.length;i++){const tr=el('tr'),th=el('th');th.scope='row';th.append(person(active.own[i]));if(!a.includes(i))th.classList.add('p-paired');tr.append(th);for(let j=0;j<active.away.length;j++){const v=score(i,j),needed=a.includes(i)&&b.includes(j),paired=active.state.matches.some(m=>m[0]===i&&m[1]===j);const td=el('td',v||'…',color(v)|| (v?'legacy':'empty'));if(!needed)td.classList.add('p-paired');if(needed&&!labels.includes(v))td.classList.add('p-missing');if(paired){td.classList.add('p-confirmed');td.append(el('span','✓','p-matrix-check'))}td.title=name(active.own[i])+' / '+name(active.away[j])+': '+(v||'à renseigner')+(v&&!labels.includes(v)?' (ancienne fourchette)':'');tr.append(td)}body.append(tr)}tbl.append(body);wrap.append(tbl);panel.append(wrap);panel.append(el('p','Contour rouge : estimation à actualiser. ✓ : match validé. Clique sur un nom pour consulter sa liste.','p-footnote'));return panel;}
function render(){if(!active||!isOpen())return;const s=active.state,n=active.n,scroll=dlg.scrollTop,oldWrap=dlg.querySelector('.p-matrix-wrap'),matrixScroll=oldWrap?.scrollLeft||0,resultsOpen=dlg.querySelector('.p-results')?.open,guideOpen=dlg.querySelector('.p-demo-guide')?.open;const previousWhy=dlg.querySelector('.p-why')?.open&&dlg.dataset.phase===s.phase;
 const poolOffsets=Array.from(dlg.querySelectorAll('.p-pool .p-cards'),e=>e.scrollLeft);
 dlg.dataset.phase=s.phase;dlg.replaceChildren();const head=el('div',null,'p-head');head.append(el('h2','Assistant d’appariement'));if(!inWorkspace())head.append(button('Fermer',close));const headingRow=el('div',null,'p-heading-row');headingRow.append(head,el('p','Ronde '+context.r+(s.phase==='done'?' · Terminé':' · Cycle '+(Math.floor(s.matches.length/2)+1))+' · '+s.matches.length+'/'+n+' matchs validés','p-summary'));dlg.append(headingRow);
 if(n!==active.away.length||![4,5,6,8].includes(n)){dlg.append(el('p','Format non pris en charge : les équipes doivent avoir chacune 4, 5, 6 ou 8 joueurs.','warning'));return;}
 const strategies=el('div',null,'p-strategies');const options=[['global','Solution défensive','Maximise le score collectif estimé.'],['balanced','Solution équilibrée','Privilégie le score collectif et les gros scores (+4 pour 17-20, +2 pour 14-16).'],['high','Solution offensive','Privilégie les 17-20, puis les 14-16, puis le total.']];for(const [v,t,desc] of options){const l=el('label'),r=el('input');r.type='radio';r.name='pairing-strategy';r.value=v;r.checked=active.strategy===v;r.onchange=()=>{active.strategy=v;persist();render();updateAdvice()};l.title=desc;const art=el('span',null,'p-strategy-art');const img=el('img',null,'p-strategy-emblem');img.alt='';img.src='./emblems/strategy-'+v+'.webp?v=0.10.30';art.append(img);const copy=el('span',null,'p-strategy-copy');copy.append(el('span',t,'p-strategy-name'),el('small',desc,'p-strategy-detail'));if(v==='balanced')copy.append(el('em','(Gregus approved)','p-strategy-credit'));l.append(r,art,copy);strategies.append(l)}dlg.append(strategies);
 if(localDemo){const guide=el('details',null,'demo-guide p-demo-guide');guide.open=!!guideOpen;guide.append(el('summary','Exemple guidé · Jeter un joueur sous le bus'));guide.append(el('p','Charge l’exemple guidé dans Estimations, ou renseigne deder avec les six valeurs suivantes (dans l’ordre de la liste adverse) : 7-9, 7-9, 14-16, 10, 14-16, 14-16.'));const ol=el('ol');for(const line of ['Choisis l’une des trois stratégies. Gregus doit être recommandé comme défenseur.','Défenseurs : Gregus (Luxembourg) et Cernunoob (TUC). Valide.','Attaquants Luxembourg : Skarloc the Wanderer et ZlatanLux. Attaquants TUC : Germ1painting et Souk. Valide.','Retenir Germ1painting contre Gregus (0-3) et indiquer que TUC retient ZlatanLux. Valide l’appariement pour afficher le remerciement temporaire.'])ol.append(el('li',line));guide.append(ol,el('small','Scénario fictif calculé par le moteur, pas une recommandation forcée. Si les estimations ou choix changent, le résultat peut changer.'));dlg.append(guide);}

 const phase=['def','offer','accept','done'].indexOf(s.phase),steps=el('div',null,'p-steps');['Défenseurs','Attaquants','Appariement'].forEach((t,i)=>steps.append(el('span',(i+1)+' '+t+(i<phase?' ✓':''),i===phase?'current':i<phase?'past':'')));dlg.append(steps);
 const board=el('div',null,'p-board');board.dataset.size=String(n);dlg.append(board);
 if(s.phase!=='done'){
   board.classList.add('p-active-board');
   const layout=el('div',null,'p-layout'),center=el('div',null,'p-center');
   const help=s.phase==='def'?'Choisis ton défenseur. Indique celui de l’adversaire après sa révélation.':s.phase==='offer'?'Choisis les deux attaquants de chaque équipe après la révélation réelle.':'Indique l’attaquant retenu par chaque équipe.';
   const bar=decisionBar();
   if(previousWhy&&bar.querySelector('.p-why'))bar.querySelector('.p-why').open=true;
   center.append(lane('away'),lane('own'),bar);layout.append(matrixPanel(),center);
   board.append(pool('away'),el('div',active.awayName,'p-team-edge away'),layout,el('div',active.ownName,'p-team-edge own'),pool('own'),el('p',help,'p-help'));
   board.querySelectorAll('.p-pool .p-cards').forEach((e,i)=>{e.scrollLeft=poolOffsets[i]||0;});
 }else board.append(matrixPanel(),el('p','Appariement terminé. Tous les matchs sont validés.'));
 const result=results();if(resultsOpen&&s.phase!=='done')result.open=true;board.append(result);
 if(s.phase==='done'){
   const controls=el('div',null,'p-controls');
   const back=button('← Retour',previous);back.disabled=!active.history.length;
   controls.append(back,button(inWorkspace()?'Retour au résumé':'Fermer',close,'primary'));board.append(controls);
 }
 board.append(el('div','✓ Sélectionnée · ✧ Recommandée (doré) · Teinte de faction : 5 % / 10 % au survol ou à la sélection','p-legend'),el('p','Suivi sauvegardé sur cet appareil uniquement. Recommandations : Maximin à choix purs, à partir de la matrice. '+(n===4?'Format 4 : finale croisée (4 matchs).':n===8?'Format 8 : deux ouvertures (2 + 2 matchs), puis finale croisée (4 matchs), Rules Pack ETC 2026, p. 3–4.':n===6?'Format 6 : une ouverture (2 matchs), puis finale croisée (4 matchs).':'Format 5 : une ouverture (2 matchs), puis finale (3 matchs) ; les deux attaquants refusés s’affrontent.'),'p-footnote'));if(active.storageError)board.append(el('p',active.storageError,'warning'));dlg.scrollTop=scroll;const newWrap=dlg.querySelector('.p-matrix-wrap');if(newWrap)newWrap.scrollLeft=matrixScroll;updateMatrixPins();}
open.onclick=launch;window.PairingUI={refresh,isOpen,syncStatus:()=>{const t=dlg.querySelector('.p-sync');if(t)t.textContent=localDemo?'Démonstration · données locales':online?'Synchronisation automatique':'Hors ligne · données locales';}};if(session&&data)refresh();
})();
