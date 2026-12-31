# Turns saved BoardGameGeek answers into data.json. Run from the repo root: python3 designers/build.py <folder of answers>
# Each answer file is a list of [id, type, title, year, ratings, [[designer id, name], ...], families].
import json,glob,html,sys
G={};D={};N={}
for f in glob.glob(sys.argv[1]+'/*.json'):
    for id,ty,n,y,r,des,fam in json.load(open(f)):
        if ty!='boardgame' or r<30 or not n: continue
        G[id]=[html.unescape(n),y,r]
        for d,dn in des:
            if d==3: continue
            N[d]=html.unescape(dn);D.setdefault(d,[]).append(id)
for d in D: D[d].sort(key=lambda g:-G[g][2])
g={str(k):v[:2] for k,v in sorted(G.items()) if any(1 for _ in [0])}
used={i for L in D.values() for i in L}
g={k:v for k,v in g.items() if int(k) in used}
d={str(k):[N[k],D[k]] for k in sorted(D)}
o='{"g":{\n'+',\n'.join(json.dumps(k)+':'+json.dumps(v,ensure_ascii=False,separators=(',',':')) for k,v in g.items())+'\n},"d":{\n'+',\n'.join(json.dumps(k)+':'+json.dumps(v,ensure_ascii=False,separators=(',',':')) for k,v in d.items())+'\n}}\n'
open('designers/data.json','w').write(o);print(len(g),len(d),len(o))
for k in d: 
    if d[k][0] in('Reiner Knizia','Paul Dennen','Elizabeth Hargrave','Uwe Rosenberg'): print(d[k][0],len(d[k][1]),[G[i][0] for i in d[k][1][:8]])
