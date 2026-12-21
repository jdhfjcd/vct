import json,re,sys,time,requests
from bs4 import BeautifulSoup
exec(open('scrape_vct.py').read().split('ID2TEAM')[0].split('TEAM_DB = ')[0])
TEAM_DB=eval(open('scrape_vct.py').read().split('TEAM_DB = ')[1].split('\n}\n')[0]+'\n}')
out={}
for name,(tid,slug) in TEAM_DB.items():
    s=BeautifulSoup(requests.get(f"https://www.vlr.gg/team/{tid}/{slug}",headers={'User-Agent':'Mozilla/5.0'},timeout=30).text,'html.parser')
    hn=s.select_one('.team-header-name'); inactive='(inactive)' in (hn.get_text(" ",strip=True) if hn else '')
    ro=[]
    for it in s.select('.team-roster-item'):
        a=it.find('a',href=re.compile(r'^/player/'))
        if not a: continue
        t=it.get_text(" | ",strip=True); low=t.lower()
        if any(w in low for w in ['coach','manager','analyst','staff']): continue
        st='inactive' if '| inactive' in low else 'sub' if '| sub' in low else 'main'
        ro.append({"pid":re.match(r'/player/(\d+)/',a['href']).group(1),"name":t.split('|')[0].strip(),"st":st})
    out[name]={"inactive":inactive,"roster":ro}
    print(name,inactive,[(r['name'],r['st']) for r in ro],flush=True); time.sleep(0.8)
json.dump(out,open('rosters.json','w'),ensure_ascii=False)
