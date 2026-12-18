"""Style sheet: rows of exercises, male then female, light background, labelled."""
import sys
from PIL import Image, ImageDraw, ImageFont
import os
R=os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),'out','stills','raw')+'/'
rows=[('Seated dumbbell press',[('seated-dumbbell-press',b,p,'') for b in ('male','female') for p in ('start','end')]),
      ('Sissy squat',[('sissy-squat',b,p,'') for b in ('male','female') for p in ('start','end')]),
      ('Deadlift',[('deadlift',b,p,'') for b in ('male','female') for p in ('start','end')]),
      ('Shrug, closer camera only',[('barbell-shrug',b,p,'.noarrow' if p=='end' else '') for b in ('male','female') for p in ('start','end')]),
      ('Shrug, closer camera and arrow',[('barbell-shrug',b,p,'') for b in ('male','female') for p in ('start','end')]),
      ('Thruster (male)',[('thruster-db','male',p,'') for p in ('start','middle','end')]),
      ('Thruster (female)',[('thruster-db','female',p,'') for p in ('start','middle','end')])]
mode=sys.argv[2] if len(sys.argv)>2 else 'light'
C=440; H=34; W=4*C
try: F=ImageFont.truetype('/System/Library/Fonts/Helvetica.ttc',22)
except Exception: F=ImageFont.load_default()
bgc=(255,255,255) if mode=='light' else (28,28,32); fg=(20,20,24) if mode=='light' else (235,235,240)
s=Image.new('RGB',(W,len(rows)*(C+H)),bgc); d=ImageDraw.Draw(s)
for i,(title,cells) in enumerate(rows):
    y=i*(C+H); d.text((10,y+6),title+'   '+'  |  '.join(f'{b} {p}' for _,b,p,_ in cells),fill=fg,font=F)
    for j,(ex,b,p,sfx) in enumerate(cells):
        im=Image.open(f'{R}{ex}-{b}-{p}-{mode}{sfx}.png').convert('RGBA').resize((C,C),Image.LANCZOS)
        bg=Image.new('RGBA',im.size,bgc+(255,)); bg.alpha_composite(im); s.paste(bg.convert('RGB'),(j*C,y+H))
s.save(sys.argv[1]); print(sys.argv[1])
