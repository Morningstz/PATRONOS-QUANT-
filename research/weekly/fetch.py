# 15m Binance spot candles, 2018-12-01 to now, into research/data/w15-<COIN>.npy (git-ignored). Columns: t(ms) o h l c quoteVolume takerBuyQuote
import requests, numpy as np, time, os, sys, json
from concurrent.futures import ThreadPoolExecutor
C='BTC ETH SOL XRP BNB DOGE ADA AVAX LINK LTC DOT BCH NEAR TRX UNI ATOM FIL ETC ZEC SUI PEPE SHIB WIF ARB OP APT INJ AAVE FET TAO ENA XLM ALGO SAND LUNA FTT FTM MATIC EOS WAVES'.split()
U=len(sys.argv)>1 and sys.argv[1]=='universe'
D=os.path.join(os.path.dirname(__file__),'../data/'); S0=1543622400000; END=int(time.time()//900*900000); ST=900000*1000
if U: C=[c for c in json.load(open(D+'universe.json')) if c not in C and c!='MUB']   # MUB is a stock token
if len(sys.argv)>2: C=C[::-1] if sys.argv[2]=='back' else C[len(C)//2:]+C[:len(C)//2]
s=requests.Session(); s.mount('https://',requests.adapters.HTTPAdapter(pool_maxsize=16))
def get(sym,t,lim=1000):
    for a in range(8):
        try:
            r=s.get('https://data-api.binance.vision/api/v3/klines',params=dict(symbol=sym+'USDT',interval='15m',limit=lim,startTime=t,endTime=min(END,t+ST)-1 if lim>1 else END),timeout=30)
            if r.status_code==200: return r.json()
            if r.status_code==400: return []
            time.sleep(20 if r.status_code in(418,429) else 2)
        except Exception: time.sleep(2*(a+1))
    raise SystemExit('failed '+sym)
with ThreadPoolExecutor(12) as ex:
    for c in C:
        f=D+f'w15-{c}.npy'
        if os.path.exists(f): continue
        first=get(c,S0,1)
        if not first: print(c,'none'); continue
        rows=[k for p in ex.map(lambda t:get(c,t),range(first[0][0],END,ST)) for k in p]
        a=np.array([[k[0],float(k[1]),float(k[2]),float(k[3]),float(k[4]),float(k[7]),float(k[10])] for k in rows]); np.save(f,a)
        print(c,len(a),time.strftime('%F',time.gmtime(a[0,0]/1e3)),time.strftime('%F',time.gmtime(a[-1,0]/1e3)),flush=True)
