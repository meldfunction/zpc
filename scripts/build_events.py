#!/usr/bin/env python3
"""Builds events.html from data/events.json, using about.html's head and foot.
   python3 scripts/build_events.py   (run from the repo root, after postprocess_site.py)"""
import json,re,html,datetime,urllib.parse
e=html.escape
D=json.load(open('data/events.json')); ev=sorted(D['events'],key=lambda x:(x['start'],x['name']))
M=['January','February','March','April','May','June','July','August','September','October','November','December']
def d(s): return datetime.date.fromisoformat(s)
def when(x):
    a,b=d(x['start']),d(x['end'])
    if a==b: return f'{M[a.month-1]} {a.day}, {a.year}'
    if a.month==b.month: return f'{M[a.month-1]} {a.day} to {b.day}, {a.year}'
    return f'{M[a.month-1]} {a.day} to {M[b.month-1]} {b.day}, {a.year}'
def item(x):
    note=f'<br><span class="small">{e(x["note"])}</span>' if x.get('note') else ''
    return f'<li class="evt"><strong>{e(x["name"])}</strong> <span class="chip">{e(when(x))}</span><br>{e(x["city"])}, {e(x["region"])}. <a href="{e(x["url"])}" rel="noopener">Event site</a>{note}</li>'
a=open('about.html').read(); head=a[:a.index('<main')]; foot=a[a.index('</main>')+7:]
head=re.sub(r'<title>.*?</title>','<title>Events: Zen Privacy Collective</title>',head,count=1,flags=re.S)
head=re.sub(r'<meta name="description" content="[^"]*">','<meta name="description" content="Security and privacy events near you, from BSides to DEF CON, across the US, Canada and Europe. Run by other people, listed so people can find them.">',head,count=1)
head=re.sub(r'<link rel="canonical" href="[^"]*">','<link rel="canonical" href="https://zenprivacycollective.org/events">',head)
sub=urllib.parse.quote('Event for the calendar'); body=urllib.parse.quote('Event name:\nDates:\nCity and state or country:\nWebsite:\n')
import calendar
today=datetime.date.today(); first=today.replace(day=1)
def addm(dt,k):
    m=dt.month-1+k; return datetime.date(dt.year+m//12,m%12+1,1)
COL=['lamp','rose','sky','leaf','violet']
def month_card(dt):
    y,m=dt.year,dt.month; last=calendar.monthrange(y,m)[1]; items=[]
    for x in ev:
        a_,b_=d(x['start']),d(x['end'])
        if b_<datetime.date(y,m,1) or a_>datetime.date(y,m,last): continue
        items.append((max(a_,datetime.date(y,m,1)).day,min(b_,datetime.date(y,m,last)).day,x))
    col={}
    for i,(s_,e_,x) in enumerate(items):
        for dd in range(s_,e_+1): col[dd]=(COL[i%5],x)
    cal=calendar.Calendar(firstweekday=6); rows=''
    for wk in cal.monthdayscalendar(y,m):
        rows+='<tr>'+''.join('<td></td>' if dd==0 else (f'<td class="ev {col[dd][0]}" title="{e(col[dd][1]["name"])}, {e(col[dd][1]["city"])}">{dd}</td>' if dd in col else f'<td>{dd}</td>') for dd in wk)+'</tr>'
    names=''.join(f'<li><span class="dn">{s_}{"" if e_==s_ else "&ndash;"+str(e_)}</span> <a href="{e(x["url"])}" rel="noopener" title="{e(x["city"])}, {e(x["region"])}">{e(x["name"])}</a></li>' for s_,e_,x in items)
    names=f'<ul class="mnames">{names}</ul>' if items else '<p class="small mnone">Nothing listed.</p>'
    return f'<section class="mcard" aria-label="{M[m-1]} {y}"><h3>{M[m-1]} <span>{y}</span></h3><table class="mo"><thead><tr>'+''.join(f'<th scope="col">{c}</th>' for c in 'SMTWTFS')+f'</tr></thead><tbody>{rows}</tbody></table>{names}</section>'
months=''.join(month_card(addm(first,k)) for k in range(12))
n=len(ev)
main=f'''<main id="content" data-pager="off" data-view="scroll">
<p class="eyebrow">Events</p>
<h1>Where the people who do this gather.</h1>
<p class="lede">Security and privacy events across the US, Canada and Europe, run by other people. Many are small, local and open to beginners. Go, listen, ask a question.</p>
<div class="actions"><a class="btn" href="#calendar">See the calendar</a><a class="btn alt" href="#more">Suggest an event</a><a class="btn alt" href="curriculum.html">See our classes</a></div>
<p class="small">{n} events, last gathered {e(M[d(D["checked"]).month-1])} {d(D["checked"]).day}, {d(D["checked"]).year}. We took the dates from public calendars, not from each event's own page, and dates change. <strong>Check the event's own site before you plan.</strong> A link here is not a partnership, and we do not run these events.</p>

<h2 id="calendar">The next twelve months</h2>
<div class="cal">{months}</div>
<p class="small">Colored days are event days. Names link to each event's own site. Many are BSides, community-run security conferences of one or two days, often cheap, and most welcome people who are just curious. DEF CON, every August in Las Vegas, is the biggest, and it can be a lot for a first visit. Curious about the AI side first? See <a href="ai.html#safety">our page on AI safety, the field</a>.</p>

<h2 id="more">Missing one, or want us there?</h2>
<p>Know an event we should list? Tell us the name, dates, place and website, and a person will check it. The button opens an email draft for you to read and send.</p>
<p>We do not run events like these yet. Our own classes are on the <a href="curriculum.html">curriculum</a>, and dates are posted when enough people ask. Interested in speaking at or helping with an event? <a href="volunteer.html">Volunteer</a>.</p>
<div class="actions"><a class="btn" href="mailto:hello@zenprivacycollective.org?subject={sub}&amp;body={body}">Suggest an event</a><a class="btn alt" href="curriculum.html">See our classes</a><a class="btn alt" href="ai.html">AI, three ways in</a></div>
</main>'''
open('events.html','w').write(head+main+foot); print('events.html',n,'events')
