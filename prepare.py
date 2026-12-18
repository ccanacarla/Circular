"""Reproduz data.js e a imagem de demonstração a partir de fishdatashort.csv.
Uso: python prepare.py /caminho/fishdatashort.csv
Requer numpy e pandas; a figura opcional requer matplotlib/pillow.
"""
from pathlib import Path
import sys,json,base64
import numpy as np
import pandas as pd
ROOT=Path(__file__).parent
NAMES=['Norte','Leste','Sul','Oeste','Indefinida']
PALETTE_H=[255,145,52,315,0]
LSTEPS=256
H=760

def lab_to_linear_rgb(L,C,h):
    # CIELAB D65 -> XYZ -> sRGB linear; ajustamos cromaticidade para caber em sRGB.
    th=np.deg2rad(h)
    fy=(L+16)/116; fx=fy+C*np.cos(th)/500; fz=fy-C*np.sin(th)/200
    f=np.array([fx,fy,fz]); xyz=np.where(f>6/29,f**3,3*(6/29)**2*(f-4/29))*[.95047,1,1.08883]
    return np.array([[3.2404542,-1.5371385,-.4985314],[-.969266,1.8760108,.041556],[.0556434,-.2040259,1.0572252]])@xyz

def make_lut():
    lut=np.empty((5,LSTEPS,3),np.uint8)
    for g,hue in enumerate(PALETTE_H):
        for i,L in enumerate(np.linspace(24,84,LSTEPS)):
            lo=0.;hi=55. if g!=4 else 0.
            for _ in range(16):
                c=(lo+hi)/2;rgb=lab_to_linear_rgb(L,c,hue)
                if np.all((rgb>=0)&(rgb<=1)):lo=c
                else:hi=c
            rgb=np.clip(lab_to_linear_rgb(L,lo,hue),0,1)
            s=np.where(rgb<=.0031308,rgb*12.92,1.055*rgb**(1/2.4)-.055)
            lut[g,i]=np.round(s*255).astype(np.uint8)
    return lut

def analyze(path):
    d=pd.read_csv(path).sort_values(['frame','id'])
    ids=np.sort(d.id.unique());frames=np.sort(d.frame.unique());n=len(ids);t=len(frames)-1
    assert np.array_equal(frames,np.arange(t+1)) and not d.duplicated(['frame','id']).any()
    assert len(d)==(t+1)*n and d[['x','y','speed']].notna().all().all()
    p=d[['x','y']].to_numpy().reshape(t+1,n,2)
    speed=d.speed.to_numpy().reshape(t+1,n)
    centroid=p[:-1].mean(axis=1)
    rel=p[:-1]-centroid[:,None,:]
    # Norte 0°, Leste 90°, sentido horário, coordenadas de imagem (y para baixo).
    az=(np.rad2deg(np.arctan2(rel[...,0],-rel[...,1]))+360)%360
    radius=np.linalg.norm(rel,axis=-1)
    assert np.all(radius>0),'Há posições no centroide com azimute indefinido'
    order=np.lexsort((np.broadcast_to(np.arange(n),az.shape),az),axis=1)
    delta=np.diff(p,axis=0)
    heading=(np.rad2deg(np.arctan2(delta[...,0],-delta[...,1]))+360)%360
    category=np.floor((heading+45)%360/90).astype('uint8')
    stationary=np.all(delta==0,axis=-1)
    category[stationary]=4
    heading[stationary]=np.nan
    diameter=np.empty(t);pairs=np.empty((t,2),np.uint16)
    for f in range(t):
        distance2=((p[f,:,None,:]-p[f,None,:,:])**2).sum(axis=-1)
        i,j=np.unravel_index(distance2.argmax(),(n,n))
        diameter[f]=distance2[i,j]**.5;pairs[f]=i,j
    lut=make_lut()
    sp_min,sp_max=float(speed.min()),float(speed.max())
    levels=np.clip(np.rint((speed[:-1]-sp_min)/(sp_max-sp_min)*255),0,255).astype(np.uint8)
    # Contraste alternativo: mapeamento linear por partes entre decis globais.
    sd=np.sort(speed.ravel());z=np.arange(1,10)/10*(len(sd)+1);j=z.astype(int)
    deciles=np.concatenate(([sp_min],sd[j-1]+(z-j)*(sd[j]-sd[j-1]),[sp_max]))
    percentile_levels=np.rint(np.interp(speed[:-1],deciles,np.arange(11)*25.5)).astype(np.uint8)
    return dict(ids=ids,frames=frames,n=n,t=t,p=p,speed=speed,centroid=centroid,az=az,radius=radius,order=order,heading=heading,category=category,diameter=diameter,pairs=pairs,lut=lut,levels=levels,percentile_levels=percentile_levels,deciles=deciles,min_speed=sp_min,max_speed=sp_max)

def write_data(a):
    def enc(ar,dtype):
        return base64.b64encode(np.asarray(ar,dtype=dtype).tobytes()).decode()
    d=dict(n=a['n'],t=a['t'],ids=a['ids'].tolist(),positions=enc(a['p'],'<f8'),speed=enc(a['speed'],'<f8'),centroid=enc(a['centroid'],'<f8'),azimuth=enc(a['az'],'<f8'),radius=enc(a['radius'],'<f8'),heading=enc(a['heading'],'<f8'),category=enc(a['category'],'u1'),diameter=enc(a['diameter'],'<f8'),pairs=enc(a['pairs'],'<u2'),order=enc(a['order'],'<u2'),lut=enc(a['lut'],'u1'),levels=enc(a['levels'],'u1'),contrastLevels=enc(a['percentile_levels'],'u1'),speedMin=a['min_speed'],speedMax=a['max_speed'],diameterMin=float(a['diameter'].min()),diameterMax=float(a['diameter'].max()),deciles=a['deciles'].tolist())
    (ROOT/'data.js').write_text('window.RUG_DATA='+json.dumps(d,separators=(',',':'))+';\n')
    print('Frames',a['t']+1,'peixes',a['n'],'diâmetro',d['diameterMin'],d['diameterMax'],'indefinida:',(a['category']==4).sum())

def raster(a,levels='levels',seam=0,constant=False,repeat=False):
    n,t=a['n'],a['t']
    rank=np.argsort((a['az']-seam)%360,axis=1,kind='stable')
    colors=np.take_along_axis(a['lut'][a['category'],a[levels]],rank[...,None],axis=1)
    img=np.full((H,t,3),255,dtype=np.uint8)
    heights=np.full(t,H,dtype=int) if constant else np.rint(H*a['diameter']/a['diameter'].max()).astype(int)
    for f,h in enumerate(heights):
        y0=(H-h)//2
        ys=np.arange(H)
        idx=np.floor((ys-y0)*n/h).astype(int)
        if repeat:
            img[:,f]=colors[f,idx%n]
        else:
            valid=(ys>=y0)&(ys<y0+h)
            img[valid,f]=colors[f,idx[valid]]
    return img,heights

if __name__=='__main__':
    a=analyze(sys.argv[1]);write_data(a)
