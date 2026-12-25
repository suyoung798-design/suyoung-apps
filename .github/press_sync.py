"""Sync public bylines only. Preserve archived cards when the listing paginates."""
import subprocess, re, html, datetime
from pathlib import Path
from urllib.request import Request, urlopen

URL = 'https://www.aiedutoday.kr/ko-kr/reporters/40'
START, END = '<!-- press:start -->', '<!-- press:end -->'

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
        result[int(m[1])] = (datetime.date(*map(int,date.groups())).isoformat(),title)
    if not result: raise ValueError('Empty listing')
    return result

def update(page, items):
    before,old = page.split(START)
    old,after = old.split(END)
    for key,date,title in re.findall(r'data-press="(\d+)" data-date="([\d-]+)" data-title="([^"]*)"',old):
        items.setdefault(int(key),(date,html.unescape(title)))
    cards = []
    for key in sorted(items,key=lambda k:(items[k][0],k),reverse=True):
        date,title = items[key]
        title = html.escape(title)
        cards.append(f'''<a class="press-item" data-press="{key}" data-date="{date}" data-title="{title}" href="https://www.aiedutoday.kr/ko-kr/articles/{key}" target="_blank" rel="noopener noreferrer">
<span><small>AI교육투데이 · 김수영 기자　<time datetime="{date}">{date.replace('-','.')}</time></small><strong>{title}</strong></span>
<span class="press-link">기사 원문 보기 ↗</span></a>''')
    body = '\n'.join(cards[:3])
    if len(cards)>3:
        body += f'\n<details><summary>기사 더보기 ({len(cards)-3})</summary>'+'\n'.join(cards[3:])+'</details>'
    return before+START+'\n'+body+'\n'+END+after

if __name__ == '__main__':
    import sys
    for url in (URL, URL+'?page=1',URL.replace('www.',''), URL+'/'):
        try:
            raw = subprocess.check_output(['curl','-fsSL','--compressed','--max-time','35','-w','%{stderr}HTTP %{http_code} %{content_type} %{size_download} %{url_effective}\\n','-H','Accept-Language: ko-KR,ko;q=0.9','-A','Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',url]).decode('utf8')
            items = articles(raw)
            break
        except (ValueError,subprocess.CalledProcessError) as error:
            print(error,file=sys.stderr)
    else: raise RuntimeError('No valid reporter listing')
    path = Path('homepage/index.html')
    page = path.read_text(encoding='utf8')
    new = update(page,items)
    print('Reporter articles on listing:',len(items),'Changed:',new!=page)
    if new!=page: path.write_text(new,encoding='utf8')
