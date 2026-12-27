import json,time,uuid,base64,threading,http.server,functools,re,random,datetime as D
from urllib.parse import urlparse,parse_qs
from playwright.sync_api import sync_playwright
H=functools.partial(http.server.SimpleHTTPRequestHandler,directory='docs')
class Q(http.server.SimpleHTTPRequestHandler):
    def __init__(s,*a,**k): super().__init__(*a,directory='docs',**k)
    def log_message(s,*a): pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',8123),Q); threading.Thread(target=srv.serve_forever,daemon=True).start()
A,B,HH='a'*8+'-0000-4000-8000-000000000001','b'*8+'-0000-4000-8000-000000000002','c'*8+'-0000-4000-8000-000000000003'
T=D.date.today(); random.seed(4)
db={'households':[{'id':HH,'debts_clear':False,'created_at':'x'}],'members':[{'user_id':A,'household_id':HH,'display_name':'אייל','created_at':'1'},{'user_id':B,'household_id':HH,'display_name':'נועה','created_at':'2'}],'transactions':[],'budgets':[],'goals':[],'goal_entries':[]}
def tx(u,cat,amt,day,note='',priv=False,kind='expense'):
    db['transactions'].append({'id':str(uuid.uuid4()),'household_id':HH,'user_id':u,'is_private':priv,'kind':kind,'amount':amt,'category':cat,'note':note,'occurred_on':day.isoformat(),'created_at':day.isoformat()+'T10:00:00Z'})
def seed():
    for back in (0,1,2):
        f=T.replace(day=1)
        for _ in range(back): f=(f-D.timedelta(days=1)).replace(day=1)
        last=T.day if back==0 else 28
        tx(A,'salary',11800,f,'משכורת אייל',kind='income'); tx(B,'salary',9200,f,'משכורת נועה',kind='income'); tx(A,'housing',4600,f,'שכירות')
        for d in range(2,last+1):
            if random.random()<.8:
                c,n,lo,hi=random.choice([('groceries','',60,520),('eatout','המבורגר',50,240),('car','דלק',180,340),('fun','',60,260),('shopping','',90,500),('bills','חשמל',150,420)])
                tx(random.choice([A,B]),c,round(random.uniform(lo,hi),2),f.replace(day=d),n)
    tx(A,'gifts',320,T,'הפתעה לנועה',True)
    db['budgets']+=[{'id':str(uuid.uuid4()),'household_id':HH,'owner_id':None,'category':c,'amount':a} for c,a in (('total',13500),('groceries',2600),('eatout',700))]
    g=str(uuid.uuid4()); db['goals'].append({'id':g,'household_id':HH,'owner_id':None,'name':'הפיליפינים','kind':'goal','target':18000,'target_date':f'{T.year+1}-04-10','created_at':'1'})
    db['goal_entries']+=[{'id':str(uuid.uuid4()),'goal_id':g,'user_id':A,'amount':6500,'occurred_on':T.isoformat(),'created_at':'1'}]
def tok(u):
    e=lambda o:base64.urlsafe_b64encode(json.dumps(o).encode()).decode().rstrip('=')
    return e({'alg':'HS256','typ':'JWT'})+'.'+e({'sub':u,'role':'authenticated','exp':int(time.time())+3600})+'.x'
