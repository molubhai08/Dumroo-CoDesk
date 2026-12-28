CREATE TABLE IF NOT EXISTS users(
 id INTEGER PRIMARY KEY, email TEXT UNIQUE NOT NULL, name TEXT NOT NULL, hash TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sessions(
 digest TEXT PRIMARY KEY, user INTEGER NOT NULL REFERENCES users, expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS organizations(id INTEGER PRIMARY KEY, name TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS departments(
 id INTEGER PRIMARY KEY, org INTEGER NOT NULL REFERENCES organizations,
 name TEXT NOT NULL COLLATE NOCASE, UNIQUE(org,name), UNIQUE(org,id));
CREATE TABLE IF NOT EXISTS memberships(
 user INTEGER PRIMARY KEY REFERENCES users, org INTEGER NOT NULL REFERENCES organizations,
 department INTEGER, role TEXT NOT NULL CHECK(role IN ('admin','member')),
 FOREIGN KEY(org,department) REFERENCES departments(org,id));
CREATE TABLE IF NOT EXISTS invitations(
 digest TEXT PRIMARY KEY, org INTEGER NOT NULL, department INTEGER NOT NULL,
 email TEXT NOT NULL, expires INTEGER NOT NULL, used INTEGER,
 FOREIGN KEY(org,department) REFERENCES departments(org,id));
CREATE TABLE IF NOT EXISTS audit(
 id INTEGER PRIMARY KEY, actor INTEGER REFERENCES users, action TEXT NOT NULL,
 detail TEXT, created INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS teams(
 id INTEGER PRIMARY KEY, org INTEGER NOT NULL, department INTEGER NOT NULL,
 lead INTEGER NOT NULL REFERENCES users, name TEXT NOT NULL, description TEXT NOT NULL,
 FOREIGN KEY(org,department) REFERENCES departments(org,id));
CREATE TABLE IF NOT EXISTS team_people(
 team INTEGER NOT NULL REFERENCES teams, user INTEGER NOT NULL REFERENCES users, PRIMARY KEY(team,user));
CREATE TABLE IF NOT EXISTS team_access(
 team INTEGER NOT NULL REFERENCES teams, user INTEGER NOT NULL REFERENCES users,
 state TEXT NOT NULL CHECK(state IN ('requested','invited')), PRIMARY KEY(team,user));
CREATE TABLE IF NOT EXISTS rooms(
 id INTEGER PRIMARY KEY, org INTEGER NOT NULL REFERENCES organizations,
 team INTEGER UNIQUE REFERENCES teams, first INTEGER REFERENCES users, second INTEGER REFERENCES users,
 UNIQUE(org,first,second));
CREATE TABLE IF NOT EXISTS messages(
 id INTEGER PRIMARY KEY, room INTEGER NOT NULL REFERENCES rooms, sender INTEGER NOT NULL REFERENCES users,
 body TEXT NOT NULL, created INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS messages_by_room ON messages(room,id);
CREATE TABLE IF NOT EXISTS agents(
 id INTEGER PRIMARY KEY,org INTEGER,owner INTEGER,name TEXT,role TEXT,code TEXT UNIQUE,expires INTEGER,
 credential TEXT UNIQUE,runtime TEXT DEFAULT 'Unconnected',revoked INTEGER,score INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS jobs(
 id INTEGER PRIMARY KEY,owner INTEGER,org INTEGER,department INTEGER,team INTEGER,question TEXT,
 state TEXT,stage TEXT,agent INTEGER,result TEXT DEFAULT '',events TEXT DEFAULT '[]',participants TEXT DEFAULT '[]');
CREATE TABLE IF NOT EXISTS reviews(job INTEGER PRIMARY KEY,author INTEGER,body TEXT);
CREATE TABLE IF NOT EXISTS rescue_notes(
 job INTEGER REFERENCES jobs,author INTEGER REFERENCES users,body TEXT,created INTEGER);
CREATE TABLE IF NOT EXISTS verified_refunds(
 owner INTEGER PRIMARY KEY,job INTEGER REFERENCES jobs);
CREATE TABLE IF NOT EXISTS projects(
 id INTEGER PRIMARY KEY,org INTEGER NOT NULL REFERENCES organizations,owner INTEGER NOT NULL REFERENCES users,
 name TEXT NOT NULL,description TEXT NOT NULL,state TEXT NOT NULL CHECK(state IN ('pending','active','rejected','archived')),
 room INTEGER UNIQUE REFERENCES rooms);
CREATE TABLE IF NOT EXISTS project_people(
 project INTEGER NOT NULL REFERENCES projects,user INTEGER NOT NULL REFERENCES users,PRIMARY KEY(project,user));
CREATE TABLE IF NOT EXISTS organization_creators(
 org INTEGER PRIMARY KEY REFERENCES organizations,
 creator INTEGER NOT NULL REFERENCES users);
INSERT OR IGNORE INTO organization_creators(org,creator)
 SELECT o.id,a.actor FROM organizations o JOIN audit a ON a.detail=CAST(o.id AS TEXT)
 JOIN memberships m ON m.user=a.actor AND m.org=o.id
 WHERE a.action='created organization' ORDER BY a.id;
