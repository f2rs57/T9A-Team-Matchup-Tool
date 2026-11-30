/* v0.12: only public tournament pairing rules. Solver is deployed separately. */
(function(root){
'use strict';
function resolve(n,st){const a=Array.from({length:n},(_,i)=>i).filter(i=>!st.matches.some(m=>m[0]===i)),b=Array.from({length:n},(_,i)=>i).filter(i=>!st.matches.some(m=>m[1]===i));const add=[[st.d,st.y],[st.x,st.e]];if(a.length===3)add.push([a.find(i=>i!==st.d&&i!==st.x),b.find(i=>i!==st.e&&i!==st.y)]);if(a.length===4){const rx=st.ours.find(i=>i!==st.x),ry=st.theirs.find(i=>i!==st.y);add.push([rx,b.find(i=>i!==st.e&&!st.theirs.includes(i))],[a.find(i=>i!==st.d&&!st.ours.includes(i)),ry]);}return add;}
root.PairingRules={resolve};
})(globalThis);
