"""見比べ用の一覧画像。使い方: sheet.py 撮影フォルダ 出力フォルダ"""
import sys,os
from PIL import Image
D,O=sys.argv[1:3]; g=Image.open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'genga.png')).convert('RGBA'); w=Image.new('RGBA',g.size,'white'); w.alpha_composite(g); w=w.convert('RGB')
o=lambda n:Image.open(f'{D}/{n}.png').convert('RGB') if n else w
def grid(names,size,cols,out):
    s=Image.new('RGB',(size[0]*cols,size[1]*-(-len(names)//cols)),'white')
    for i,n in enumerate(names):
        if n=='' or os.path.exists(f'{D}/{n}.png'): s.paste(o(n).resize(size),(i%cols*size[0],i//cols*size[1]))
    s.save(f'{O}/{out}.png')
grid(['','front','q45','side','left','back'],(650,672),3,'sheet'); K=['title','intro','turn','dice','fx','all','win']
grid(['d_'+k for k in K],(640,360),3,'sheetd'); grid(['m_'+k for k in K],(300,650),7,'sheetm')
s=Image.new('RGB',(1840,960)); 
for i,n in enumerate(['','front']): s.paste(o(n).crop((370,20,830,500)).resize((920,960)),(i*920,0))
s.save(f'{O}/facecmp.png')
