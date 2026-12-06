-- Add a fourth form kind, "space": a place or vendor offering a room. SQLite cannot change a CHECK, so rebuild the table.
CREATE TABLE interest_new (
  id         TEXT PRIMARY KEY,
  kind       TEXT NOT NULL CHECK (kind IN ('seat', 'volunteer', 'city', 'space')),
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
