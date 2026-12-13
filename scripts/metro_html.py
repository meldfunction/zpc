"""Shared helper: the markup for a metro map section. The map is drawn by metro.js from the JSON below.
Data shape: lines [{id,name,color,stops:[stopId],dy?,note?,dash?}], stops {id:{t,s,x,y,lv?,m?,d?,href?,cta?,lines}}, links [[a,b]], cols, rows."""
import json,html
def section(hid,title,intro,data,fallback=''):
    j=json.dumps(data,ensure_ascii=False,separators=(',',':')).replace('</','<\\/')
    return (f'<section class="metro" aria-labelledby="{hid}"><h2 id="{hid}">{html.escape(title)}</h2><p>{intro}</p>'
            f'<script type="application/json" class="metro-data">{j}</script>'
            f'<noscript><p class="small">{fallback or "The lists on this page have every stop."}</p></noscript></section>')
def wire(head,foot):
    head=head.replace('</head>','<link rel="stylesheet" href="css/metro.css">\n</head>',1) if 'css/metro.css' not in head else head
    foot=foot.replace('</body>','<script src="metro.js" defer></script>\n</body>',1) if 'metro.js' not in foot else foot
    return head,foot
def wire_views(head,foot):
    head=head.replace('</head>','<link rel="stylesheet" href="css/views.css">\n</head>',1) if 'css/views.css' not in head else head
    foot=foot.replace('</body>','<script src="views.js" defer></script>\n</body>',1) if 'views.js' not in foot else foot
    return head,foot
