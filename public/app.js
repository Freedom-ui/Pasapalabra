function secondsToMinutes(seconds) {
  return Math.round((Number(seconds) / 60) * 10) / 10;
}
function minutesToSeconds(minutes) {
  return Math.round(Number(minutes) * 60);
}

function normalize(str) {
  const diacritics = new RegExp('[̀-ͯ]', 'g');
  return String(str ?? '')
    .normalize('NFD')
    .replace(diacritics, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

const api = {
  getSets: () => fetch('/api/sets').then(r => r.json()),
  createSet: (data) => fetch('/api/sets', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }).then(r => r.json()),
  updateSet: (id, data) => fetch(`/api/sets/${id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }).then(r => r.json()),
  deleteSet: (id) => fetch(`/api/sets/${id}`, { method: 'DELETE' }).then(r => r.json()),
  getQuestions: (setId) => fetch(`/api/sets/${setId}/questions`).then(r => r.json()),
  updateQuestion: (id, data) => fetch(`/api/questions/${id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }).then(r => r.json()),
  getGames: () => fetch('/api/games').then(r => r.json()),
  createGame: (data) => fetch('/api/games', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }).then(r => r.json()),
  clearGames: () => fetch('/api/games', { method: 'DELETE' }).then(r => r.json()),
};

// ---------- TEMA ----------
(function initTheme() {
  const toggle = document.getElementById('theme-switch');
  const saved = localStorage.getItem('pasapalabra-theme') || 'light';
  document.body.classList.toggle('dark', saved === 'dark');
  toggle.addEventListener('click', () => {
    const next = document.body.classList.contains('dark') ? 'light' : 'dark';
    document.body.classList.toggle('dark', next === 'dark');
    localStorage.setItem('pasapalabra-theme', next);
  });
})();

// ---------- NAV ----------
function switchToView(viewName) {
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.toggle('active', b.dataset.view === viewName));
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  document.getElementById(`view-${viewName}`).classList.add('active');
  if (viewName !== 'admin') document.getElementById('save-all-questions-bar').classList.add('hidden');
  if (viewName === 'admin') loadAdmin();
  if (viewName === 'history') loadHistory();
}

document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => switchToView(btn.dataset.view));
});

function isGameInProgress() {
  return Boolean(game) || Boolean(multiGame);
}

function showConfirm(message) {
  return new Promise((resolve) => {
    const modal = document.getElementById('confirm-modal');
    const acceptBtn = document.getElementById('confirm-modal-accept');
    const cancelBtn = document.getElementById('confirm-modal-cancel');
    document.getElementById('confirm-modal-message').textContent = message;
    modal.classList.remove('hidden');

    function cleanup(result) {
      modal.classList.add('hidden');
      acceptBtn.removeEventListener('click', onAccept);
      cancelBtn.removeEventListener('click', onCancel);
      resolve(result);
    }
    function onAccept() { cleanup(true); }
    function onCancel() { cleanup(false); }
    acceptBtn.addEventListener('click', onAccept);
    cancelBtn.addEventListener('click', onCancel);
  });
}

document.getElementById('logo-home-btn').addEventListener('click', async () => {
  if (isGameInProgress()) {
    const confirmed = await showConfirm('Hay una partida en curso. ¿Seguro que quieres abandonarla y volver al menú principal?');
    if (!confirmed) return;
    abandonCurrentGame();
  }
  switchToView('game');
});

function abandonCurrentGame() {
  if (game) {
    clearInterval(game.timer);
    game = null;
    document.getElementById('game-panel').classList.add('hidden');
  }
  if (multiGame) {
    clearInterval(multiGame.timer);
    multiGame = null;
    document.getElementById('multi-game-panel').classList.add('hidden');
    document.getElementById('turn-overlay').classList.add('hidden');
  }
  document.getElementById('result-panel').classList.add('hidden');
  document.getElementById('multi-result-panel').classList.add('hidden');
  document.getElementById('setup-hero').classList.remove('hidden');
}

