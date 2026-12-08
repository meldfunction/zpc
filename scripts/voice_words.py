"""Practice-group wording, applied to visible text only (never tags, scripts or styles).
   Ordered: specific phrases first, then single words. Called from postprocess_site.py."""
import re
PHRASES=[
 ("We are a school for everyday privacy","We practice everyday privacy together"),
 ("We are a school and a set of people, not an emergency service","We are a practice community, not an emergency service"),
 ("We teach house rules everyone helped write","We practice house rules everyone helped write"),
 ("We teach the everyday side","We focus on the everyday side"),
 ("We do not teach the field itself","We do not cover the field itself"),
 ("We teach before the emergency","We practice before the emergency"),
 ("We meet, look, teach and write with you","We meet, look, practice and write with you"),
 ("Teaching everyday privacy and security, one city at a time","Practicing everyday privacy and security together, one city at a time"),
 ("What we teach","What we practice"),("What we plan to teach","What we plan to practice"),
 ("Tell us what to teach","Tell us what to practice"),
 ("Teach each other","Practice with each other"),("Teach your people","Practice with your people"),
 ("Volunteer or teach","Volunteer or guide"),
 ("the people who learn here to become the people who teach here, and to decide together what gets taught next","the people who practice here to become the people who guide here, and to decide together what we practice next"),
 ("people nominated by their peers learn to teach","people nominated by their peers learn to guide"),
 ("taught by paid local teachers","led by paid guides"),
 ("taught the way our classes are","run the way our sessions are"),
 ("A local teacher works","A guide works"),("a teacher from another neighborhood","a guide from another neighborhood"),
 ("a lesson in chatbot settings","a walkthrough of chatbot settings"),
 ("age, or class","age, or social class"),
 ("special teachers","special guides"),
 ("teaches this one","leads this one"),("paid to teach","paid to guide"),("Paid local guides teach.","Paid local guides lead."),
 ("Today we teach, accompany, and equip","Today we practice, accompany, and equip"),
 ("We teach habits","We practice habits"),("what to teach next","what to practice next"),("what gets taught next","what we practice next"),("what is taught next","what we practice next"),
 ("what we taught","what we practiced"),("The Zen Privacy Collective teaches","The Zen Privacy Collective practices"),
 ("Our sessions teach choices, not products","Our sessions are about choices, not products"),("taught on people's own phones","held on people's own phones"),
 ("sit beside people","sit with people"),("Workshops teach","Workshops show"),("We teach from these","We practice from these"),
 ("what we teach","what we share"),("Our job is to teach you to think","Our job is to help you think"),
 ("We teach them, set them up","We work with them, set them up"),("Teach with us","Guide with us"),("teach with us","guide with us"),
 ("it teaches kids to hide","it pushes kids to hide"),("by teaching right-sized","by practicing right-sized"),
 ("We teach people to defend","We help people defend"),("We teach families","We work with families"),("We teach worker","We work with worker"),
 ("Bring it to our school","Bring it to our practice group"),("our school","our practice group"),
 ("Members teach,","Members guide,"),
 ("Learning parties and training","Learning parties and group sessions"),
]
WORDS=[(r"\bbeside\b","with"),(r"\bteaching\b","sharing"),(r"\bteaches\b","shares"),(r"\btaught\b","shared"),(r"\bteach\b","share"),(r"\bteachers\b","guides"),(r"\bteacher\b","guide"),(r"\bclasses\b","sessions"),(r"\bclass\b","session"),
 (r"\blearners\b","participants"),(r"\blearner\b","participant"),
 (r"\bneighbors\b","people"),(r"\bneighbor\b","person")]
KEEP=["social class"]
def _case(src,rep): return rep[0].upper()+rep[1:] if src[0].isupper() else rep
def text(t):
    for a,b in PHRASES: t=t.replace(a,b)
    hold={}
    for i,k in enumerate(KEEP):
        t=t.replace(k,f"\x00{i}\x00"); hold[f"\x00{i}\x00"]=k
    for pat,rep in WORDS:
        t=re.sub(pat,lambda m:_case(m.group(0),rep),t,flags=re.I)
    for h,k in hold.items(): t=t.replace(h,k)
    return t
TAG=re.compile(r"({{.*?}}|<script.*?</script>|<style.*?</style>|<!--.*?-->|<[^>]+>)",re.S)
def page(s):
    return "".join(p if (i%2) else text(p) for i,p in enumerate(TAG.split(s)))
