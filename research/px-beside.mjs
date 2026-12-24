// The Patronos Day Trade next to the 30m breakout (Bot 2), one position per coin over both. 4 years, 0.10% cost.
//   for c in BTC ETH SOL XRP; do node research/px-beside.mjs $c; done; node research/px-beside-money.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import * as S from '../bot/spec.mjs';
const c=process.argv[2]; let raw=JSON.parse(readFileSync(new URL(`./data/adv-${c}-5m.json`, import.meta.url))); raw=raw.candles||raw;
const m5=(Array.isArray(raw[0])?raw.map(x=>({t:x[0],o:+x[1],h:+x[2],l:+x[3],c:+x[4],v:+x[5],tb:+(x[6]||0)})):raw);
const h=S.aggregateTf(m5,3e5,36e5), out={};
const V={'4R':{},'4R no be':{legBe:false},'3R':{rr:3},'3R no be':{rr:3,legBe:false}};
for(const k in V){ const spec=S.normSpec({entry:{type:'daytrade'},hours:'ny',exit:{rr:4,be:true,legBe:true,...V[k]},limits:{losses:2,trades:3,dayLossR:3}});
 out[k]=S.stepSpec(m5,h,{lastT:m5[140].t,order:null,pos:null,used:[],halt:null},spec,{riskUsd:100,sym:c},{...S.SPEC_OPT,fee:.001}).closed.map(t=>({t:t.t,o:t.opened,R:t.R,sym:c,d:t.dir,st:Math.abs(t.entry-t.sl0)/t.entry})); }
const b2=S.applyPreset({},'any'); out.bot2=S.stepBreakout(m5,S.aggregateTf(m5,3e5,18e5),{engine:'breakout',lastT:m5[0].t,pos:null},b2,{riskUsd:100,sym:c}).closed.map(t=>({t:t.t,o:t.opened,R:t.R,sym:c,d:t.dir,st:Math.abs(t.entry-t.sl0)/t.entry}));
writeFileSync(new URL(`./data/px-${c}.json`, import.meta.url),JSON.stringify(out)); console.log(c,m5.length,Object.entries(out).map(([k,v])=>k+': '+v.length+' '+v.reduce((a,x)=>a+x.R,0).toFixed(1)).join(' | '));
