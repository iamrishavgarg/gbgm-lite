p = '/www/server/panel/vhost/nginx/gbgm.conf'
s = open(p).read()
# strip any existing ctl locations
if '/ctl/track' in s:
    # remove from first ctl location to the existing location / {
    idx = s.find('    # GBGM Lite controller')
    if idx >= 0:
        s = s[:idx] + s[s.find('    location / {'):]
# insert fresh
b = open('/opt/gbgm-ctl/locations.conf').read()
s = s.replace('    location / {', b + '    location / {', 1)
open(p, 'w').write(s)
print('done')
