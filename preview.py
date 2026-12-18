"""Gera o preview e o rug sem legenda. Uso: python preview.py fishdatashort.csv"""
import sys
import numpy as np
from PIL import Image
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from prepare import analyze,raster,NAMES,H
from pathlib import Path
a=analyze(sys.argv[1]);img,h=raster(a);img2,_=raster(a,levels='percentile_levels')
base=Path(__file__).resolve().parent
Image.fromarray(img).save(base/'rug.png')
plt.rcParams.update({'font.family':'DejaVu Sans','font.size':11,'axes.spines.top':False,'axes.spines.right':False,'axes.spines.left':False,'axes.spines.bottom':False})
fig=plt.figure(figsize=(16,8.2),dpi=150,facecolor='white')
gs=fig.add_gridspec(3,1,height_ratios=[1,1,.55],hspace=.39,left=.075,right=.965,top=.86,bottom=.055)
fig.text(.075,.97,'DeformableRug',fontsize=24,fontweight='bold',color='#24313e',va='top')
fig.text(.075,.918,'151 peixes · 1.999 intervalos · ordem pela posição angular · espessura proporcional ao diâmetro',fontsize=12,color='#64748b')
for j,(im,title) in enumerate([(img,'Luminosidade linear'),(img2,'Luminosidade por decis globais (contraste ampliado)')]):
 ax=fig.add_subplot(gs[j]);ax.imshow(im,aspect='auto',interpolation='nearest',extent=(-.5,a['t']-.5,H,0))
 ax.set_title(title,loc='left',fontsize=12,fontweight='bold',pad=7)
 ax.set_xlim(-.5,a['t']-.5);ax.set_yticks([]);ax.set_ylabel('Ordem circular')
 ax.set_xticks([0,500,1000,1500,1998]);ax.tick_params(length=0,pad=6,colors='#64748b')
 if j:ax.set_xlabel('Tempo (intervalo do frame t para t+1)',labelpad=5)
lg=fig.add_subplot(gs[2]);lg.axis('off')
lg.text(0,.98,'Direção do deslocamento',fontweight='bold',fontsize=11,transform=lg.transAxes,va='top')
lg.text(.22,.98,f'Baixa ({a["min_speed"]:.2f})'.replace('.',','),fontsize=10,transform=lg.transAxes,va='top',color='#64748b')
lg.text(.51,.98,f'Alta ({a["max_speed"]:.2f})'.replace('.',','),fontsize=10,transform=lg.transAxes,va='top',ha='right',color='#64748b')
for j,g in enumerate(range(5)):
 y=.68-j*.149
 lg.text(0,y,NAMES[g],fontsize=10,transform=lg.transAxes,va='center')
 for l in range(11):lg.add_patch(plt.Rectangle((.22+l*.027,y-.046),.027,.092,color=a['lut'][g,round(l*25.5)]/255,transform=lg.transAxes,linewidth=0))
lg.text(.57,.65,'Espessura ∝ maior distância entre dois peixes',fontsize=11,fontweight='bold',color='#24313e',transform=lg.transAxes)
lg.text(.57,.39,'Diâmetro mínimo: %.1f  ·  máximo: %.1f'%(a['diameter'].min(),a['diameter'].max()),fontsize=10,color='#64748b',transform=lg.transAxes)
lg.text(.57,.13,'Cinza: deslocamento zero (direção indefinida)',fontsize=10,color='#64748b',transform=lg.transAxes)
fig.savefig(base.parent/'DeformableRug_preview.png',dpi=150)
print('Min/max rows',h.min(),h.max(),'image',img.shape)
