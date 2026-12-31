"""原画から立体(SDF→メッシュ)と水彩の筆触テクスチャを作る。出力: 引数1のフォルダ
座標: 100px=1。カメラ空間(原画の見え方)で造形し、最後に見下ろし角ぶん起こして床をy=0にする。"""
import sys, os, json, base64
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
from skimage.measure import marching_cubes
OUT=sys.argv[1]; WHAT=sys.argv[2]  # cat / mini / props / paint(別々に並列実行できる)
T0=__import__('time').time(); HERE=os.path.dirname(os.path.abspath(__file__))
im=np.array(Image.open(os.path.join(HERE,'genga.png')).convert('RGBA')).astype(np.float32)
H,W=im.shape[:2]; mask=im[...,3]>128
mask=ndi.binary_fill_holes(ndi.binary_opening(mask,iterations=2))
sd2=(ndi.distance_transform_edt(~mask)-ndi.distance_transform_edt(mask))/100
TH=np.radians(12); CX,CY=640,1200
def P(x,y,z=0): return np.array([(x-CX)/100,(CY-y)/100,z])
def smin(a,b,k):
    h=np.clip(.5+.5*(b-a)/k,0,1); return b*(1-h)+a*h-k*h*(1-h)
def smax(a,b,k): return -smin(-a,-b,k)
def ell(p,c,r,rot=0):
    d=p-c
    if rot:
        a=np.radians(rot); x=d[...,0]*np.cos(a)-d[...,1]*np.sin(a); y=d[...,0]*np.sin(a)+d[...,1]*np.cos(a)
        d=np.stack([x,y,d[...,2]],-1)
    r=np.array(r); k0=np.linalg.norm(d/r,axis=-1); k1=np.linalg.norm(d/(r*r),axis=-1)
    return k0*(k0-1)/np.maximum(k1,1e-6)
def cap(p,a,b,ra,rb):
    ab=b-a; t=np.clip(((p-a)@ab)/(ab@ab),0,1)
    return np.linalg.norm(p-a-t[...,None]*ab,axis=-1)-(ra+(rb-ra)*t)
def curve(pts,n=60):
    from scipy.interpolate import CubicSpline
    pts=np.array(pts,float); s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(pts,axis=0),axis=1))]
    return CubicSpline(s,pts)(np.linspace(0,s[-1],n))
def tube(p,C,R):
    """距離と弧長パラメータ(0..1)。遠い点は箱までの距離で済ませる"""
    lo,hi=C.min(0)-R.max(),C.max(0)+R.max(); far=np.linalg.norm(np.maximum(0,np.maximum(lo-p,p-hi)),axis=-1)
    near=far<.6; d,t=far+.0,np.zeros(p.shape[:-1])
    if near.any(): d[near],t[near]=_tube(p[near],C,R)
    return d,t
def _tube(p,C,R):
    best=np.full(p.shape[:-1],1e9); t=np.zeros_like(best); n=len(C)-1
    for i in range(n):
        ab=C[i+1]-C[i]; u=np.clip(((p-C[i])@ab)/(ab@ab),0,1)
        d=np.linalg.norm(p-C[i]-u[...,None]*ab,axis=-1)-(R[i]+(R[i+1]-R[i])*u)
        m=d<best; best=np.where(m,d,best); t=np.where(m,(i+u)/n,t)
    return best,t
S=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))

# ---- ねこ ----
A=np.radians(15); HC=P(580,325,.45)
ex=np.array([np.cos(A),-np.sin(A)]); ey=np.array([np.sin(A),np.cos(A)])  # 顔の右・上
def F(u,v,z): # 顔座標(px)→空間
    q=ex*u/100+ey*v/100; return HC+np.array([q[0],q[1],z])
