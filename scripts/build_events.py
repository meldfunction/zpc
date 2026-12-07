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
def block(areas): return '<ul class="events">'+''.join(item(x) for x in ev if x['area'] in areas)+'</ul>'
a=open('about.html').read(); head=a[:a.index('<main')]; foot=a[a.index('</main>')+7:]
head=re.sub(r'<title>.*?</title>','<title>Events: Zen Privacy Collective</title>',head,count=1,flags=re.S)
head=re.sub(r'<meta name="description" content="[^"]*">','<meta name="description" content="Security and privacy events near you, from BSides to DEF CON, across the US, Canada and Europe. Run by other people, listed so neighbors can find them.">',head,count=1)
head=re.sub(r'<link rel="canonical" href="[^"]*">','<link rel="canonical" href="https://zenprivacycollective.org/events">',head)
sub=urllib.parse.quote('Event for the calendar'); body=urllib.parse.quote('Event name:\nDates:\nCity and state or country:\nWebsite:\n')
n=len(ev)
main=f'''<main id="content" data-pager="off" data-view="scroll">
<p class="eyebrow">Events</p>
<h1>Where the people who do this gather.</h1>
<p class="lede">Security and privacy events across the US, Canada and Europe, run by other people. Many are small, local and open to beginners. Go, listen, ask a question.</p>
<div class="actions"><a class="btn" href="#us">US and Canada</a><a class="btn alt" href="#europe">Europe</a><a class="btn alt" href="#big">DEF CON</a></div>
<p class="small">{n} events, last gathered {e(M[d(D["checked"]).month-1])} {d(D["checked"]).day}, {d(D["checked"]).year}. We took the dates from public calendars, not from each event's own page, and dates change. <strong>Check the event's own site before you plan.</strong> A link here is not a partnership, and we do not run these events.</p>

<h2 id="us">US and Canada</h2>
<p>BSides events are community-run security conferences, usually one or two days and often cheap. Most welcome people who are just curious.</p>
{block(["us","ca"])}

<h2 id="europe">Europe</h2>
<p>The same community-run events, across Europe. Some talks are in the local language, so check the schedule.</p>
{block(["eu"])}

<h2 id="big">DEF CON</h2>
<p>The biggest security gathering in the world, held every August in Las Vegas. It has dozens of "villages" you can walk between, including the AI Village, which runs public tests of chatbots. It is crowded and loud, and a day pass can be a lot for a first visit. A BSides is a gentler start.</p>
{block(["big"])}
<p>Curious about the AI side first? See <a href="ai.html#safety">our page on AI safety, the field</a>.</p>

<h2 id="more">Missing one, or want us there?</h2>
<p>Know an event we should list? Tell us the name, dates, place and website, and a person will check it. The button opens an email draft for you to read and send.</p>
<p>We do not run events like these yet. Our own classes are on the <a href="curriculum.html">curriculum</a>, and dates are posted when enough neighbors ask. Interested in speaking at or helping with an event? <a href="volunteer.html">Volunteer</a>.</p>
<div class="actions"><a class="btn" href="mailto:hello@zenprivacycollective.org?subject={sub}&amp;body={body}">Suggest an event</a><a class="btn alt" href="curriculum.html">See our classes</a><a class="btn alt" href="ai.html">AI, three ways in</a></div>
</main>'''
open('events.html','w').write(head+main+foot); print('events.html',n,'events')