// ===================== HERO DECORATIVO =====================
function renderHeroRosco() {
  const wrap = document.getElementById('hero-rosco-bg');
  if (!wrap) return;
  const letters = ['A','B','C','D','E','F','G','H','I','J','K','L','M','N','Ñ','O','P','Q','R','S','T','U','V','W','X','Y','Z'];
  const states = ['correct', 'wrong', 'passed', 'pending'];
  const radius = 330;
  wrap.innerHTML = '';
  letters.forEach((letter, i) => {
    const angle = (i / letters.length) * 2 * Math.PI - Math.PI / 2;
    const x = 360 + radius * Math.cos(angle);
    const y = 360 + radius * Math.sin(angle);
    const state = i < 11 ? states[Math.floor(Math.random() * 3)] : 'pending';
    const el = document.createElement('div');
    el.className = `deco-letter rosco-letter ${state}`;
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    el.textContent = letter;
    wrap.appendChild(el);
  });
}
renderHeroRosco();

// ===================== SELECTOR DE MODO =====================
let currentMode = 'individual';

document.querySelectorAll('.mode-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.mode-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    currentMode = btn.dataset.mode;
    document.getElementById('individual-fields').classList.toggle('hidden', currentMode !== 'individual');
    document.getElementById('multi-fields').classList.toggle('hidden', currentMode !== 'multi');
    if (currentMode === 'multi') renderPlayerNameInputs();
  });
});

document.getElementById('setup-num-players').addEventListener('change', renderPlayerNameInputs);

let cachedSets = [];

async function renderPlayerNameInputs() {
  if (!cachedSets.length) cachedSets = await api.getSets();
  const n = parseInt(document.getElementById('setup-num-players').value, 10);
  const container = document.getElementById('multi-player-names');
  const defaultNames = ['Jugador 1', 'Jugador 2', 'Jugador 3', 'Jugador 4'];
  const existingNames = [...container.querySelectorAll('input')].map(i => i.value);
  const existingSets = [...container.querySelectorAll('select')].map(s => s.value);
  container.innerHTML = '';

  for (let i = 0; i < n; i++) {
    const block = document.createElement('div');
    block.className = 'player-setup-block';

    const nameLabel = document.createElement('label');
    nameLabel.textContent = `Nombre jugador ${i + 1}`;
    const nameInput = document.createElement('input');
    nameInput.type = 'text';
    nameInput.id = `player-name-${i}`;
    nameInput.value = existingNames[i] || defaultNames[i];
    nameLabel.appendChild(nameInput);

    const setLabel = document.createElement('label');
    setLabel.textContent = `Set de ${defaultNames[i].toLowerCase()}`;
    const setSelect = document.createElement('select');
    setSelect.id = `player-set-${i}`;
    setSelect.innerHTML = cachedSets.map(s => `<option value="${s.id}">${escapeHtml(s.name)}</option>`).join('');
    if (existingSets[i] && cachedSets.some(s => String(s.id) === existingSets[i])) {
      setSelect.value = existingSets[i];
    } else if (cachedSets.length) {
      setSelect.value = cachedSets[i % cachedSets.length].id;
    }
    setLabel.appendChild(setSelect);

    block.appendChild(nameLabel);
    block.appendChild(setLabel);
    container.appendChild(block);
  }
}
renderPlayerNameInputs();

// ===================== JUEGO INDIVIDUAL =====================
let game = null;

async function populateSetSelect(selectEl) {
  const sets = await api.getSets();
  selectEl.innerHTML = sets.map(s => `<option value="${s.id}" data-time="${s.time_seconds}">${s.name}</option>`).join('');
  return sets;
}

(async function initGameView() {
  const setSelect = document.getElementById('setup-set');
  const sets = await populateSetSelect(setSelect);
  cachedSets = sets;
  if (sets.length) document.getElementById('setup-time').value = secondsToMinutes(sets[0].time_seconds);
  setSelect.addEventListener('change', () => {
    const opt = setSelect.selectedOptions[0];
    if (opt) document.getElementById('setup-time').value = secondsToMinutes(opt.dataset.time);
  });
})();

document.getElementById('start-game-btn').addEventListener('click', () => {
  if (currentMode === 'individual') startGame();
  else startMultiplayerGame();
});

