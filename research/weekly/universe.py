# The honest coin list: every USDT pair Binance ever listed (also removed ones), kept if it was ever among the 40 most traded over the 30 days before. Needs no hindsight.
import requests, numpy as np, pandas as pd, json, re, sys
from concurrent.futures import ThreadPoolExecutor
import engine as E
B='https://data-api.binance.vision/api/v3/'; s=requests.Session(); s.mount('https://',requests.adapters.HTTPAdapter(pool_maxsize=16))
x=s.get(B+'exchangeInfo',timeout=60).json()['symbols']; bad=re.compile(r'(UP|DOWN|BULL|BEAR)$'); st={'USDC','BUSD','TUSD','USDP','PAX','DAI','FDUSD','USDS','USDSB','UST','USTC','SUSD','EUR','GBP','AUD','TRY','BRL','RUB','UAH','NGN','PAXG','XAUT','AEUR','EURI','USD1','BFUSD','USDE','XUSD','WBTC','WBETH','BNSOL','VAI','JUP3','RLUSD','U'}
q=[(i['baseAsset'],i['status']) for i in x if i['quoteAsset']=='USDT' and i['baseAsset'] not in st and not(bad.search(i['baseAsset']) and i['baseAsset'] not in('JUP','SYRUP','SUPER'))]
def d1(c):
    o=[];t=1543622400000
    while 1:
        for a in range(6):
            try:
                r=s.get(B+'klines',params=dict(symbol=c+'USDT',interval='1d',limit=1000,startTime=t),timeout=30)
                if r.status_code==200: break
            except Exception: pass
        else: raise SystemExit(c)
        k=r.json(); o+=[(int(z[0]//864e5),float(z[7]),float(z[4])) for z in k]
        if len(k)<1000: return c,o
        t=k[-1][0]+1
with ThreadPoolExecutor(12) as ex: r=dict(ex.map(d1,[c for c,_ in q]))
V=pd.DataFrame({c:pd.Series({a:b for a,b,_ in o}) for c,o in r.items() if o}); 
# stocks as tokens and pegged coins barely move or end in B: drop pegged ones by their price range
peg=[c for c,o in r.items() if len(o)>30 and np.std(np.diff(np.log([z[2] for z in o])))<.004]; tok=[c for c in V if c.endswith('B') and len(c)>3 and c[:-1].isupper() and c not in('BNB','SHIB','ARB','CKB','TRB','HBB','BB') and r[c][0][0]>20400]
rk=V.rolling(30,min_periods=10).mean().shift(1).rank(axis=1,ascending=False); keep=sorted(c for c in V if (rk[c]<=40).any() and c not in peg and c not in tok)
json.dump(keep,open(E.D+'universe.json','w')); print(len(q),'pairs',sum(b!='TRADING' for _,b in q),'removed; peg',peg,'tok',tok,'keep',len(keep)); print(keep)
