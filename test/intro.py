import re,threading
src=open('test/run.py').read(); head=src[:src.index('    ca,a=phone(); a.goto')]
body='''
    c,g=phone(393,852); g.goto('http://127.0.0.1:8123/'); g.wait_for_selector('.intro',timeout=5000)
    J="t=>document.getAnimations().forEach(a=>{a.pause();a.currentTime=t})"
    for t in (180,450,1000,1200,2200): g.evaluate(J,t); g.screenshot(path=f'test/i{t}.png',animations='allow')
    g.evaluate("document.getAnimations().forEach(a=>a.play())")
    g.wait_for_selector('.intro',state='detached',timeout=8000); login(g,'a@x.co'); assert g.locator('.intro').count()==0
    g.reload(); g.wait_for_selector('.coin-text .big'); assert g.locator('.intro').count()==0,'repeats on reload'
    g.evaluate("sessionStorage.clear()"); g.reload(); g.wait_for_selector('.intro'); g.wait_for_selector('.page .coin'); g.wait_for_timeout(1500)
    g.click('.intro'); 
    r=g.evaluate("""()=>new Promise(k=>setTimeout(()=>{const a=document.querySelector('.in-face')?.getBoundingClientRect(),b=document.querySelector('.page .coin-face').getBoundingClientRect();k(a?[a.left-b.left,a.top-b.top,a.width-b.width]:'gone')},505))"""); print('landing offset',r)
    g.wait_for_timeout(300); assert g.locator('.intro').count()==0; g.click('.add'); g.wait_for_selector('.pad')
print(errs)
'''
exec(compile(head+body,'t','exec'))
from PIL import Image
o=Image.new('RGB',(5*410+10,872),'#777')
for k,t in enumerate((180,450,1000,1200,2200)):
    i=Image.open(f'test/i{t}.png').convert('RGB').resize((400,867)); o.paste(i,(10+k*410,3))
o.save('test/m6.png')