document.getElementById('play-again-btn').addEventListener('click', () => {
  document.getElementById('result-panel').classList.add('hidden');
  document.getElementById('setup-hero').classList.remove('hidden');
});
document.getElementById('multi-play-again-btn').addEventListener('click', () => {
  document.getElementById('multi-result-panel').classList.add('hidden');
  document.getElementById('setup-hero').classList.remove('hidden');
});

function calcScore(correct, wrong, timeLeftSeconds) {
  return Math.max(0, correct * 10 - wrong * 3 + Math.round(timeLeftSeconds));
}

async function startGame() {
  const setId = document.getElementById('setup-set').value;
  if (!setId) { alert('No hay ningún set creado. Ve al Editor y crea uno.'); return; }
  const player = document.getElementById('setup-player').value.trim() || 'Jugador';
  const time = minutesToSeconds(document.getElementById('setup-time').value || 3);
  const setName = document.getElementById('setup-set').selectedOptions[0].textContent;

  const questions = await api.getQuestions(setId);
  const usable = questions.filter(q => q.question && q.answer);
  if (!usable.length) { alert('Este set no tiene preguntas con respuesta. Edítalo primero.'); return; }

  game = {
    setId, setName, player,
    questions: usable,
    index: 0,
    order: usable.map((_, i) => i),
    status: usable.map(() => 'pending'),
    correct: 0, wrong: 0, passed: 0,
    totalTime: time,
    timeLeft: time,
    timer: null,
    paused: false,
  };

  document.getElementById('pause-btn').textContent = 'Pausar';
  document.getElementById('pause-btn').classList.remove('is-paused');
  document.getElementById('pause-overlay').classList.add('hidden');
  setIndividualControlsDisabled(false);

  document.getElementById('setup-hero').classList.add('hidden');
  document.getElementById('result-panel').classList.add('hidden');
  document.getElementById('game-panel').classList.remove('hidden');

  renderRosco(document.getElementById('rosco'), game.questions);
  updateStats();
  showCurrentQuestion();
  startTimer();
}

function renderRosco(container, questions) {
  container.innerHTML = '';
  const n = questions.length;
  const radius = 205;
  questions.forEach((q, i) => {
    const angle = (i / n) * 2 * Math.PI - Math.PI / 2;
    const x = 230 + radius * Math.cos(angle);
    const y = 230 + radius * Math.sin(angle);
    const el = document.createElement('div');
    el.className = 'rosco-letter pending';
    el.id = `${container.id}-letter-${i}`;
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    el.textContent = q.letter;
    container.appendChild(el);
  });
}

function showCurrentQuestion() {
  document.querySelectorAll('#rosco .rosco-letter').forEach(el => el.classList.remove('current'));
  const pending = game.order.filter(i => game.status[i] === 'pending');
  if (!pending.length) { endGame('completado'); return; }
  game.currentIdx = pending[0];
  const q = game.questions[game.currentIdx];
  document.getElementById('question-prefix').textContent = `${q.prefix}: ${q.letter}`;
  document.getElementById('question-text').textContent = q.question;
  document.getElementById(`rosco-letter-${game.currentIdx}`).classList.add('current');
  document.getElementById('answer-input').value = '';
  document.getElementById('answer-input').focus();
}

function markCurrent(result) {
  if (!game || game.paused || game.currentIdx === undefined) return;
  const i = game.currentIdx;
  game.status[i] = result;
  const el = document.getElementById(`rosco-letter-${i}`);
  el.classList.remove('current');
  el.classList.add(result, 'pop');
  el.addEventListener('animationend', () => el.classList.remove('pop'), { once: true });
  if (result === 'correct') game.correct++;
  if (result === 'wrong') game.wrong++;
  if (result === 'passed') game.passed++;
  updateStats();

  if (result === 'passed') {
    game.order.push(game.order.splice(game.order.indexOf(i), 1)[0]);
  }
  showCurrentQuestion();
}

document.getElementById('btn-correct').addEventListener('click', () => markCurrent('correct'));
document.getElementById('btn-wrong').addEventListener('click', () => markCurrent('wrong'));
document.getElementById('btn-pass').addEventListener('click', () => markCurrent('passed'));

