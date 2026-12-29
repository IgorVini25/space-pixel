"""Draws the space-pixel logo on a pixel grid.

python design/logo.py  ->  assets/banner.svg, design/symbol.svg, design/icon-small.svg
.claude-plugin/icon.png is symbol.svg rendered at 512 px.
"""
import os, random

os.chdir(os.path.dirname(os.path.abspath(__file__)))

def trace(cells):
    """contorno das células como path (evenodd), sem emendas entre pixels"""
    e={}
    for x,y in cells:
        for (nx,ny),a,b in (((x,y-1),(x,y),(x+1,y)),((x+1,y),(x+1,y),(x+1,y+1)),((x,y+1),(x+1,y+1),(x,y+1)),((x-1,y),(x,y+1),(x,y))):
            if (nx,ny) not in cells: e.setdefault(a,[]).append(b)
    loops=[]
    while e:
        st=cur=next(iter(e)); loop=[]; d=None
        while True:
            outs=e[cur]
            if len(outs)>1 and d: outs.sort(key=lambda b: -((b[1]-cur[1])*d[0]-(b[0]-cur[0])*d[1]))
            b=outs.pop(0)
            if not outs: del e[cur]
            nd=(b[0]-cur[0],b[1]-cur[1])
            if nd!=d: loop.append(cur)
            d=nd; cur=b
            if cur==st: break
        loops.append(loop)
    return loops
def path(cells,u=16,ox=0,oy=0):
    return ''.join('M'+'L'.join(f'{x*u+ox:g} {y*u+oy:g}' for x,y in l)+'Z' for l in trace(cells))
grid=lambda rows,ch='#':{(x,y) for y,r in enumerate(rows) for x,c in enumerate(r) if c in ch}

rng=lambda y,a,b:{(x,y) for x in range(a,b+1)}
sym=lambda y,a,b:rng(y,a,b)|rng(y,23-b,23-a)
sym=lambda y,a,b,N=24:rng(y,a,b)|rng(y,N-1-b,N-1-a)
RK=[(11,2),(10,4),(10,4),(9,6),(9,6),(9,6),(9,6),(9,6),(9,6),(9,6),(9,6),(8,8),(7,10),(7,10),(7,10),(10,4)]
rocket=set().union(*[rng(y,a,a+n-1) for y,(a,n) in enumerate(RK)])-rng(5,11,12)-rng(6,11,12)-{(9,14),(14,14)}
F={'s':['.####','##...','.###.','...##','####.'],'p':['####.','##.##','##.##','##.##','####.','##...','##...'],
 'a':['.###.','...##','.####','##.##','.####'],'c':['.####','##...','##...','##...','.####'],'e':['.###.','##.##','#####','##...','.####'],
 '-':['....','....','####'],'i':['##','..','##','##','##','##','##'],'x':['##.##','##.##','.###.','##.##','##.##'],'l':['##']*7}
UP={'i':-2,'l':-2}
def word(t):
    x=0; out=set()
    for ch in t:
        g=F[ch]; out|={(x+a,b+UP.get(ch,0)) for a,b in grid(g)}; x+=len(g[0])+1
    return out,x-1
wc,ww=word('space-pixel')
NAVY,WHITE,BLUE,AMBER='#070a18','#ffffff','#6fd0ff','#ffb020'
body={(x+3,y+5) for x,y in rocket}; flame={(x+3,y+5) for y in (17,18,19) for x in (11,12)}
br=set()
for y in range(14):
    a=int(abs(y-6.5)-.5); br|=sym(y+7,a,a+2,30)
def mark(u,ox,oy,ship=WHITE): return ''.join(f'<path fill="{c}" fill-rule="evenodd" d="{path(s,u,ox,oy)}"/>' for c,s in ((BLUE,br),(ship,body),(AMBER,flame)))
def stars(w,h,n,seed,u):
    r=random.Random(seed)
    return ''.join(f'<rect x="{r.randrange(0,w,u)}" y="{r.randrange(0,h,u)}" width="{u}" height="{u}" fill="{r.choice(["#7a88b8","#cfd8ff","#3a4470","#3a4470"])}"/>' for _ in range(n))
W,H=1280,320; u=8; w=30*u+40+ww*u; x0=(W-w)//2
x0-=x0%4
sv=lambda w,h,b,t:f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}" shape-rendering="crispEdges"><title>{t}</title>{b}</svg>'
clip=f'<clipPath id="r"><rect width="{W}" height="{H}" rx="20"/></clipPath>'
# simbolo ocupa as linhas 5..24 da grade de 30; o letreiro alinha pelo corpo do foguete
open('../assets/banner.svg','w').write(sv(W,H,f'{clip}<g clip-path="url(#r)"><rect width="{W}" height="{H}" fill="{NAVY}"/>{stars(W,H,110,7,4)}{mark(u,x0,40)}<path fill="{WHITE}" fill-rule="evenodd" d="{path(wc,u,x0+280,136)}"/></g>','space-pixel'))
icon=f'<rect width="512" height="512" rx="0" fill="{NAVY}"/>{mark(14,46,46)}'
open('symbol.svg','w').write(sv(512,512,icon,'space-pixel'))
# corte para 16 px: menos detalhe, tracos de 2 celulas
sm=set()
for y in range(8):
    a=int(abs(y-3.5)-.5); sm|=sym(y+2,a,a+1,16)
r=set().union(rng(1,7,8),*[rng(y,6,9) for y in range(2,11)],rng(10,5,10),rng(11,5,10))
r-=rng(4,7,8)|rng(5,7,8)
f=rng(13,7,8)|rng(14,7,8)
open('icon-small.svg','w').write(sv(256,256,f'<rect width="256" height="256" fill="{NAVY}"/>'+''.join(f'<path fill="{c}" fill-rule="evenodd" d="{path(s)}"/>' for c,s in ((BLUE,sm),(WHITE,r),(AMBER,f))),'space-pixel'))
