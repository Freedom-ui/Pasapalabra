const express = require('express');
const path = require('path');
const { db, DEFAULT_LETTERS } = require('./db');

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ---------- SETS ----------
app.get('/api/sets', (req, res) => {
  const sets = db.prepare('SELECT * FROM sets ORDER BY id').all();
  res.json(sets);
});

app.post('/api/sets', (req, res) => {
  const { name, time_seconds } = req.body;
  if (!name || !name.trim()) return res.status(400).json({ error: 'Falta el nombre del set' });
  const info = db
    .prepare('INSERT INTO sets (name, time_seconds) VALUES (?, ?)')
    .run(name.trim(), Number(time_seconds) || 180);
  const setId = info.lastInsertRowid;
  const insertQ = db.prepare(
    'INSERT INTO questions (set_id, letter, prefix, question, answer, position) VALUES (?, ?, ?, ?, ?, ?)'
  );
  DEFAULT_LETTERS.forEach((letter, idx) => {
    insertQ.run(setId, letter, 'Empieza por', '', '', idx);
  });
  res.json(db.prepare('SELECT * FROM sets WHERE id = ?').get(setId));
});

app.put('/api/sets/:id', (req, res) => {
  const { name, time_seconds } = req.body;
  db.prepare('UPDATE sets SET name = ?, time_seconds = ? WHERE id = ?').run(
    name,
    Number(time_seconds) || 180,
    req.params.id
  );
  res.json(db.prepare('SELECT * FROM sets WHERE id = ?').get(req.params.id));
});

app.delete('/api/sets/:id', (req, res) => {
  db.prepare('DELETE FROM sets WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

// ---------- QUESTIONS ----------
app.get('/api/sets/:id/questions', (req, res) => {
  const questions = db
    .prepare('SELECT * FROM questions WHERE set_id = ? ORDER BY position')
    .all(req.params.id);
  res.json(questions);
});

app.put('/api/questions/:id', (req, res) => {
  const { letter, prefix, question, answer } = req.body;
  db.prepare(
    'UPDATE questions SET letter = ?, prefix = ?, question = ?, answer = ? WHERE id = ?'
  ).run(letter, prefix, question, answer, req.params.id);
  res.json(db.prepare('SELECT * FROM questions WHERE id = ?').get(req.params.id));
});

// ---------- GAMES / SCORES ----------
app.get('/api/games', (req, res) => {
  const games = db.prepare('SELECT * FROM games ORDER BY played_at DESC LIMIT 100').all();
  res.json(games);
});

app.post('/api/games', (req, res) => {
  const {
    set_id, set_name, player_name, correct, wrong, passed, total,
    duration_seconds, finished_reason, mode, score, match_id, rank,
  } = req.body;
  const info = db
    .prepare(
      `INSERT INTO games (set_id, set_name, player_name, correct, wrong, passed, total, duration_seconds, finished_reason, mode, score, match_id, rank)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      set_id || null,
      set_name || '',
      player_name || 'Jugador',
      correct || 0,
      wrong || 0,
      passed || 0,
      total || 0,
      duration_seconds || 0,
      finished_reason || 'completado',
      mode || 'individual',
      score || 0,
      match_id || null,
      rank || null
    );
  res.json(db.prepare('SELECT * FROM games WHERE id = ?').get(info.lastInsertRowid));
});

app.delete('/api/games', (req, res) => {
  db.prepare('DELETE FROM games').run();
  res.json({ ok: true });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Pasapalabra corriendo en http://localhost:${PORT}`);
});