document.getElementById('answer-input').addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' || !game || game.paused) return;
  const q = game.questions[game.currentIdx];
  const given = normalize(e.target.value);
  const correctAnswers = q.answer.split('/').map(a => normalize(a));
  if (!given) { markCurrent('passed'); return; }
  markCurrent(correctAnswers.includes(given) ? 'correct' : 'wrong');
});

function setIndividualControlsDisabled(disabled) {
  ['btn-correct', 'btn-wrong', 'btn-pass', 'answer-input'].forEach(id => {
    document.getElementById(id).disabled = disabled;
  });
}

document.getElementById('pause-btn').addEventListener('click', () => {
  if (!game) return;
  if (game.paused) {
    game.paused = false;
    document.getElementById('pause-btn').textContent = 'Pausar';
    document.getElementById('pause-btn').classList.remove('is-paused');
    document.getElementById('pause-overlay').classList.add('hidden');
    setIndividualControlsDisabled(false);
    startTimer();
    document.getElementById('answer-input').focus();
  } else {
    game.paused = true;
    clearInterval(game.timer);
    document.getElementById('pause-btn').textContent = 'Reanudar';
    document.getElementById('pause-btn').classList.add('is-paused');
    document.getElementById('pause-overlay').classList.remove('hidden');
    setIndividualControlsDisabled(true);
  }
});

document.getElementById('pause-overlay-resume').addEventListener('click', () => {
  document.getElementById('pause-btn').click();
});

function updateStats() {
  document.getElementById('stat-correct').textContent = game.correct;
  document.getElementById('stat-wrong').textContent = game.wrong;
  document.getElementById('stat-passed').textContent = game.passed;
}

function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function startTimer() {
  const fg = document.getElementById('timer-ring-fg');
  const circumference = 283;
  const tick = () => {
    document.getElementById('timer-text').textContent = formatTime(game.timeLeft);
    const ratio = game.timeLeft / game.totalTime;
    fg.style.strokeDashoffset = circumference * (1 - ratio);
    fg.style.stroke = ratio < 0.2 ? '#d9412e' : '#ffb000';
    if (game.timeLeft <= 0) { endGame('tiempo agotado'); return; }
    game.timeLeft--;
  };
  tick();
  game.timer = setInterval(tick, 1000);
}

async function endGame(reason) {
  clearInterval(game.timer);
  document.getElementById('game-panel').classList.add('hidden');
  const panel = document.getElementById('result-panel');
  panel.classList.remove('hidden');
  const duration = game.totalTime - Math.max(game.timeLeft, 0);
  const score = calcScore(game.correct, game.wrong, Math.max(game.timeLeft, 0));
  document.getElementById('result-summary').innerHTML =
    `<b>${game.player}</b> — Set: ${game.setName}<br>` +
    `✔ Aciertos: ${game.correct} &nbsp; ✘ Errores: ${game.wrong} &nbsp; ↻ Pasadas: ${game.passed}<br>` +
    `Duración: ${formatTime(duration)} — Motivo: ${reason}<br>` +
    `<b>Puntuación: ${score}</b>`;

  await api.createGame({
    set_id: game.setId,
    set_name: game.setName,
    player_name: game.player,
    correct: game.correct,
    wrong: game.wrong,
    passed: game.passed,
    total: game.questions.length,
    duration_seconds: duration,
    finished_reason: reason,
    mode: 'individual',
    score,
  });
  game = null;
}

// ===================== JUEGO MULTIJUGADOR =====================
let multiGame = null;

