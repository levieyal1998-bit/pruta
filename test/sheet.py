from PIL import Image
def m(names,out,W=560,H=1210):
    o=Image.new('RGB',(len(names)*(W+20)+20,H+40),'#777')
    for k,n in enumerate(names):
        i=Image.open(n+'.png').convert('RGB'); i=i.resize((W,int(i.height*W/i.width))); o.paste(i.crop((0,0,W,min(H,i.height))),(20+k*(W+20),20))
    o.save(out)
m(['auth','home','add_b','list','day'],'m1.png'); m(['plan','guide','lesson','settings','add320'],'m2.png')
