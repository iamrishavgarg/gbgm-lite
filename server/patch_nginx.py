p = '/www/server/panel/vhost/nginx/gbgm.conf'
s = open(p).read()
if '/ctl/track' not in s:
    b = open('/opt/gbgm-ctl/locations.conf').read()
    s = s.replace('    location / {', b + '    location / {', 1)
    open(p, 'w').write(s)
    print('patched')
else:
    print('already patched')