async function startMultiplayerGame() {
  const time = minutesToSeconds(document.getElementById('setup-time').value || 3);
  const numPlayers = parseInt(document.getElementById('setup-num-players').value, 10);

  const players = [];
  for (let i = 0; i < numPlayers; i++) {
    const nameInput = document.getElementById(`player-name-${i}`);
    const setSelect = document.getElementById(`player-set-${i}`);
    const name = (nameInput && nameInput.value.trim()) || `Jugador ${i + 1}`;
    const setId = setSelect && setSelect.value;
    if (!setId) { alert('No hay ningún set creado. Ve al Editor y crea uno.'); return; }
    const setName = setSelect.selectedOptions[0].textContent;

    const questions = await api.getQuestions(setId);
    const usable = questions.filter(q => q.question && q.answer);
    if (!usable.length) { alert(`El set "${setName}" de ${name} no tiene preguntas con respuesta. Edítalo primero.`); return; }

    players.push({
      name,
      setId, setName,
      questions: usable,
      status: usable.map(() => 'pending'),
      order: usable.map((_, idx) => idx),
      correct: 0, wrong: 0, passed: 0,
      timeLeft: time,
      finished: false,
      currentIdx: undefined,
    });
  }

  multiGame = {
    totalTime: time,
    matchId: `m_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    players,
    activeIdx: 0,
    timer: null,
    pendingNextIdx: null,
    paused: false,
  };

  document.getElementById('multi-pause-btn').textContent = 'Pausar';
  document.getElementById('multi-pause-btn').classList.remove('is-paused');
  document.getElementById('multi-pause-overlay').classList.add('hidden');
  setMultiControlsDisabled(false);

  document.getElementById('setup-hero').classList.add('hidden');
  document.getElementById('multi-result-panel').classList.add('hidden');
  document.getElementById('multi-game-panel').classList.remove('hidden');

  renderActivePlayerRosco();
  renderPlayerCards();
  updateTurnBanner();
  showNextQuestionForActivePlayer();
  startMultiTimerTick();
}

function renderActivePlayerRosco() {
  const player = multiGame.players[multiGame.activeIdx];
  const container = document.getElementById('multi-rosco');
  renderRosco(container, player.questions);
  player.questions.forEach((q, i) => {
    const status = player.status[i];
    if (status !== 'pending') {
      const el = document.getElementById(`multi-rosco-letter-${i}`);
      el.classList.remove('pending');
      el.classList.add(status);
    }
  });
}

function renderPlayerCards() {
  const container = document.getElementById('player-cards');
  container.innerHTML = multiGame.players.map((p, idx) => `
    <div class="player-card ${idx === multiGame.activeIdx ? 'active' : ''} ${p.finished ? 'finished' : ''}">
      <div class="pc-name">${escapeHtml(p.name)}</div>
      <div class="pc-set">${escapeHtml(p.setName)}</div>
      <div class="pc-time">${formatTime(Math.max(p.timeLeft, 0))}</div>
      <div class="pc-stats"><span class="c">${p.correct}</span><span class="w">${p.wrong}</span><span class="p">${p.passed}</span></div>
    </div>
  `).join('');
}

function updateTurnBanner() {
  document.getElementById('turn-player-name').textContent = multiGame.players[multiGame.activeIdx].name;
}

function showNextQuestionForActivePlayer() {
  const player = multiGame.players[multiGame.activeIdx];
  const pending = player.order.filter(i => player.status[i] === 'pending');
  if (!pending.length) {
    player.finished = true;
    renderPlayerCards();
    triggerTurnChangeOrEnd('Rosco completado');
    return;
  }
  player.currentIdx = pending[0];
  const q = player.questions[player.currentIdx];
  document.getElementById('multi-question-prefix').textContent = `${q.prefix}: ${q.letter}`;
  document.getElementById('multi-question-text').textContent = q.question;
  document.getElementById('multi-answer-reveal').textContent = q.answer;
  document.querySelectorAll('#multi-rosco .rosco-letter').forEach(el => el.classList.remove('current'));
  document.getElementById(`multi-rosco-letter-${player.currentIdx}`).classList.add('current');
}

function markMultiCurrent(result) {
  if (!multiGame || multiGame.paused) return;
  const player = multiGame.players[multiGame.activeIdx];
  if (player.currentIdx === undefined) return;
  const i = player.currentIdx;
  player.status[i] = result;
  const el = document.getElementById(`multi-rosco-letter-${i}`);
  el.classList.remove('current');
  el.classList.add(result, 'pop');
  el.addEventListener('animationend', () => el.classList.remove('pop'), { once: true });
  if (result === 'correct') player.correct++;
  if (result === 'wrong') player.wrong++;
  if (result === 'passed') player.passed++;
  renderPlayerCards();

  if (result === 'passed') {
    player.order.push(player.order.splice(player.order.indexOf(i), 1)[0]);
  }

  if (result === 'correct') {
    showNextQuestionForActivePlayer();
  } else {
    pauseMultiTimer();
    triggerTurnChangeOrEnd(result === 'wrong' ? 'Respuesta incorrecta' : 'Pasapalabra');
  }
}

function isPlayerEligible(idx) {
  const p = multiGame.players[idx];
  return !p.finished && p.timeLeft > 0 && p.order.some(i => p.status[i] === 'pending');
}

function findNextActivePlayerIndex(fromIdx) {
  const n = multiGame.players.length;
  for (let step = 1; step <= n; step++) {
    const idx = (fromIdx + step) % n;
    if (isPlayerEligible(idx)) return idx;
  }
  return -1;
}

function triggerTurnChangeOrEnd(reason) {
  const nextIdx = findNextActivePlayerIndex(multiGame.activeIdx);
  if (nextIdx === -1) { endMultiplayerMatch(); return; }
  multiGame.pendingNextIdx = nextIdx;
  document.getElementById('turn-overlay-reason').textContent = reason;
  document.getElementById('turn-overlay-next').textContent = multiGame.players[nextIdx].name;
  document.getElementById('turn-overlay').classList.remove('hidden');
  document.getElementById('multi-pause-btn').disabled = true;
}

document.getElementById('turn-overlay-continue').addEventListener('click', () => {
  document.getElementById('turn-overlay').classList.add('hidden');
  document.getElementById('multi-pause-btn').disabled = false;
  if (!multiGame) return;
  multiGame.activeIdx = multiGame.pendingNextIdx;
  renderActivePlayerRosco();
  renderPlayerCards();
  updateTurnBanner();
  showNextQuestionForActivePlayer();
  startMultiTimerTick();
});

function startMultiTimerTick() {
  clearInterval(multiGame.timer);
  const fg = document.getElementById('multi-timer-ring-fg');
  const circumference = 283;
  const tick = () => {
    const player = multiGame.players[multiGame.activeIdx];
    document.getElementById('multi-timer-text').textContent = formatTime(Math.max(player.timeLeft, 0));
    const ratio = player.timeLeft / multiGame.totalTime;
    fg.style.strokeDashoffset = circumference * (1 - Math.max(ratio, 0));
    fg.style.stroke = ratio < 0.2 ? '#d9412e' : '#ffb000';
    renderPlayerCards();
    if (player.timeLeft <= 0) {
      clearInterval(multiGame.timer);
      player.finished = true;
      renderPlayerCards();
      triggerTurnChangeOrEnd('Tiempo agotado');
      return;
    }
    player.timeLeft--;
  };
  tick();
  multiGame.timer = setInterval(tick, 1000);
}

function pauseMultiTimer() {
  clearInterval(multiGame.timer);
}

function setMultiControlsDisabled(disabled) {
  ['multi-btn-correct', 'multi-btn-wrong', 'multi-btn-pass'].forEach(id => {
    document.getElementById(id).disabled = disabled;
  });
}

document.getElementById('multi-pause-btn').addEventListener('click', () => {
  if (!multiGame) return;
  if (multiGame.paused) {
    multiGame.paused = false;
    document.getElementById('multi-pause-btn').textContent = 'Pausar';
    document.getElementById('multi-pause-btn').classList.remove('is-paused');
    document.getElementById('multi-pause-overlay').classList.add('hidden');
    setMultiControlsDisabled(false);
    startMultiTimerTick();
  } else {
    multiGame.paused = true;
    clearInterval(multiGame.timer);
    document.getElementById('multi-pause-btn').textContent = 'Reanudar';
    document.getElementById('multi-pause-btn').classList.add('is-paused');
    document.getElementById('multi-pause-overlay').classList.remove('hidden');
    setMultiControlsDisabled(true);
  }
});

document.getElementById('multi-pause-overlay-resume').addEventListener('click', () => {
  document.getElementById('multi-pause-btn').click();
});

async function endMultiplayerMatch() {
  clearInterval(multiGame.timer);
  document.getElementById('multi-game-panel').classList.add('hidden');
  document.getElementById('multi-result-panel').classList.remove('hidden');

  const results = multiGame.players.map(p => ({
    name: p.name,
    setId: p.setId,
    setName: p.setName,
    total: p.questions.length,
    correct: p.correct,
    wrong: p.wrong,
    passed: p.passed,
    timeLeft: Math.max(p.timeLeft, 0),
    score: calcScore(p.correct, p.wrong, Math.max(p.timeLeft, 0)),
  }));
  results.sort((a, b) => b.score - a.score);

  const tbody = document.getElementById('ranking-tbody');
  tbody.innerHTML = results.map((r, idx) => `
    <tr>
      <td>${idx + 1}</td>
      <td>${escapeHtml(r.name)}</td>
      <td>${r.correct}</td>
      <td>${r.wrong}</td>
      <td>${r.passed}</td>
      <td>${formatTime(r.timeLeft)}</td>
      <td><b>${r.score}</b></td>
    </tr>
  `).join('');

  const matchId = multiGame.matchId;
  const totalTime = multiGame.totalTime;

  await Promise.all(results.map((r, idx) => api.createGame({
    set_id: r.setId,
    set_name: r.setName,
    player_name: r.name,
    correct: r.correct,
    wrong: r.wrong,
    passed: r.passed,
    total: r.total,
    duration_seconds: totalTime - r.timeLeft,
    finished_reason: 'multijugador',
    mode: 'multi',
    score: r.score,
    match_id: matchId,
    rank: idx + 1,
  })));

  multiGame = null;
}

document.getElementById('multi-btn-correct').addEventListener('click', () => markMultiCurrent('correct'));
document.getElementById('multi-btn-wrong').addEventListener('click', () => markMultiCurrent('wrong'));
document.getElementById('multi-btn-pass').addEventListener('click', () => markMultiCurrent('passed'));

function autoGrowTextarea(el) {
  el.style.height = 'auto';
  el.style.height = `${el.scrollHeight}px`;
  el.addEventListener('input', () => {
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  });
}

// ===================== ADMIN =====================
async function loadAdmin() {
  const sets = await api.getSets();
  const select = document.getElementById('admin-set');
  const prevValue = select.value;
  select.innerHTML = sets.map(s => `<option value="${s.id}" data-time="${s.time_seconds}">${s.name}</option>`).join('');
  if (prevValue && sets.some(s => String(s.id) === prevValue)) select.value = prevValue;
  if (select.value) await loadQuestionsForAdmin(select.value);
}

document.getElementById('admin-set').addEventListener('change', (e) => loadQuestionsForAdmin(e.target.value));

document.getElementById('create-set-btn').addEventListener('click', async () => {
  const name = document.getElementById('new-set-name').value.trim();
  const time = minutesToSeconds(document.getElementById('new-set-time').value || 3);
  if (!name) { alert('Escribe un nombre para el nuevo set'); return; }
  const created = await api.createSet({ name, time_seconds: time });
  document.getElementById('new-set-name').value = '';
  await loadAdmin();
  document.getElementById('admin-set').value = created.id;
  await loadQuestionsForAdmin(created.id);
  await refreshSetupSelect();
});

document.getElementById('delete-set-btn').addEventListener('click', async () => {
  const select = document.getElementById('admin-set');
  if (!select.value) return;
  const confirmed = await showConfirm(`¿Eliminar el set "${select.selectedOptions[0].textContent}" y todas sus preguntas?`);
  if (!confirmed) return;
  await api.deleteSet(select.value);
  await loadAdmin();
  await refreshSetupSelect();
});

document.getElementById('save-set-time-btn').addEventListener('click', async () => {
  const select = document.getElementById('admin-set');
  if (!select.value) return;
  const name = document.getElementById('admin-set-name').value.trim();
  if (!name) { alert('El nombre del set no puede estar vacío'); return; }
  const time = minutesToSeconds(document.getElementById('admin-set-time').value || 3);
  const btn = document.getElementById('save-set-time-btn');
  await api.updateSet(select.value, { name, time_seconds: time });
  await loadAdmin();
  document.getElementById('admin-set').value = select.value;
  await refreshSetupSelect();
  btn.textContent = 'Guardado ✓';
  setTimeout(() => (btn.textContent = 'Guardar cambios'), 1200);
});

async function refreshSetupSelect() {
  const sel = document.getElementById('setup-set');
  const current = sel.value;
  const sets = await populateSetSelect(sel);
  if (sets.some(s => String(s.id) === current)) sel.value = current;
}

async function loadQuestionsForAdmin(setId) {
  hideSaveAllBar();
  if (!setId) { document.getElementById('questions-tbody').innerHTML = ''; return; }
  const sets = await api.getSets();
  const set = sets.find(s => String(s.id) === String(setId));
  if (set) {
    document.getElementById('admin-set-time').value = secondsToMinutes(set.time_seconds);
    document.getElementById('admin-set-name').value = set.name;
  }

  const questions = await api.getQuestions(setId);
  const tbody = document.getElementById('questions-tbody');
  tbody.innerHTML = questions.map(q => `
    <tr data-id="${q.id}">
      <td><input name="letter" value="${escapeHtml(q.letter)}" maxlength="2" /></td>
      <td><input name="prefix" value="${escapeHtml(q.prefix)}" /></td>
      <td><textarea name="question" rows="1">${escapeHtml(q.question)}</textarea></td>
      <td><textarea name="answer" rows="1" placeholder="resp1 / resp2">${escapeHtml(q.answer)}</textarea></td>
      <td><button class="save-q-btn">Guardar</button></td>
    </tr>
  `).join('');

  tbody.querySelectorAll('textarea').forEach(autoGrowTextarea);

  tbody.querySelectorAll('.save-q-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      const tr = btn.closest('tr');
      await saveQuestionRow(tr);
      btn.textContent = 'Guardado ✓';
      setTimeout(() => (btn.textContent = 'Guardar'), 1200);
      hideSaveAllBar();
    });
  });
}

function showSaveAllBar() {
  document.getElementById('save-all-questions-bar').classList.remove('hidden');
}

function hideSaveAllBar() {
  document.getElementById('save-all-questions-bar').classList.add('hidden');
}

document.getElementById('questions-tbody').addEventListener('input', showSaveAllBar);

function readQuestionRow(tr) {
  return {
    letter: tr.querySelector('[name=letter]').value.trim().toUpperCase(),
    prefix: tr.querySelector('[name=prefix]').value.trim(),
    question: tr.querySelector('[name=question]').value.trim(),
    answer: tr.querySelector('[name=answer]').value.trim(),
  };
}

async function saveQuestionRow(tr) {
  await api.updateQuestion(tr.dataset.id, readQuestionRow(tr));
}

document.getElementById('save-all-questions-btn').addEventListener('click', async () => {
  const btn = document.getElementById('save-all-questions-btn');
  const rows = [...document.querySelectorAll('#questions-tbody tr')];
  if (!rows.length) return;
  btn.disabled = true;
  btn.textContent = 'Guardando...';
  await Promise.all(rows.map(saveQuestionRow));
  btn.disabled = false;
  btn.textContent = 'Guardar cambios';
  hideSaveAllBar();
});

function escapeHtml(str) {
  return String(str ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// ===================== HISTORIAL =====================
async function loadHistory() {
  const games = await api.getGames();
  const tbody = document.getElementById('history-tbody');
  tbody.innerHTML = games.map(g => `
    <tr>
      <td>${new Date(g.played_at).toLocaleString()}</td>
      <td>${g.mode === 'multi' ? `Multijugador${g.rank ? ` (#${g.rank})` : ''}` : 'Individual'}</td>
      <td>${escapeHtml(g.player_name)}</td>
      <td>${escapeHtml(g.set_name)}</td>
      <td>${g.correct}</td>
      <td>${g.wrong}</td>
      <td>${g.passed}</td>
      <td>${formatTime(g.duration_seconds)}</td>
      <td><b>${g.score ?? 0}</b></td>
      <td>${escapeHtml(g.finished_reason)}</td>
    </tr>
  `).join('');
}

document.getElementById('clear-history-btn').addEventListener('click', async () => {
  const confirmed = await showConfirm('¿Borrar todo el historial de puntuaciones?');
  if (!confirmed) return;
  await api.clearGames();
  loadHistory();
});
