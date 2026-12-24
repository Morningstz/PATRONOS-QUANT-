// Money result of research/px-beside.mjs from $5,000, with the server's 3% daily and 6% weekly loss stop.
import {readFileSync} from 'node:fs';
const D={};for(const c of ['BTC','ETH','SOL','XRP'])D[c]=JSON.parse(readFileSync(new URL(`./data/px-${c}.json`,import.meta.url)));
const day=t=>Math.floor(t/864e5),wk=t=>Math.floor((day(t)+3)/7);
function sim(pr,usd,b2,key='4R'){ let L=[];for(const c in D){if(b2)D[c].bot2.forEach(t=>L.push({...t,k:'b'}));if(pr||usd)D[c][key].forEach(t=>L.push({...t,k:'p'}));}
 const E=[];L.forEach((t,i)=>{E.push([t.o,1,i]);E.push([t.t+3e5,0,i]);});E.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
 let bal=5000,pk=5000,dd=0,open={},act={},dp={},wp={},n={b:0,p:0},pp=0,dayS={},wkS={};
 for(const [t,ty,i] of E){const x=L[i];const d=day(t),w=wk(t);dayS[d]??=bal;wkS[w]??=bal;
  if(ty){ if(open[x.sym]!=null||bal<500)continue; if((dp[d]||0)<=-.03*dayS[d]||(wp[w]||0)<=-.06*wkS[w])continue;
   const cap=x.k=='b'?Math.min(bal*.01,12500*x.st):usd||bal*pr; open[x.sym]=i;act[i]=cap;n[x.k]++; }
  else if(act[i]!=null){const g=act[i]*x.R;bal+=g;if(x.k=='p')pp+=g;dp[d]=(dp[d]||0)+g;wp[w]=(wp[w]||0)+g;delete open[x.sym];delete act[i];pk=Math.max(pk,bal);dd=Math.max(dd,1-bal/pk);} }
 return {res:Math.round(bal-5000),pct:Math.round((bal/5000-1)*100),dd:Math.round(dd*100),n,pp:Math.round(pp)};}
for(const [l,a] of Object.entries({'bot2':[0,0,1],'px .5':[.005,0,0],'px 1':[.01,0,0],'px $200':[0,200,0],'both .25':[.0025,0,1],'both .5':[.005,0,1],'both 1':[.01,0,1],'both $200':[0,200,1]}))console.log(l,JSON.stringify(sim(...a)));
const all=Object.values(D).flatMap(d=>d['4R']);const y0=Date.UTC(2022,11,24);console.log(all.length,[0,1,2,3].map(y=>all.filter(t=>Math.floor((t.t-y0)/(365.25*864e5))==y).reduce((a,t)=>a+t.R,0).toFixed(1)),'win',all.filter(t=>t.R>0).length/all.length, 'noBE',Object.values(D).flatMap(d=>d['4R no be']).reduce((a,t)=>a+t.R,0));
