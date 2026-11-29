import sqlite3
c = sqlite3.connect('/opt/gbgm-ctl/events.db')
c.execute("DELETE FROM events WHERE ts > '2026-11-29T08:50'")
c.commit()
print('remaining:', c.execute('SELECT COUNT(*) FROM events').fetchone()[0])
c.close()
