/* Candidate R02: visual state only; caller supplies authoritative connection status. */
const R02Motion=(()=>{
 const colors={ready:'#259d51',offline:'#d68b14',sync:'#2888db',error:'#df4941',local:'#8a8174'}, cycle=1800, offlineCycle=3000;
 const clamp=x=>Math.max(0,Math.min(1,x)), smooth=x=>{x=clamp(x);return x*x*(3-2*x)};
 const point=p=>p.map(x=>x.toFixed(6)).join(' ');
 function arrow(t){if(t<=0)return '';const p=[10,26],c=[11,14],e=[26,8];const lerp=(a,b)=>a.map((x,i)=>x+t*(b[i]-x));const a=lerp(p,c),b=lerp(c,e),q=lerp(a,b),theta=Math.atan2(b[1]-a[1],b[0]-a[0])-Math.atan2(-6,15),k=Math.min(1,t/.16);const wing=(x,y)=>[q[0]+k*(x*Math.cos(theta)-y*Math.sin(theta)),q[1]+k*(x*Math.sin(theta)+y*Math.cos(theta))];return `M10 26Q${point(a)} ${point(q)}M${point(wing(-6,-3))}L${point(q)}L${point(wing(-3,6))}`;}
 function offQ(p){return p>=2200/3000?1:0;}
 function mix(a,b,p){p=clamp(p);return '#'+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-p)+parseInt(b.slice(i,i+2),16)*p).toString(16).padStart(2,'0')).join('')}
 function sync(svg,p){p=clamp(p);const t=Math.min(1,p/.9),d=p>=1?'':arrow(t);for(const e of svg.querySelectorAll('.r02-arc-a,.r02-arc-b'))e.setAttribute('d',d);}
 function offline(svg,q){const closed=q>=1;svg.querySelector('.r02-open').style.display=closed?'none':'';svg.querySelector('.r02-closed').style.display=closed?'':'none';}
 class Indicator{
   constructor(state='ready',now=0){this.state=state;this.since=now;this.transition=null}
   sample(now,reduced=false){const s=this.state;if(reduced){this.transition=null;return {shape:s,color:colors[s],phase:.9,q:0,stage:'stable'}}
    const tr=this.transition;
    if(tr){const elapsed=Math.max(0,now-tr.start);if(elapsed<tr.motion){return tr.from==='offline'?{shape:'offline',color:colors.offline,q:1,stage:'closing'}:{shape:'sync',color:colors.sync,phase:Math.min(1,tr.phase+elapsed/cycle),stage:'finishing'}}
      if(elapsed<tr.motion+200){return {shape:'ready',color:mix(colors[tr.from],colors.ready,(elapsed-tr.motion)/200),stage:'color'}}
      this.transition=null;this.since=now;
    }
    const t=Math.max(0,now-this.since);return {shape:s,color:colors[s],q:offQ((t%offlineCycle)/offlineCycle),phase:(t%cycle)/cycle,stage:'stable'};
   }
   set(state,now,reduced=false){if(!Object.hasOwn(colors,state))throw new Error('Invalid state');if(state===this.state)return;const previous=this.sample(now,reduced);this.state=state;this.since=now;this.transition=null;
    // Never delay an adverse state or a pending synchronization. Only confirmed ready may wait for a visual finish.
    if(!reduced&&state==='ready'&&previous.shape==='offline'){this.transition={from:'offline',start:now,q:previous.q,motion:180}}
    else if(!reduced&&state==='ready'&&previous.shape==='sync'){this.transition={from:'sync',start:now,phase:previous.phase,motion:Math.round((1-previous.phase)*cycle*1000)/1000}}
   }
 }
 function draw(mount,frame,svgs){if(mount.dataset.shape!==frame.shape){mount.innerHTML=svgs[frame.shape];mount.dataset.shape=frame.shape;}const svg=mount.querySelector('svg'),g=svg.firstElementChild;g.setAttribute('stroke',frame.color);if(frame.shape==='offline')offline(svg,frame.q);if(frame.shape==='sync')sync(svg,frame.phase);return svg;}
 return {colors,Indicator,draw,arrow,offQ,sync,offline};
})();

const R02SVGs = {
  "ready": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 56 56\" aria-hidden=\"true\"><g stroke=\"#259d51\" stroke-width=\"2.8\" fill=\"none\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><g transform=\"rotate(45 28 28)\"><rect x=\"21\" y=\"7\" width=\"14\" height=\"17\" rx=\"7\"/><rect x=\"21\" y=\"32\" width=\"14\" height=\"17\" rx=\"7\"/><rect x=\"25\" y=\"19\" width=\"6\" height=\"18\" rx=\"3\"/></g></g></svg>",
  "offline": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 56 56\" aria-hidden=\"true\"><g stroke=\"#d68b14\" stroke-width=\"2.8\" fill=\"none\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><g transform=\"rotate(45 28 28)\"><g class=\"r02-open\"><rect x=\"21\" y=\"3\" width=\"14\" height=\"17\" rx=\"7\"/><rect x=\"21\" y=\"36\" width=\"14\" height=\"17\" rx=\"7\"/><path d=\"M25 21V18A3 3 0 0 1 31 18V21M25 35V38A3 3 0 0 0 31 38V35\"/></g><g class=\"r02-closed\" style=\"display:none\"><rect x=\"21\" y=\"7\" width=\"14\" height=\"17\" rx=\"7\"/><rect x=\"21\" y=\"32\" width=\"14\" height=\"17\" rx=\"7\"/><rect x=\"25\" y=\"19\" width=\"6\" height=\"18\" rx=\"3\"/></g></g></g></svg>",
  "sync": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 56 56\" aria-hidden=\"true\"><g stroke=\"#2888db\" stroke-width=\"2.8\" fill=\"none\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><g transform=\"rotate(45 28 28)\"><rect x=\"21\" y=\"7\" width=\"14\" height=\"17\" rx=\"7\"/><rect x=\"21\" y=\"32\" width=\"14\" height=\"17\" rx=\"7\"/><rect x=\"25\" y=\"19\" width=\"6\" height=\"18\" rx=\"3\"/></g><g stroke-width=\"2.5\"><path class=\"r02-arc-a\"/><path class=\"r02-arc-b\" transform=\"rotate(180 28 28)\"/></g></g></svg>",
  "error": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 56 56\" aria-hidden=\"true\"><g stroke=\"#df4941\" stroke-width=\"2.8\" fill=\"none\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><g transform=\"rotate(45 28 28)\"><rect x=\"21\" y=\"7\" width=\"14\" height=\"17\" rx=\"7\"/><rect x=\"21\" y=\"32\" width=\"14\" height=\"17\" rx=\"7\"/><path d=\"M25 19V25L30 22M31 37V31L26 34\"/><path d=\"M14 23L18 26M38 30L42 33M13 31L17 30M39 22L43 21\"/><path d=\"M23 28L26 27M30 29L33 28\" stroke-width=\"2\"/></g></g></svg>",
  "local": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 56 56\" aria-hidden=\"true\"><g transform=\"translate(28 28) scale(.782) translate(-28 -27)\" stroke=\"#8a8174\" stroke-width=\"2.8\" fill=\"none\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M18 24V15A10 10 0 0 1 38 15V24M12 30L19 23H37L44 30V42L37 49H19L12 42Z\"/><circle cx=\"28\" cy=\"34\" r=\"2\" fill=\"#8a8174\" stroke=\"none\"/><path d=\"M28 36V41\"/></g></svg>"
};
