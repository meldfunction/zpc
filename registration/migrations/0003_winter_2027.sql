-- Winter 2027 series: five Fridays, 6:30-8 PM Eastern, Richmond VA + online.
-- Ids are ws-w27-<n>, matching `sid` in zpc-data.js, so they don't collide with the fall ws-1 ... ws-5 rows.
INSERT INTO sessions (id, title, starts_at, room_capacity, online_capacity) VALUES
  ('ws-w27-1', 'Digital Hygiene Foundations',          '2027-01-29T18:30:00-05:00', 20, NULL),
  ('ws-w27-2', 'Secure Communications & Tools',        '2027-02-05T18:30:00-05:00', 20, NULL),
  ('ws-w27-3', 'Local AI Infrastructure & Privacy',    '2027-02-12T18:30:00-05:00', 20, NULL),
  ('ws-w27-4', 'Computer Use Security & OPSEC',        '2027-02-19T18:30:00-05:00', 20, NULL),
  ('ws-w27-5', 'Organizational Privacy Systems',       '2027-02-26T18:30:00-05:00', 20, NULL);
