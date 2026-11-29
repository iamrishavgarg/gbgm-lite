import re
with open('/www/server/panel/vhost/nginx/gbgm.conf') as f:
    c = f.read()
c = re.sub(r'    location /ctl/audio/.*?    \}\n*', '', c, flags=re.DOTALL)
audio = '''    location /ctl/audio/ {
        alias /opt/gbgm-ctl/audio/;
        add_header Access-Control-Allow-Origin * always;
        types { audio/mpeg mp3; }
    }

'''
c = c.replace('    location / {', audio + '    location / {')
with open('/www/server/panel/vhost/nginx/gbgm.conf','w') as f:
    f.write(c)
print('done')