TAIL=curve([P(730,1090,-3.3),P(850,1075,-3.2),P(935,1070,-2.2),P(948,1090,-.9),P(905,1140,.3),P(820,1165,1.05),P(695,1169,1.4)],48)
TR=np.interp(np.linspace(0,1,48),[0,.3,.8,1],[.5,.52,.52,.47])
def ear(p,tip,b0,b1,z):
    # 三角の面を丸めて、前をくぼませる
    a=np.stack([tip,b0,b1]); c=a.mean(0); a=c+(a-c)*.93
    q=p[...,:2]; d=None; ins=None
    ar=np.cross(np.r_[a[1]-a[0],0],np.r_[a[2]-a[0],0])[2]
    for i in range(3):
        e=a[(i+1)%3]-a[i]; w=q-a[i]; n=np.array([e[1],-e[0]])/np.linalg.norm(e)*(1 if ar>0 else -1)
        h=w@n; ins=h if ins is None else smax(ins,h,.35)
    dz=p[...,2]-z; th=.30+np.clip(-ins,0,1)*.28
    shell=smax(ins-.08,np.abs(dz)-th,.3)
    dent=ell(p,np.r_[c*1.0,z+.62],[.42,.72,.5],np.degrees(np.arctan2(*(tip-c))) )
    return smax(shell,-dent,.18)
def cat(p):
    head=ell(p,F(0,0,0),[1.90,1.63,1.62],15)
    for s in(-1,1):
        head=smin(head,ell(p,F(s*85,-48,.35),[.98,.95,1.05],15),.4)     # ほお
        head=smin(head,ell(p,F(s*37,-88,1.22),[.50,.40,.42],15),.16)    # 口元
    head=smin(head,ell(p,F(0,-128,.98),[.55,.32,.42],15),.2)            # あご
    head=smin(head,ell(p,F(0,-40,1.28),[.26,.50,.34],15),.25)           # 鼻すじ
    head=smin(head,ell(p,F(0,-58,1.62),[.19,.13,.14],15),.08)           # 鼻
    for x,y in((506,291),(648,329)): head=smin(head,ell(p,P(x,y,1.62),[.36,.36,.26]),.05)
    e1=ear(p,P(474,33)[:2],P(424,235)[:2],P(566,172)[:2],.25)
    e2=ear(p,P(818,114)[:2],P(680,196)[:2],P(765,325)[:2],.25)
    head=smin(smin(head,e1,.22),e2,.22)
    chest=smin(ell(p,P(567,590,-.15),[1.98,2.1,1.6]),ell(p,P(565,770,-.1),[1.75,2.2,1.5]),.6)
    chest=smin(chest,cap(p,P(575,430,-.1),P(570,560,-.2),1.55,1.7),.5)
    back=cap(p,P(640,560,-.7),P(735,900,-2.0),1.45,2.0)
    back=smin(back,ell(p,P(738,745,-1.35),[1.80,2.35,1.6]),.5)      # わき腹のふくらみ
    body=smin(chest,back,.5)
    rump=ell(p,P(690,960,-1.9),[2.3,2.5,1.75]); body=smin(body,rump,.5)
    th=ell(p,P(800,985,-.75),[1.42,1.85,1.65]); body=smin(body,th,.16)
    tl=ell(p,P(470,965,-.95),[1.0,1.55,1.5]); body=smin(body,tl,.16)
    ft=ell(p,P(735,1135,.45),[.95,.40,.75]); body=smin(body,ft,.12)
    l1=cap(p,P(510,800,.45),P(490,1110,.85),.98,.48); l2=cap(p,P(640,800,.55),P(588,1125,1.0),.98,.50)
    legs=smin(l1,l2,.05)
    for x,y,z in((463,1140,1.15),(563,1158,1.35)):
        paw=ell(p,P(x,y,z),[.52,.40,.62])
        for dx in(-31,0,31): paw=smin(paw,ell(p,P(x+dx,y+7,z+.42),[.19,.30,.27]),.05)
        legs=smin(legs,paw,.14)
    body=smin(body,legs,.18)
    tail,t=tube(p,TAIL,TR)
    return head,body,tail,t,legs,smin(th,tl,.1)
