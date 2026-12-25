import sys; sys.path.insert(0,'/tmp/claude-0/ref')
from up import up
from PIL import Image
# inner rects (x0,y0,x1,y1) inside the sheet's black frames, 2px inset
IDLE={'intern':(14,14,314,517),'gremlin':(337,14,649,517),'accountant':(672,14,1011,517),
 'monk':(14,540,409,1003),'sumo':(433,540,1011,1003),'queen':(15,1027,631,1519),'mirror':(654,1027,1010,1519)}
PICK={'intern':(12,12,256,419),'gremlin':(275,12,527,419),'accountant':(547,12,821,419),
 'monk':(12,439,333,815),'sumo':(352,439,821,815),'queen':(13,835,512,1233),'mirror':(532,835,820,1233)}
OUT='/home/user/the-regulars/public/assets/panels/hd/'
for kind,rects,src in [('idle',IDLE,'/tmp/claude-0/ref/idle_big.png'),('picked',PICK,'/tmp/claude-0/ref/picked_big.jpg')]:
    sheet=Image.open(src).convert('RGB')
    for n,r in rects.items():
        c=sheet.crop(r); u=up(c)
        base=c.resize(u.size,Image.LANCZOS)
        mix=Image.blend(base,u,0.8)          # keep a little of the paper grain
        w=round(c.width*3); h=round(c.height*3)
        mix=mix.resize((w,h),Image.LANCZOS)
        mix.save(OUT+f'{n}-{kind}.webp',quality=86,method=6); print(n,kind,c.size,'->',mix.size,flush=True)
