#!/usr/bin/env python3
"""Build index.html (the Home): the nine-beat Home with side rails on desktop.
Shell (header/footer) is taken from archive/home-v1.html; copy is Home's own. Run before postprocess/launch."""
import json,re,datetime,html
src=open('archive/home-v1.html').read()
src=src.replace('<meta name="robots" content="noindex, nofollow">\n','',1)
head=src[:src.index('<main')]
foot=src[src.index('</main>')+len('</main>'):]
foot=re.sub(r'<script>\s*/\* City check.*?</script>','',foot,count=1,flags=re.S)
head=re.sub(r'<title>.*?</title>','<title>Zen Privacy Collective: privacy, practiced together</title>',head,count=1,flags=re.S)
head=head.replace('everyday privacy through practice, philosophy and projects','privacy, practiced together')
if 'css/home2.css' not in head: head=head.replace('</head>','<link rel="stylesheet" href="css/home2.css">\n</head>',1)
# keep the near-me and add-city dialog scripts/markup from Home
m=src[src.index('<main'):src.index('</main>')]
dlg=re.search(r'<dialog id="addcity".*?</dialog>',m,re.S)
dlg=''  # near-me check and add-city dialog dropped with the city pages
mapsvg=re.search(r'<figure class="map">.*?</figure>',m,re.S).group(0)
d=json.load(open('data/events.json'))
today=datetime.date.today().isoformat()
ev=sorted([e for e in d['events'] if e['end']>=today],key=lambda e:e['start'])[:3]
def fmt(e):
    a=datetime.date.fromisoformat(e['start']); return a.strftime('%b ')+str(a.day)