def mesh(f,lo,hi,h):
    ax=[np.arange(a,b+h,h) for a,b in zip(lo,hi)]
    G=np.stack(np.meshgrid(*ax,indexing='ij'),-1).astype(np.float32)
    V=np.stack([f(g) for g in G]) if G.size<3e7 else np.stack([f(g) for g in G])
    v,fc,_,_=marching_cubes(V,0,spacing=(h,)*3); v=v+np.array(lo)
    e=.02; n=np.stack([f(v+np.eye(3)[i]*e)-f(v-np.eye(3)[i]*e) for i in range(3)],-1)
    n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-9
    t=v[fc]; g=np.cross(t[:,1]-t[:,0],t[:,2]-t[:,0])
    if (g*n[fc[:,0]]).sum()<0: fc=fc[:,::-1]
    return v,fc,n
def ground(p): return P(0,1213)[1]-np.tan(TH)*(p[...,2]-1.6)-p[...,1]   # 床より下は正
def catsdf(p):
    h,b,t,_,_,_=cat(p); d=smin(smin(b,h,.10),t,.07)
    # 足りない所を輪郭のふくらみで埋め、はみ出しを輪郭で整える
    x=p[...,0]*100+CX; y=CY-p[...,1]*100
    s=ndi.map_coordinates(sd2,[y,x],order=1,mode='nearest')
    d=smax(d,s+.0,.10); return smax(d,ground(p),.08)
def pack(name,v,fc,n,uv,attr,out):
    lo,hi=v.min(0),v.max(0)
    b=lambda a:base64.b64encode(a.tobytes()).decode()
    big=len(v)>65535
    out[name]=dict(n=len(v),lo=lo.tolist(),hi=hi.tolist(),p=b(np.round((v-lo)/(hi-lo)*65535).astype('<u2')),
      nr=b(np.round(n*127).astype('i1')),uv=b(np.round(np.clip(uv,0,1)*65535).astype('<u2')),
      a=b(np.round(np.clip(attr,0,1)*255).astype('u1')),i=b(fc.astype('<u4' if big else '<u2')),big=big)
    print(name,len(v),len(fc))
