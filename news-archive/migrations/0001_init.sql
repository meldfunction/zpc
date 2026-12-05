-- One row per story. We keep what the news page already shows: headline, link, source, date, language,
-- topic tags and the short excerpt. No full text, no reader data.
CREATE TABLE stories (
  id           INTEGER PRIMARY KEY,
  url_key      TEXT NOT NULL UNIQUE,   -- link without query/fragment/trailing slash, lower case
  url          TEXT NOT NULL,
  title        TEXT NOT NULL,
  source       TEXT NOT NULL,
  lang         TEXT NOT NULL DEFAULT 'en',
  published_at TEXT NOT NULL,          -- ISO 8601, UTC
  excerpt      TEXT NOT NULL DEFAULT '',
  topics       TEXT NOT NULL DEFAULT '',  -- topic names joined with "|", e.g. "|Surveillance|Law & policy|"
  added_at     TEXT NOT NULL
);
CREATE INDEX stories_published ON stories (published_at DESC);
CREATE INDEX stories_lang_published ON stories (lang, published_at DESC);

-- Full-text search over title, excerpt and source. unicode61 with remove_diacritics so "politica" finds "política".
CREATE VIRTUAL TABLE stories_fts USING fts5 (
  title, excerpt, source,
  content = 'stories', content_rowid = 'id',
  tokenize = 'unicode61 remove_diacritics 2'
);
CREATE TRIGGER stories_ai AFTER INSERT ON stories BEGIN
  INSERT INTO stories_fts (rowid, title, excerpt, source) VALUES (new.id, new.title, new.excerpt, new.source);
END;
CREATE TRIGGER stories_ad AFTER DELETE ON stories BEGIN
  INSERT INTO stories_fts (stories_fts, rowid, title, excerpt, source) VALUES ('delete', old.id, old.title, old.excerpt, old.source);
END;
CREATE TRIGGER stories_au AFTER UPDATE ON stories BEGIN
  INSERT INTO stories_fts (stories_fts, rowid, title, excerpt, source) VALUES ('delete', old.id, old.title, old.excerpt, old.source);
  INSERT INTO stories_fts (rowid, title, excerpt, source) VALUES (new.id, new.title, new.excerpt, new.source);
END;
