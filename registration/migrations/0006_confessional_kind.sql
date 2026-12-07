-- Add a fifth form kind, "confessional": sign-up for the Tech Confessional events (name, contact, who they are and what they want, a line on a topic).
-- Stories are never collected. SQLite cannot change a CHECK, so rebuild the table, keeping every row.
CREATE TABLE interest_new (
  id         TEXT PRIMARY KEY,
  kind       TEXT NOT NULL CHECK (kind IN ('seat', 'volunteer', 'city', 'space', 'confessional')),
  name       TEXT NOT NULL,
  contact    TEXT NOT NULL,
  city       TEXT,
  nights     TEXT,
  roles      TEXT,
  needs      TEXT,
  note       TEXT,
  created_at TEXT NOT NULL
);
INSERT INTO interest_new SELECT id, kind, name, contact, city, nights, roles, needs, note, created_at FROM interest;
DROP TABLE interest;
ALTER TABLE interest_new RENAME TO interest;
CREATE UNIQUE INDEX interest_person ON interest (kind, lower(contact));