calls=[]
def handle(route):
    r=route.request; u=urlparse(r.url); q=parse_qs(u.query); cors={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'}
    def out(s,b=None): route.fulfill(status=s,headers={**cors,'content-type':'application/json'},body='' if b is None else json.dumps(b))
    if r.method=='OPTIONS': return out(200,{})
    if u.path.endswith('/register'): calls.append(r.post_data_json); return out(403,{'error':'bad_invite'}) if r.post_data_json['code']!='GOOD' else out(200,{'ok':True})
    if u.path.endswith('/token'):
        j=r.post_data_json; who=A if j['email'].startswith('a') else B
        if j['password']!='password1': return out(400,{'code':'invalid_credentials','error_code':'invalid_credentials','msg':'Invalid'})
        return out(200,{'access_token':tok(who),'token_type':'bearer','expires_in':3600,'expires_at':int(time.time())+3600,'refresh_token':'r','user':{'id':who,'email':j['email'],'aud':'authenticated','app_metadata':{},'user_metadata':{},'created_at':'2026-01-01'}})
    if '/auth/' in u.path: return out(204)
    if u.path.endswith('/rpc/create_invite'): return out(200,'ABCDEFGHJKMN')
    t=u.path.split('/')[-1]; a=r.headers.get('authorization','').split('.')[1]; who=json.loads(base64.urlsafe_b64decode(a+'=='))['sub']
    vis=lambda x: (not x.get('is_private') or x['user_id']==who) and x.get('owner_id') in (None,who)
    hit=[x for x in db[t] if vis(x) and all(str(x.get(k))==v[0][3:] for k,v in q.items() if v[0].startswith('eq.'))]
    if r.method=='GET':
        o=int(q.get('offset',['0'])[0]); return out(200,hit[o:o+1000])
    if r.method=='POST': x={'id':str(uuid.uuid4()),'created_at':D.datetime.now().isoformat(),'owner_id':None,**r.post_data_json}; db[t].append(x); return out(201)
    if r.method=='PATCH':
        for x in hit: x.update(r.post_data_json)
        return out(200,[{'id':x.get('id')} for x in hit])
    if r.method=='DELETE':
        for x in hit: db[t].remove(x)
        return out(204)
seed(); errs=[]
with sync_playwright() as p:
    b=p.chromium.launch()
    def phone(w=390,h=844):
        c=b.new_context(viewport={'width':w,'height':h},device_scale_factor=2,locale='he-IL',has_touch=True); c.route('**/*.supabase.co/**',handle)
        g=c.new_page(); g.on('pageerror',lambda e:errs.append(str(e))); g.on('console',lambda m:errs.append(m.text) if m.type=='error' and 'WebSocket' not in m.text and 'status of 40' not in m.text else None); return c,g
    def shot(g,n,full=False): g.wait_for_timeout(350); g.screenshot(path=f'test/{n}.png',full_page=full)
    def login(g,e):
        g.fill('[name=email]',e); g.fill('[name=password]','password1'); g.click('form .primary'); g.wait_for_selector('.coin-text .big')
    ca,a=phone(); a.goto('http://127.0.0.1:8123/'); a.wait_for_selector('form'); shot(a,'auth')
    a.fill('[name=email]','a@x.co'); a.fill('[name=password]','nope'); a.click('form .primary'); a.wait_for_selector('.err'); print('err:',a.inner_text('.err'))
    login(a,'a@x.co'); shot(a,'home',True)
    cb,g=phone(375,667); g.goto('http://127.0.0.1:8123/#invite=GOOD'); g.wait_for_selector('[name=code]'); assert g.input_value('[name=code]')=='GOOD'
    g.fill('[name=name]','נועה'); login(g,'b@x.co'); shot(g,'home_b')
    before=len(db['transactions'])
    g.click('.add'); g.wait_for_selector('.pad'); 
    for k in '45': g.click(f'.pad button:text-is("{k}")')
    g.click('.cat-grid button:has-text("סופר")'); g.fill('.note','חלב ולחם'); shot(g,'add_b'); g.click('.actions .primary'); g.wait_for_timeout(300)
    assert len(db['transactions'])==before+1 and db['transactions'][-1]['amount']==45 and db['transactions'][-1]['user_id']==B
    a.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); a.wait_for_selector('.toast'); print('toast A:',a.inner_text('.toast')); shot(a,'toast')
    # private stays private
    g.click('.tabs button:has-text("תנועות")'); assert 'הפתעה' not in g.inner_text('main'); a.click('.tabs button:has-text("תנועות")'); assert 'הפתעה' in a.inner_text('main'); shot(a,'list')
    # edit + delete
    a.click('.txs button:has-text("חלב ולחם")'); a.wait_for_selector('.pad'); shot(a,'edit'); a.click('.erase'); a.click('.actions .primary'); a.wait_for_timeout(300); assert db['transactions'][-1]['amount']==4
    a.click('.txs button:has-text("חלב ולחם")'); a.click('.danger'); a.click('.danger'); a.wait_for_timeout(300); assert len(db['transactions'])==before
    # offline
    cb.set_offline(True); cb.unroute('**/*.supabase.co/**'); g.click('.add'); g.click('.pad button:text-is("9")'); g.click('.cat-grid button:has-text("מתנות")'); g.click('.actions .primary'); g.wait_for_timeout(2500); shot(g,'offline')
    assert 'ממתין' in g.inner_text('main'),'no pending'; assert len(db['transactions'])==before
    cb.route('**/*.supabase.co/**',handle); cb.set_offline(False); g.wait_for_timeout(1500); assert len(db['transactions'])==before+1,'not flushed'; assert 'ממתין' not in g.inner_text('main')
    a.click('.tabs button:has-text("תוכנית")'); shot(a,'plan',True)
    a.click('text=להוסיף תקרה לקטגוריה'); a.wait_for_selector('.cat-grid'); a.click('.cat-grid button:has-text("בילויים")'); a.fill('.field input','600'); shot(a,'budget'); a.click('.actions .primary'); a.wait_for_timeout(400); assert len(db['budgets'])==4
    a.click('text=לעדכן חיסכון'); a.fill('.field input','500'); a.click('.actions .primary'); a.wait_for_timeout(400); assert db['goal_entries'][-1]['amount']==500
    a.click('.tabs button:has-text("מדריך")'); shot(a,'guide',True); a.click('.lessons button >> nth=2'); shot(a,'lesson'); a.click('.sheet .icon-btn')
    a.click('text=אין לנו חובות יקרים'); a.wait_for_timeout(300); a.click('text=לפתוח יעד'); shot(a,'goal'); a.click('.actions .primary'); a.wait_for_timeout(400); assert db['goals'][-1]['kind']=='emergency'; print('cushion',db['goals'][-1]['target'])
    a.click('.top .icon-btn'); shot(a,'settings'); a.click('.sheet .icon-btn')
    a.click('.tabs button:has-text("בית")'); s=a.locator('.coin svg').bounding_box(); import math
    an=(4.5)*2*math.pi/31; a.mouse.click(s['x']+s['width']/2+math.sin(an)*130/360*s['width'],s['y']+s['height']/2-math.cos(an)*130/360*s['width']); shot(a,'day')
    for w in (320,390):
        a.set_viewport_size({'width':w,'height':700})
        for t in ('בית','תנועות','תוכנית','מדריך'):
            a.click(f'.tabs button:has-text("{t}")'); a.wait_for_timeout(100)
            o=a.evaluate("document.documentElement.scrollWidth-innerWidth"); 
            if o>0: print('overflow',w,t,o)
    a.set_viewport_size({'width':320,'height':568}); a.click('.add'); shot(a,'add320'); print('add320 fits', a.evaluate("[document.querySelector('.sheet').scrollHeight,document.querySelector('.sheet').clientHeight,document.querySelector('.sheet').scrollWidth-document.querySelector('.sheet').clientWidth]"))
    for x in db['budgets']:
        if x['category']=='total': x['amount']=128000
    a.click('.sheet .icon-btn'); a.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); a.click('.tabs button:has-text("בית")'); a.wait_for_timeout(3500); shot(a,'wide')
    print('big widths', a.evaluate("[document.querySelector('.big').getBoundingClientRect().width, document.querySelector('.coin').getBoundingClientRect().width*.577, ...[...document.querySelectorAll('.flow div')].map(e=>e.scrollWidth-e.clientWidth)]"))
    # every phone size, with real iPhone safe areas: nothing in the sheet may be covered or cut
    J='''()=>{const bad=[];const vis=e=>{const r=e.getBoundingClientRect();for(const [x,y] of [[r.left+r.width/2,r.top+3],[r.left+r.width/2,r.bottom-3]]){const h=document.elementFromPoint(x,y);if(!h||!(e===h||e.contains(h)))return false}return r.bottom<=innerHeight};
      for(const e of document.querySelectorAll('.entry .pad button,.entry .actions button,.entry .when > *,.entry .erase,.entry .seg button,.entry .sheet-head button'))if(!vis(e))bad.push(e.getAttribute('aria-label')||e.textContent);
      const g=document.querySelector('.entry .cat-grid');return {bad,gridCut:g.scrollHeight-g.clientHeight,side:document.querySelector('.sheet').scrollWidth-document.querySelector('.sheet').clientWidth,amt:document.querySelector('.amount').scrollWidth-document.querySelector('.amount').clientWidth}}'''
    cdp=ca.new_cdp_session(a)
    if a.locator('.sheet').count(): a.click('.sheet .icon-btn')
    for w,h,top,bot in ((320,568,20,0),(375,667,20,0),(375,812,50,34),(390,844,47,34),(393,852,59,34),(395,859,59,34),(402,874,62,34),(430,932,59,34),(440,956,62,34),(360,740,24,0),(390,664,0,0)):
        a.set_viewport_size({'width':w,'height':h}); cdp.send('Emulation.setSafeAreaInsetsOverride',{'insets':{'top':top,'bottom':bot}})
        a.click('.add'); a.wait_for_selector('.pad')
        for k in '5111111': a.click(f'.pad button:text-is("{k}")')
        a.click('.pad button:text-is(".")'); a.click('.pad button:text-is("5")'); a.click('.pad button:text-is("0")'); a.wait_for_timeout(300)
        print(w,h,a.evaluate(J))
        if (w,h) in ((395,859),(375,667),(320,568)): shot(a,f'fix{w}')
        a.click('.pad button[aria-label="מחיקת ספרה"]'); assert a.inner_text('.amount').replace('\n','').endswith('.5'), a.inner_text('.amount')
        e=a.locator('.erase').bounding_box(); a.mouse.move(e['x']+20,e['y']+20); a.mouse.down(); a.wait_for_timeout(1400); a.mouse.up(); assert a.locator('.erase').count()==0,'hold'
        a.click('.sheet .icon-btn')
        for sh in ('settings',):
            a.click('.top .icon-btn'); a.wait_for_timeout(260); r=a.evaluate("document.querySelector('.sheet').getBoundingClientRect().top"); assert r>=top,(w,h,r); a.click('.sheet .icon-btn')
print('errors',errs)
