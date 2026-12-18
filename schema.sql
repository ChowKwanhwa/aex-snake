CREATE TABLE IF NOT EXISTS config (id INTEGER PRIMARY KEY CHECK(id=1), data TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, address TEXT UNIQUE NOT NULL, name TEXT NOT NULL, ref TEXT UNIQUE NOT NULL, parent TEXT REFERENCES users(id), created INTEGER NOT NULL, device TEXT, ip TEXT, flag TEXT NOT NULL DEFAULT '', reason TEXT DEFAULT '');
CREATE INDEX IF NOT EXISTS referrer ON users(parent);
CREATE INDEX IF NOT EXISTS devices ON users(device);
CREATE INDEX IF NOT EXISTS ips ON users(ip);
CREATE TABLE IF NOT EXISTS tickets (k TEXT PRIMARY KEY, expires INTEGER NOT NULL, data TEXT);
CREATE INDEX IF NOT EXISTS ttl ON tickets(expires);
CREATE TABLE IF NOT EXISTS runs (id TEXT PRIMARY KEY, uid TEXT NOT NULL REFERENCES users(id), season TEXT NOT NULL, day INTEGER NOT NULL, slot INTEGER NOT NULL, started INTEGER NOT NULL, seed INTEGER NOT NULL, status TEXT DEFAULT 'active', score INTEGER, ticks INTEGER, kos INTEGER, valid INTEGER, ended INTEGER, trace TEXT, UNIQUE(uid,season,day,slot));
CREATE UNIQUE INDEX IF NOT EXISTS active ON runs(uid) WHERE status='active';
CREATE INDEX IF NOT EXISTS traces ON runs(trace);
CREATE INDEX IF NOT EXISTS expired ON runs(status,started);
CREATE TABLE IF NOT EXISTS days (season TEXT, uid TEXT, day INTEGER, best INTEGER,kos INTEGER,at INTEGER,rid TEXT,plays INTEGER,kills INTEGER,PRIMARY KEY(season,uid,day));
CREATE TRIGGER IF NOT EXISTS daily AFTER UPDATE OF status ON runs WHEN NEW.status='done' AND NEW.valid=1 AND OLD.status='active' BEGIN
 INSERT INTO days VALUES(NEW.season,NEW.uid,NEW.day,NEW.score,NEW.kos,NEW.ended,NEW.id,1,NEW.kos)
 ON CONFLICT(season,uid,day) DO UPDATE SET
  plays=plays+1,kills=kills+NEW.kos,
  at=CASE WHEN NEW.score>best OR (NEW.score=best AND NEW.kos>kos) THEN NEW.ended ELSE at END,
  rid=CASE WHEN NEW.score>best OR (NEW.score=best AND NEW.kos>kos) THEN NEW.id ELSE rid END,
  kos=CASE WHEN NEW.score>best THEN NEW.kos WHEN NEW.score=best THEN max(kos,NEW.kos) ELSE kos END,
  best=max(best,NEW.score);
END;
CREATE TABLE IF NOT EXISTS credits (season TEXT,uid TEXT,task TEXT,points INTEGER,at INTEGER,PRIMARY KEY(season,uid,task));
CREATE TABLE IF NOT EXISTS audit (id INTEGER PRIMARY KEY,at INTEGER, actor TEXT,event TEXT,details TEXT);
CREATE TABLE IF NOT EXISTS snapshots (k TEXT PRIMARY KEY, at INTEGER, content TEXT);
CREATE TABLE IF NOT EXISTS payout (season TEXT,uid TEXT,address TEXT,amounts TEXT,PRIMARY KEY(season,uid));
CREATE TABLE IF NOT EXISTS inbox(id INTEGER PRIMARY KEY,at INTEGER);