def wave(x): return .5+.5*np.cos(2*np.pi*x)
def build_cat(name,h,out):
    v,fc,n=mesh(catsdf,(-2.85,-.5,-5.2),(3.85,11.85,3.0),h)
    hd,bd,tl,t,lg,th=cat(v)
    px=v[:,0]*100+CX; py=CY-v[:,1]*100
    # 原画の視点から見えているか
    q=4; zb=np.full((H//q+2,W//q+2),-9.)
    np.maximum.at(zb,(np.clip(py/q,0,H//q).astype(int),np.clip(px/q,0,W//q).astype(int)),v[:,2]); zb=ndi.maximum_filter(zb,3 if h<.1 else 7)
    zv=ndi.map_coordinates(zb,[py/q,px/q],order=1,mode='nearest')
    occ=S(.30,.75,zv-v[:,2])*S(-.2,.3,n[:,2]); vis=S(.62,.30,zv-v[:,2])*S(.13,.46,n[:,2])
    isH=S(.12,-.12,hd-np.minimum(bd,tl)); isT=(tl<np.minimum(hd,bd)+.02)
    # 見えない側の縞
    dx,dy=v[:,0]-HC[0],v[:,1]-HC[1]; u=dx*ex[0]+dy*ex[1]; w=dx*ey[0]+dy*ey[1]
    zz=v[:,2]-HC[2]
    sh=wave(u/.62)*S(-.9,.1,w)*S(1.75,1.3,np.abs(u))
    sh=np.maximum(sh,wave((w-zz*.35)/.85+.1)*S(1.1,1.6,np.abs(u))*S(.9,.3,w)*.9)
    spine=(v-P(640,520,-.9))@((P(760,1060,-2.6)-P(640,520,-.9))/np.linalg.norm(P(760,1060,-2.6)-P(640,520,-.9)))
    sb=wave((v[:,1]+.62*v[:,2]+.16*np.sin(v[:,0]*1.9)-.25*np.abs(v[:,0]-.9))/.98+.3)   # わき腹の縞は背へ向かって上がる
    st=wave((py-862+.15*(px-880))/78)
    sl=wave((py-905)/92)
    s=np.where(th<bd+.06,st*.95,sb); s=np.where(lg<bd+.06,sl*.95,s)
    s=np.where(isT,wave((t-.79)/.125),s); s=np.where(isT&(t>.965),1,s)
    sh=sh*S(.42,.15,ell(v,HC,[1.90,1.63,1.62],15))          # 耳の裏は縞なし
    s=s*(1-isH)+sh*isH
    # 原画の縞のように、太さを変え、ところどころで途切れさせる
    nz=np.sin(v[:,0]*2.3+v[:,1]*1.1)*np.sin(v[:,1]*1.9-v[:,2]*2.1+1)*np.sin(v[:,2]*1.7+v[:,0]*1.3+2)
    s=np.where(isT,s,np.clip(s*(.93+.55*nz)-.02,0,1)*(1-occ))
    pale=np.where(isT,0,S(1.1,1.9,np.hypot(np.maximum(0,-.3-v[:,2])*1.3,0)*-1+1.9)*S(.1,.6,n[:,2]))
    pale=np.maximum(pale*0,.62*S(130,60,CY-py)*(lg<bd+.1)*(1-occ))
    crease=S(.5,.02,np.abs(hd-bd))*.55
    crease=np.maximum(np.maximum(crease,S(.22,.0,np.abs(tl-bd))*.6),occ*.62)
    # 姿勢を起こす
    c,sn=np.cos(TH),np.sin(TH); g=P(0,1213)[1]
    def up(a,tr=True):
        y=a[:,1]-(g if tr else 0); z=a[:,2]-(1.6 if tr else 0)
        return np.stack([a[:,0],y*c+z*sn,-y*sn+z*c],1)
    uv=np.stack([px/W,py/H],1)
    pack(name,up(v),fc,up(n,False),uv,np.stack([vis,s,pale,crease,isH,np.where(isT,t,0)],1),out)
    if h<.1:
        sil=zb[:H//q,:W//q]>-9; m=mask[::q,::q][:H//q,:W//q]; m2=ndi.binary_erosion(ndi.maximum_filter(sil,1),iterations=1)
        print('輪郭一致 IoU',(m&m2).sum()/(m|m2).sum())
    return
def prop(name,f,attr,lo,hi,h,out):
    if WHAT!='props': return
    v,fc,n=mesh(f,lo,hi,h); a=attr(v,n); z=np.zeros(len(v))
    pack(name,v,fc,n,np.stack([v[:,0]*.5+.5,v[:,1]*.5+.5],1),np.stack([z,a[0]+z,a[1]+z,a[2]+z,z,z],1),out)
out={}
if WHAT=='cat': build_cat('cat',.06,out)
if WHAT=='mini': build_cat('mini',.16,out)
flat=lambda p:-p[...,1]
# しっぽのコマ
C=curve([(0,.0,0),(.02,.45,0),(.05,.95,0),(-.12,1.38,0),(-.42,1.42,0),(-.50,1.15,0)],40); R=np.interp(np.linspace(0,1,40),[0,.2,1],[.25,.2,.18])
prop('tail',lambda p:smax(tube(p,C,R)[0],flat(p),.03),lambda v,n:(lambda t:(np.where(t>.9,1,wave(t/.21)),0,0))(tube(v,C,R)[1]),(-.8,-.1,-.4),(.5,1.75,.4),.035,out)
# おててのコマ
v3=lambda *a:np.array(a,float)
def paw(p):
    d=cap(p,v3(0,.0,0),v3(0,.85,0),.27,.29); d=smin(d,ell(p,v3(0,1.05,.04),[.42,.34,.33]),.12)
    for x,y in((-.27,1.26),(0,1.34),(.27,1.26)): d=smin(d,ell(p,v3(x,y,.10),[.155,.2,.2]),.035)
    return smax(d,flat(p),.03)
prop('paw',paw,lambda v,n:(wave((v[:,1]-.28)/.36)*S(.85,.7,v[:,1]),S(.6,.95,v[:,1]),S(.05,.0,np.minimum(np.abs(v[:,0]-.135),np.abs(v[:,0]+.135)))*S(1.12,1.2,v[:,1])),(-.55,-.1,-.45),(.55,1.65,.5),.035,out)
# みみの山
E=[v3(-.12,1.9),v3(-.85,-.3),v3(.85,-.3)]
def earhill(p): return smax(ear(p,E[0],E[1],E[2],0.),flat(p),.04)
def ea(v,n):
    q=v[:,:2]; c=np.mean(E,0); inn=S(.62,.5,np.linalg.norm((q-c-v3(0,-.05))/v3(.85,1.45),axis=1)*1.0)*S(.1,.45,n[:,2])*(v[:,2]>-.05)
    return 0,inn,0
prop('ear',earhill,ea,(-1.1,-.1,-.8),(1.1,2.1,.8),.05,out)
# しましまの丘
prop('hill',lambda p:smax(ell(p,v3(0,-.1,0),[1.2,.85,.75]),flat(p),.05),lambda v,n:(wave(v[:,0]/.52),0,0),(-1.35,-.1,-.9),(1.35,.9,.9),.06,out)
if out: json.dump(out,open(os.path.join(OUT,f'models_{WHAT}.json'),'w'))
if WHAT!='paint': print(WHAT,'%.0f秒'%(__import__('time').time()-T0)); sys.exit()

# ---- 絵具 ----
rgb=im[...,:3]; idx=ndi.distance_transform_edt(~ndi.binary_erosion(mask,iterations=2),return_distances=False,return_indices=True)
Image.fromarray(rgb[idx[0],idx[1]].astype('u1')).save(OUT+'/genga.webp',quality=93)
rng=np.random.default_rng(7)
def quilt(boxes,ok,size=512,B=64,O=20):
    """原画の筆触をつないで継ぎ目なしの紙片にする(イメージキルティング)"""
    src=[]
    for x0,y0,x1,y1 in boxes:
        for y in range(y0,y1-B,5):
            for x in range(x0,x1-B,5):
                b=rgb[y:y+B,x:x+B]
                if mask[y:y+B,x:x+B].all() and ok(b): src+= [b,b[:,::-1]]
    src=np.array(src); print('筆触候補',len(src)); st=B-O; N=size//st; T=np.zeros((N*st+O,N*st+O,3),np.float32); wt=np.zeros(T.shape[:2],bool)
    r=np.linspace(0,1,O)
    for j in range(N):
        for i in range(N):
            y,x=j*st,i*st; cur=T[y:y+B,x:x+B]; m=wt[y:y+B,x:x+B]
            if i==N-1: cur=cur.copy(); m=m.copy(); cur[:,-O:]=T[y:y+B,:O]; m[:,-O:]=wt[y:y+B,:O]
            if j==N-1: cur=cur.copy(); m=m.copy(); cur[-O:]=T[:O,x:x+B]; m[-O:]=wt[:O,x:x+B]
            e=((src-cur)**2*m[...,None]).sum((1,2,3)); k=rng.choice(np.argsort(e)[:6]); b=src[k]
            a=np.ones((B,B)); 
            if m[:,:O].any() and i>0: a[:,:O]*=r
            if m[:O].any() and j>0: a[:O]*=r[:,None]
            if i==N-1: a[:,-O:]*=r[::-1]
            if j==N-1: a[-O:]*=r[::-1][:,None]
            a=np.where(m,a,1)[...,None]; T[y:y+B,x:x+B]=cur*(1-a)+b*a; wt[y:y+B,x:x+B]=True
    T=T[:N*st,:N*st]; T[:O]=T[:O]; return T
L=lambda b:b@np.array([.3,.59,.11],np.float32)
light=quilt([(390,620,720,900),(690,830,930,1110),(400,500,740,700)],lambda b:np.percentile(L(b),8)>188 and L(b).mean()<226)
Image.fromarray(light.astype('u1')).resize((512,512)).save(OUT+'/light.webp',quality=90)
g=L(light); g=g-ndi.gaussian_filter(g,60,mode='wrap'); g=np.clip(128+g*3.0,0,255).astype('u1')
Image.fromarray(g).resize((512,512)).save(OUT+'/tone.webp',quality=90)
for n,(x,y,r) in dict(eye=(649,329,37)).items():
    Image.fromarray(rgb[y-r:y+r,x-r:x+r].astype('u1')).resize((256,256),3).save(OUT+f'/{n}.webp',quality=92)
