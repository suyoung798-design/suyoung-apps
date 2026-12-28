"""Sync public bylines only. Preserve archived cards when the listing paginates."""
import subprocess, re, html, datetime
from pathlib import Path
from urllib.request import Request, urlopen

URL = 'https://www.aiedutoday.kr/ko-kr/reporters/40'
START, END = '<!-- press:start -->', '<!-- press:end -->'

def thumbnail(block):
    match = re.search(r"""background-image\s*:\s*url\(\s*['"]?([^'")\s]+)""", html.unescape(block), re.I)
    if not match:
        match = re.search(r"""<img\b[^>]*\bsrc=['"]([^'"]+)""", html.unescape(block), re.I)
    if match and match[1].startswith(('https://cdn.www.aiedutoday.kr/', 'https://www.aiedutoday.kr/')):
        return match[1]
    return ''

def articles(raw):
    if not ('suyoung798@gmail.com' in raw and '김수영' in raw):
        raise ValueError('Unexpected reporter: '+str(len(raw))+str(re.findall('<title>(.*?)</title>',raw)[:1])[:130])
    result = {}
    for block in re.findall(r'<article\b[^>]*class="article-card"[^>]*>(.*?)</article>',raw,re.S):
        m = re.search(r'<h3[^>]*>\s*<a[^>]*href="(?:https://www.aiedutoday.kr)?/ko-kr/articles/(\d+)"[^>]*>(.*?)</a>',block,re.S)
        date = re.search(r'(\d{4})년\s*(\d+)월\s*(\d+)일',block)
        if not m or not date:
            raise ValueError('Article markup changed')
        title = ' '.join(html.unescape(re.sub('<[^>]+>','',m[2])).split())
        if not title: raise ValueError('Missing title')
        result[int(m[1])] = (datetime.date(*map(int,date.groups())).isoformat(),title,thumbnail(block))
    if not result: raise ValueError('Empty listing')
    return result

def update(page, items):
    before,old = page.split(START)
    old,after = old.split(END)
    saved = {int(k):html.unescape(v) for k,v in re.findall(r'data-press="(\d+)"[^>]* data-image="([^"]+)"',old)}
    for key,date,title in re.findall(r'data-press="(\d+)" data-date="([\d-]+)" data-title="([^"]*)"',old):
        items.setdefault(int(key),(date,html.unescape(title), ""))
    cards = []
    for key in sorted(items,key=lambda k:(items[k][0],k),reverse=True):
        date,title,image = items[key]
        # Keep the original Gwangju lecture photo for article 12.
        image = '' if key == 12 else image or saved.get(key, '')
        attr = f' data-image="{html.escape(image)}"' if image else ''
        title = html.escape(title)
        cards.append(f'''<a class="press-item" data-press="{key}" data-date="{date}" data-title="{title}"{attr} href="https://www.aiedutoday.kr/ko-kr/articles/{key}" target="_blank" rel="noopener noreferrer">
<span><small>AI교육투데이 · 김수영 기자　<time datetime="{date}">{date.replace('-','.')}</time></small><strong>{title}</strong></span>
<span class="press-link">기사 원문 보기 ↗</span></a>''')
    body = '\n'.join(cards[:3])
    if len(cards)>3:
        body += f'\n<details><summary>기사 더보기 ({len(cards)-3})</summary>'+'\n'.join(cards[3:])+'</details>'
    return before+START+'\n'+body+'\n'+END+after

if __name__ == '__main__':
    import shutil
    chrome = shutil.which('google-chrome') or shutil.which('chromium')
    if chrome:
        raw = subprocess.check_output([chrome,'--headless','--disable-gpu','--virtual-time-budget=15000','--dump-dom',URL], timeout=70).decode('utf8')
    else:
        with urlopen(Request(URL,headers={'User-Agent':'KimSuyoungHomepage/1.0'}),timeout=30) as response:
            raw = response.read().decode('utf8')
    items = articles(raw)
    path = Path('homepage/index.html')
    page = path.read_text(encoding='utf8')
    new = update(page,items)
    print('Reporter articles on listing:',len(items),'Changed:',new!=page)
    if new!=page: path.write_text(new,encoding='utf8')
