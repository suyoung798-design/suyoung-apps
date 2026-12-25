"""Update only the two existing lists. Use public Naver titles and excerpts."""
import re, html, datetime as dt, email.utils, os, time
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.parse import urlsplit
import xml.etree.ElementTree as ET

FEED = 'https://rss.blog.naver.com/crazyksy.xml'
KST = dt.timezone(dt.timedelta(hours=9))
PAGE = Path('homepage/index.html')
LIST = re.compile(r'<ol class="lecture-list lecture-list-(main|extra)"[^>]*>(.*?)</ol>',re.S)
ROW = re.compile(r'<li class="lecture-row">.*?</li>',re.S)
def read_feed():
    for attempt in range(3):
        try:
            with urlopen(Request(FEED,headers={'User-Agent':'Mozilla/5.0 (compatible; SuyoungLectureFeed/1.0)'}),timeout=25) as r:
                raw=r.read(5000000)
            if b'<!ENTITY' in raw: raise ValueError('Unexpected XML')
            items=ET.fromstring(raw).findall('channel/item')
            if not items: raise ValueError('No RSS items')
            return items
        except Exception:
            if attempt==2: raise
            time.sleep(6)

def clean(text):
    return ' '.join(re.sub(r'<[^>]*>', ' ',html.unescape(text or '')).split())
def render(item,num,date):
    title=clean(item.findtext('title'))
    if not title: raise ValueError('Empty title')
    raw=re.sub(r'(?i)<(?:br\s*/?|/p|/div)>','\n',item.findtext('description') or '')
    # Brackets survive Naver RSS feeds that flatten paragraph breaks.
    pattern=r'(?:\[\s*(?:교육|강의|수강)\s*대상\s*[:：]\s*([^\]\n<>]{1,65})\s*\]|(?:^|\n)\s*(?:교육|강의|수강)\s*대상\s*[:：]\s*([^\n<>\[\]]{1,65})(?=\n|$))'
    raw=re.sub(r'<[^>]+>','',raw)
    match=re.search(pattern,raw)
    target=clean(match[1] or match[2]) if match else ''
    if re.search(r'[@#]|https?://|\d{3}[- ]?\d{3,4}[- ]?\d{4}|…|\.\.\.|입니다|날짜|교육 시간',target):
        target=''
    audience=f'<span class="lecture-audience">교육 대상 · {html.escape(target)}</span>' if target else ''
    desc=clean(raw[:match.start()]+' '+raw[match.end():] if match else raw)
    sentences=re.split(r'(?<=[.!?])\s+',desc)
    best=next((v for v in sentences if len(v)>15 and '안녕하세요' not in v and re.search('진행했|진행하였|실습했|후기입니다|만들었|만들어 보|대상으로',v)), '')
    if len(best)>108: best=best[:105].rsplit(' ',1)[0]+'…'
    m=re.search(r'(?:(20\d\d)년\s*)?(\d{1,2})월\s*(\d{1,2})일(?!간)',best)
    label=date.strftime('게시 %Y.%m.%d')
    if m:
        try:
            day=dt.date(int(m[1] or date.year),int(m[2]),int(m[3]))
            if 0<=(date.date()-day).days<180: label=day.strftime('%Y.%m.%d')
        except ValueError: pass
    badge=next((v for k,v in [('소상공인|상인회','소상공인'),('교원|교사|고등학교|초등학교','교원·학교'),('평생학습|시민교수|인문아카데미','평생교육'),('강사 양성|강사 교육','강사 양성'),('공무원|공공기관','공공기관')] if re.search(k,title+' '+best)),'AI 교육 현장')
    summary=f'<span class="lecture-desc">{html.escape(best)}</span>' if best else ''
    return f"""<li class="lecture-row">
<a class="lecture-row-link" href="https://blog.naver.com/crazyksy/{num}" target="_blank" rel="noopener noreferrer">
<span class="lecture-date">{label}</span><span class="lecture-badge">{badge}</span>
<span class="lecture-body"><strong class="lecture-title">{html.escape(title)}</strong>{audience}{summary}</span>
<span class="lecture-more">후기 보기 <span class="lecture-arrow" aria-hidden="true">↗</span></span></a></li>"""

def update(src,items):
    lists=list(LIST.finditer(src))
    if [m[1] for m in lists]!=['main','extra']: raise ValueError('Unexpected layout')
    old=[row for m in lists for row in ROW.findall(m[2])]
    if len(old)<10 or any(ROW.sub('',m[2]).strip() for m in lists): raise ValueError('Unexpected rows')
    seen={re.search(r'crazyksy/(\d+)',row)[1] for row in old}
    new=[]
    for x in items:
        if clean(x.findtext('category'))!='AI 교육 현장': continue
        link=urlsplit(x.findtext('link',''))
        m=re.fullmatch(r'/crazyksy/(\d+)/?',link.path)
        if not m or link.hostname not in ('blog.naver.com','m.blog.naver.com'):raise ValueError('Unknown post URL')
        if m[1] in seen:continue
        when=email.utils.parsedate_to_datetime(x.findtext('pubDate')).astimezone(KST)
        if when.date()<dt.date(2026,12,20):continue
        title=clean(x.findtext('title'))
        if re.search('수강생 모집|수강 신청|참가자 모집|강의 예고|개강 안내',title):continue
        new.append((when,m[1],render(x,m[1],when)))
        seen.add(m[1])
    if not new:return src,0
    rows=[v[2] for v in sorted(new,reverse=True)]+old
    for m,group in reversed(list(zip(lists,[rows[:10],rows[10:]]))):
        src=src[:m.start(2)]+'\n'+'\n'.join(group)+'\n'+src[m.end(2):]
    if [len(ROW.findall(m[2])) for m in LIST.finditer(src)]!=[10,len(rows)-10]:raise ValueError('Validation failed')
    return src,len(new)
if __name__=='__main__':
    src=PAGE.read_text()
    items=read_feed()
    result,count=update(src,items)
    if count: PAGE.write_text(result)
    msg=f'네이버 RSS {len(items)}건 확인 · 신규 강의 후기 {count}건 · 기본 10건 · 더보기 {len(ROW.findall(result))-10}건'
    print(msg)
    if os.getenv('GITHUB_STEP_SUMMARY'):
        with open(os.environ['GITHUB_STEP_SUMMARY'],'a') as f:print(msg,file=f)