evs=''.join(f'<li><b class="plate">{fmt(e)}</b><span><a href="{html.escape(e["url"])}" rel="noopener">{html.escape(e["name"])}</a><br><small>{html.escape(e["city"])}, {html.escape(e["region"])}</small></span></li>' for e in ev)
body=f'''<main id="content" data-pager="off" class="home2">
<div class="h2grid">
<nav class="h2rail" aria-label="On this page"><p class="h2k">On this page</p><ol>
<li><a href="#open">Opening</a></li><li><a href="#problem">The problem</a></li><li><a href="#door">Start here</a></li><li><a href="#class">A class</a></li>
<li><a href="#habits">Six habits</a></li><li><a href="#where">Where it goes</a></li>
<li><a href="#ask">Join in</a></li><li><a href="#more">Learn more</a></li></ol></nav>

<div class="h2main">
<section id="open" class="hero2">
<div class="hero2-text">
<h1>Privacy, practiced together.</h1>
<p class="lede">Privacy is a shared practice of attention. Technology sits between us and almost everything we do, so we practice noticing it together, in classes taught by paid neighbors. Pay what you can. A city opens when neighbors vote and funding lines up.</p>
<div class="actions"><a class="btn" href="your-city.html">Vote for your city</a></div>
<p class="founding"><b>We are just starting.</b> No class has run yet, so the neighbors who vote first help decide where we open.</p>
<p class="small"><span data-seat-count hidden></span></p>
<p class="small quiet"><a href="ask.html">Ask for a seat</a> &middot; <a href="learn.html#quiz">Take the quiz</a> &middot; <a href="donate.html">Give</a> &middot; <a href="volunteer.html">Volunteer</a> &middot; <a lang="es" href="es.html">En español</a></p>
</div>
<svg class="hero2-art" viewBox="0 0 420 320" role="img" aria-label="A row of five houses joined by one thin line, with a lamp lit over the middle one">
<line x1="30" y1="250" x2="390" y2="250" stroke="currentColor" stroke-width="2" opacity=".35"/>
<g stroke="currentColor" stroke-width="3" stroke-linejoin="round">
<g transform="translate(30 170)"><path d="M0 80V30L30 4l30 26v50z" fill="var(--z)" fill-opacity=".35"/><rect x="22" y="48" width="16" height="32" fill="none"/></g>
<g transform="translate(105 150)"><path d="M0 100V34L30 6l30 28v66z" fill="var(--z2)" fill-opacity=".35"/><rect x="22" y="62" width="16" height="38" fill="none"/></g>
<g transform="translate(180 120)"><path d="M0 130V40L30 8l30 32v90z" fill="var(--z)" fill-opacity=".55"/><rect x="22" y="92" width="16" height="38" fill="none"/></g>
<g transform="translate(255 150)"><path d="M0 100V34L30 6l30 28v66z" fill="var(--z2)" fill-opacity=".35"/><rect x="22" y="62" width="16" height="38" fill="none"/></g>
<g transform="translate(330 170)"><path d="M0 80V30L30 4l30 26v50z" fill="var(--z)" fill-opacity=".35"/><rect x="22" y="48" width="16" height="32" fill="none"/></g>
</g>
<circle cx="210" cy="80" r="26" fill="#F6BC3B" opacity=".9"/><circle cx="210" cy="80" r="42" fill="none" stroke="#F6BC3B" stroke-width="2" opacity=".5"/>
<path d="M60 250C90 285 330 285 360 250" fill="none" stroke="#F28CA8" stroke-width="3" stroke-linecap="round"/>
<path d="M30 250C70 300 350 300 390 250" fill="none" stroke="#8FC3E0" stroke-width="3" stroke-linecap="round" opacity=".8"/>
</svg>
</section>

<section id="problem"><h2>The problem</h2>
<p class="big">Your devices and accounts know more about you than you know about them. A whole economy runs on your data, and AI makes scams cheap and fast.</p>
<p>The help out there is either too technical to follow or too frightening to trust. Nobody is the villain. Nobody ever sat down beside you.</p>
<div class="stats">
<div class="stat s1"><b>81%</b><p>of U.S. adults are concerned about how companies use their data.</p><small>Pew Research Center, 2023</small></div>
<div class="stat s2"><b>73%</b><p>feel they have little or no control over the data companies collect.</p><small>Pew Research Center, 2023</small></div>
<div class="stat s3"><b>$21B</b><p>in internet-crime losses reported to the FBI in 2025, most of it fraud. People 60 and older reported about $7.7B.</p><small>FBI Internet Crime Complaint Center, 2025</small></div>
</div>
<p class="small quiet">These are reported figures, so the real numbers are higher. Sources: <a href="https://www.pewresearch.org/internet/2023/10/18/how-americans-view-data-privacy/" rel="noopener">Pew 2023</a> &middot; <a href="https://www.ic3.gov/AnnualReport/Reports/2025_IC3Report.pdf" rel="noopener">FBI IC3 2025 report</a></p></section>

<section id="door"><h2>Start with what is on your mind</h2>
<div class="tiles">
<a class="tile" href="curriculum.html"><b>Scams and fake voices</b><span>Spot them, and keep your family steady</span></a>
<a class="tile" href="curriculum.html"><b>My phone and accounts</b><span>See who can see what, and change it</span></a>
<a class="tile" href="curriculum.html#party"><b>My family or group</b><span>Throw a learning party together</span></a>
<a class="tile" href="consulting.html"><b>My organization</b><span>Help for co-ops, nonprofits and libraries</span></a>
</div></section>

<section id="class"><h2>A neighbor sits beside you</h2>
<p class="big">A teacher who lives in your city is paid to help you with your own phone and accounts, because teaching is work and know-how should pay its own neighbors. Pay what you can. $5 is the least anyone pays, and nobody is turned away.</p>
<ol class="steps">
<li><strong>Bring something real.</strong> A question, a worry, a device.</li>
<li><strong>Change one thing.</strong> The teacher shows you, and you do it yourself.</li>
<li><strong>Go home with it done.</strong> You know what changed, and why.</li>
</ol>
<h3>It keeps growing</h3>
<div class="path4">
<div><b>Learn</b><p>Fix something that has been bothering you.</p></div>
<div><b>Help</b><p>Show a friend or relative what you learned.</p></div>
<div><b>Teach</b><p>Train with us and lead sessions in your neighborhood, paid.</p></div>
<div><b>Work</b><p>Trained neighbors can take paid consulting for co-ops, nonprofits and libraries.</p></div>
</div>
<p class="small quiet">Teachers are hired when a city opens. None are hired yet. <a href="curriculum.html">See every class</a>.</p></section>

<section id="habits"><h2>Six habits</h2>
<p>We pay attention to our relationship with technology, and we tend it together. These six habits are how. Each class turns one into a small step you do yourself. They start from calm, not fear. We promise attention and never promise safety.</p>
<ul class="habits">
<li><b>Notice</b><span>Look at your digital life like you look at your home.</span></li>
<li><b>Choose</b><span>Decide on purpose. A clicked "accept" is a choice you did not make.</span></li>
<li><b>Keep less</b><span>Fewer accounts, apps and data.</span></li>
<li><b>Tend it together</b><span>A group agreement, a shared vault, a person to call.</span></li>
<li><b>Match the care to the need</b><span>Turn the dial up for a real risk, and back down.</span></li>
<li><b>Pass it on</b><span>Show one other person how you did it.</span></li>
</ul>
<p><a href="principles.html">Read the six principles</a>.</p></section>

<section id="where"><h2>Where it goes</h2>
<p>A city of neighbors who look after each other's privacy, across languages and neighborhoods. Each city is run by its own neighbors. Every pin is a city collecting votes.</p>
<iframe class="homemap" src="map.html?embed=1" title="Map of the cities collecting votes and groups already working on privacy" loading="lazy"></iframe>
<p class="small"><a href="map.html">Open the full map</a>: search groups near you.</p>
<ol class="timeline">
<li style="--tc:#F28CA8"><b class="plate">Vote</b><p>Neighbors say which city they want. <a href="your-city.html">Cast a vote</a>.</p></li>
<li style="--tc:#F6BC3B"><b class="plate">Fund</b><p>Gifts cover the room, the teacher and the interpreter. <a href="donate.html">Give</a>.</p></li>
<li style="--tc:#8FC3E0"><b class="plate">Open</b><p>A local lead and a partner room say yes, and we post the dates here first.</p></li>
</ol></section>

<section id="ask" class="next cta"><h2>Join in</h2>
<p>You do not need to know anything technical. Pick one way in.</p>
<div class="actions"><a class="btn" href="your-city.html">Vote for a city</a><a class="btn alt" href="donate.html">Fund a city</a><a class="btn alt" href="partners.html#room">Offer a room</a></div>
<p class="small">Votes decide where we open first, and gifts help decide when.</p>
<p class="small"><b>When you vote:</b> we save your name and how to reach you, count your vote for your city, and write when it moves. Nothing is charged. We keep little of yours.</p>
<p class="small">Run a library, co-op or community space? <a href="partners.html">See what we ask of a room, and what we bring</a>. Run a company or tool? <a href="partners.html#tech">Partner with us</a>. A night in a city costs about $1,560, and gifts cover what seats do not. Gifts go through ISI. <a href="funders.html">See how gifts are used</a>.</p></section>

<section id="more"><h2>Learn more</h2>
<div class="tiles">
<a class="tile" href="principles.html"><b>Six principles</b><span>How to think about technology</span></a>
<a class="tile" href="curriculum.html"><b>Every class</b><span>From beginner to advanced</span></a>
<a class="tile" href="learn.html#quiz"><b>The quiz</b><span>Five minutes, no sign-up</span></a>
<a class="tile" href="tech-confessional.html"><b>Tech Confessional</b><span>Share a story, live</span></a>
</div></section>

<section id="close" class="closer"><p class="big">Privacy is a team habit. Come learn it beside your neighbors.</p>
<div class="actions"><a class="btn" href="your-city.html">Vote for your city</a><a class="btn alt" href="volunteer.html">Help us open one</a><a class="btn alt" href="about.html">About us</a></div></section>
</div>

<aside class="h2side" aria-label="Also happening">
<section class="side s-ev"><h2>In the field</h2><p class="small">Security events near us, from other groups. Not ours yet.</p><ul class="evl">{evs}</ul><p class="small"><a href="events.html">All events</a></p></section>
<section class="side s-conf"><h2>Tech Confessional</h2><p>Tell a story about your life with technology. Live, with other people. Nothing is recorded or kept.</p><p><a class="btn" href="tech-confessional.html#join">Join the first one</a></p></section>
<section class="side s-quiz"><h2>Not sure where to start?</h2><p>Five minutes. You finish with a few things to do this week.</p><p><a class="btn alt" href="learn.html#quiz">Take the quiz</a></p></section>
</aside>
</div>
{dlg}
</main>'''
SPY=r'''<script>(function(){var L=[].slice.call(document.querySelectorAll('.h2rail a'));if(!('IntersectionObserver' in window))return;var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){L.forEach(function(a){a.removeAttribute('aria-current')});var a=document.querySelector('.h2rail a[href="#'+e.target.id+'"]');if(a)a.setAttribute('aria-current','location')}})},{rootMargin:'-20% 0px -70% 0px'});L.forEach(function(a){var t=document.getElementById(a.getAttribute('href').slice(1));if(t)io.observe(t)})})()</script>
'''
body=body.replace('</main>',SPY+'</main>')
open('index.html','w').write(head+body+foot)
print('index.html written; events:',len(ev))
