-- Forms before dates exist: ask for a seat, volunteer, say you want a class in your city.
-- One row per person per kind (same contact counts once). Deleted INTEREST_RETENTION_DAYS after they asked.
CREATE TABLE interest (
  id         TEXT PRIMARY KEY,
  kind       TEXT NOT NULL CHECK (kind IN ('seat', 'volunteer', 'city')),
  name       TEXT NOT NULL,
  contact    TEXT NOT NULL,
  city       TEXT,            -- city form: which city
  nights     TEXT,            -- seat form: which of the five nights, e.g. "1,3,5"
  roles      TEXT,            -- volunteer and city forms: host, teach, interpret, childcare, web, partner, other
  needs      TEXT,
  note       TEXT,
  created_at TEXT NOT NULL
);
CREATE UNIQUE INDEX interest_person ON interest (kind, lower(contact));

-- "Be interviewed": a video the person sends, kept in private storage (R2) until it is approved or deleted.
CREATE TABLE interview (
  id         TEXT PRIMARY KEY,
  name       TEXT,
  contact    TEXT NOT NULL,
  city       TEXT,
  questions  TEXT,            -- which of the five questions they answered, e.g. "1,3,4"
  show_face  INTEGER NOT NULL DEFAULT 0,   -- 1 = face may be shown, 0 = voice only
  show_name  INTEGER NOT NULL DEFAULT 0,
  show_city  INTEGER NOT NULL DEFAULT 0,
  r2_key     TEXT NOT NULL,
  bytes      INTEGER NOT NULL,
  keep       INTEGER NOT NULL DEFAULT 0,   -- organizer sets 1 once the person has approved the final cut
  created_at TEXT NOT NULL
);
