'use strict';

// ===== STATE =====
let state = {
  user: null,
  tasks: {},
  goals: [],
  presets: [
    { id: 1, name: '25 / 5', focus: 25, break: 5 },
    { id: 2, name: '20 / 5', focus: 20, break: 5 },
    { id: 3, name: '50 / 10', focus: 50, break: 10 },
    { id: 4, name: '90 / 20', focus: 90, break: 20 },
  ],
  activePreset: 0,
  selectedDay: null,
  selectedPriority: 'normal',
  selectedColor: '#34d399',
  timer: { running: false, phase: 'focus', remaining: 25 * 60, total: 25 * 60, session: 1, interval: null },
  stats: { sessionsToday: 0, focusToday: 0, totalSessions: 0, bestStreak: 0, streak: 0 },
};

// ===== PERSISTENCE =====
function save() {
  try { localStorage.setItem('flowtime_state', JSON.stringify({ user: state.user, tasks: state.tasks, goals: state.goals, presets: state.presets, stats: state.stats })); } catch(e) {}
}

function load() {
  try {
    const raw = localStorage.getItem('flowtime_state');
    if (!raw) return;
    const saved = JSON.parse(raw);
    if (saved.user) state.user = saved.user;
    if (saved.tasks) state.tasks = saved.tasks;
    if (saved.goals) state.goals = saved.goals;
    if (saved.presets) state.presets = saved.presets;
    if (saved.stats) state.stats = saved.stats;
  } catch(e) {}
}

// ===== INIT =====
window.addEventListener('DOMContentLoaded', () => {
  load();
  state.selectedDay = todayKey();
  setTimeout(() => {
    document.getElementById('splash').style.opacity = '0';
    setTimeout(() => {
      document.getElementById('splash').classList.add('hidden');
      if (state.user) { showApp(); } else { document.getElementById('auth-screen').classList.remove('hidden'); }
    }, 400);
  }, 900);
  setupInstallPrompt();
});

function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

// ===== AUTH =====
function showSignup() {
  document.getElementById('login-form').classList.add('hidden');
  document.getElementById('signup-form').classList.remove('hidden');
}
function showLogin() {
  document.getElementById('signup-form').classList.add('hidden');
  document.getElementById('login-form').classList.remove('hidden');
}

function login() {
  const email = document.getElementById('login-email').value.trim();
  const pass = document.getElementById('login-password').value;
  if (!email || !pass) return shake('login-form');
  const key = 'ft_user_' + btoa(email);
  const stored = localStorage.getItem(key);
  if (!stored) return showError('No account found. Create one!');
  const user = JSON.parse(stored);
  if (user.password !== btoa(pass)) return showError('Wrong password');
  state.user = { name: user.name, email: user.email };
  save(); showApp();
}

function signup() {
  const name = document.getElementById('signup-name').value.trim();
  const email = document.getElementById('signup-email').value.trim();
  const pass = document.getElementById('signup-password').value;
  if (!name || !email || !pass) return shake('signup-form');
  const key = 'ft_user_' + btoa(email);
  localStorage.setItem(key, JSON.stringify({ name, email, password: btoa(pass) }));
  state.user = { name, email };
  save(); showApp();
}

function logout() {
  state.user = null; save();
  closeAllModals();
  document.getElementById('app').classList.add('hidden');
  document.getElementById('auth-screen').classList.remove('hidden');
  showLogin();
}

function showError(msg) {
  const el = document.createElement('div');
  el.style.cssText = 'position:fixed;top:20px;left:50%;transform:translateX(-50%);background:#E24B4A;color:white;padding:10px 20px;border-radius:10px;font-size:14px;font-weight:500;z-index:999;animation:fadeIn 0.2s ease';
  el.textContent = msg;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 2500);
}

function shake(id) {
  const el = document.getElementById(id);
  el.style.animation = 'none';
  el.offsetHeight;
  el.style.animation = 'shake 0.3s ease';
  setTimeout(() => el.style.animation = '', 300);
}

// ===== APP INIT =====
function showApp() {
  document.getElementById('auth-screen').classList.add('hidden');
  document.getElementById('app').classList.remove('hidden');
  updateGreeting();
  updateAvatar();
  renderDayStrip();
  renderTasks();
  renderPresets();
  renderGoals();
  updateStreakBadge();
  updateTimerDisplay();
  updateStats();
}

function updateGreeting() {
  const h = new Date().getHours();
  const g = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
  document.getElementById('greeting-text').textContent = g;
  const name = state.user?.name || 'there';
  document.getElementById('display-name').textContent = name;
}

function updateAvatar() {
  const name = state.user?.name || '?';
  const letter = name.charAt(0).toUpperCase();
  document.getElementById('user-avatar').textContent = letter;
  const el = document.getElementById('profile-avatar-lg');
  if (el) el.textContent = letter;
}

function updateStreakBadge() {
  document.getElementById('streak-count').textContent = state.stats.streak;
}

// ===== TABS =====
function switchTab(name, btn) {
  document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
  document.querySelectorAll('.page').forEach(p => { p.classList.remove('active'); p.style.display = 'none'; });
  if (btn) btn.classList.add('active');
  const page = document.getElementById('page-' + name);
  page.style.display = 'block';
  page.classList.add('active');
}

// ===== DAY STRIP =====
function renderDayStrip() {
  const strip = document.getElementById('day-strip');
  const days = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
  const today = new Date();
  strip.innerHTML = '';
  for (let i = -1; i <= 5; i++) {
    const d = new Date(today); d.setDate(today.getDate() + i);
    const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
    const pill = document.createElement('div');
    pill.className = 'day-pill' + (key === state.selectedDay ? ' active' : '') + (state.tasks[key]?.length ? ' has-tasks' : '');
    pill.innerHTML = `<div class="day-name">${days[d.getDay()]}</div><div class="day-num">${d.getDate()}</div><div class="day-dot"></div>`;
    pill.onclick = () => { state.selectedDay = key; renderDayStrip(); renderTasks(); };
    strip.appendChild(pill);
  }
}

// ===== TASKS =====
function renderTasks() {
  const list = document.getElementById('task-list');
  const empty = document.getElementById('no-tasks');
  const tasks = state.tasks[state.selectedDay] || [];
  const done = tasks.filter(t => t.done).length;

  document.getElementById('tasks-done').textContent = done;
  document.getElementById('tasks-total').textContent = tasks.length;
  const pct = tasks.length ? (done / tasks.length) * 100 : 0;
  document.getElementById('prog-bar-fill').style.width = pct + '%';

  if (!tasks.length) { list.innerHTML = ''; empty.classList.remove('hidden'); return; }
  empty.classList.add('hidden');
  list.innerHTML = '';
  const sorted = [...tasks].sort((a,b) => a.start.localeCompare(b.start));
  sorted.forEach((task, idx) => {
    const card = document.createElement('div');
    card.className = `task-card ${task.priority}${task.done ? ' done' : ''}`;
    card.innerHTML = `
      <div class="task-check ${task.done ? 'checked' : ''}" onclick="toggleTask('${task.id}')"></div>
      <div class="task-info">
        <div class="task-name">${task.title}</div>
        <div class="task-time">${task.start} – ${task.end}</div>
      </div>
      <span class="task-badge badge-${task.priority}">${task.priority}</span>
      <button class="task-delete" onclick="deleteTask('${task.id}')">✕</button>
    `;
    list.appendChild(card);
  });
}

function openAddTask() {
  document.getElementById('task-title-input').value = '';
  document.getElementById('task-start').value = '09:00';
  document.getElementById('task-end').value = '10:00';
  document.querySelectorAll('.priority-btn').forEach(b => b.classList.remove('active'));
  document.querySelector('.priority-btn[data-p="normal"]').classList.add('active');
  state.selectedPriority = 'normal';
  showModal('modal-task');
}

function addTask() {
  const title = document.getElementById('task-title-input').value.trim();
  const start = document.getElementById('task-start').value;
  const end = document.getElementById('task-end').value;
  if (!title) return;
  if (!state.tasks[state.selectedDay]) state.tasks[state.selectedDay] = [];
  state.tasks[state.selectedDay].push({ id: Date.now().toString(), title, start, end, priority: state.selectedPriority, done: false });
  save(); closeAllModals(); renderTasks(); renderDayStrip();
}

function toggleTask(id) {
  const tasks = state.tasks[state.selectedDay] || [];
  const t = tasks.find(t => t.id === id);
  if (t) { t.done = !t.done; }
  checkStreak(); save(); renderTasks();
}

function deleteTask(id) {
  state.tasks[state.selectedDay] = (state.tasks[state.selectedDay] || []).filter(t => t.id !== id);
  save(); renderTasks(); renderDayStrip();
}

function selectPriority(btn) {
  document.querySelectorAll('.priority-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  state.selectedPriority = btn.dataset.p;
}

// ===== TIMER =====
function renderPresets() {
  const row = document.getElementById('preset-row');
  row.innerHTML = '';
  state.presets.forEach((p, i) => {
    const chip = document.createElement('div');
    chip.className = 'preset-chip' + (i === state.activePreset ? ' active' : '');
    chip.textContent = p.name;
    chip.onclick = () => { state.activePreset = i; resetTimer(); renderPresets(); };
    row.appendChild(chip);
  });
}

function updateTimerDisplay() {
  const t = state.timer;
  const m = Math.floor(t.remaining / 60);
  const s = t.remaining % 60;
  document.getElementById('timer-time').textContent = `${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
  document.getElementById('timer-phase').textContent = t.phase === 'focus' ? 'Focus' : 'Break';
  document.getElementById('timer-session').textContent = `Session ${t.session}`;
  const circle = document.getElementById('ring-prog');
  const pct = t.remaining / t.total;
  const circumference = 2 * Math.PI * 96;
  circle.style.strokeDasharray = circumference;
  circle.style.strokeDashoffset = circumference * (1 - pct);
  if (t.phase === 'break') { circle.classList.add('break'); } else { circle.classList.remove('break'); }
}

function toggleTimer() {
  const t = state.timer;
  if (t.running) {
    clearInterval(t.interval); t.running = false;
    document.getElementById('start-label').textContent = 'Resume';
    document.getElementById('play-icon').innerHTML = '<polygon points="5 3 19 12 5 21 5 3"/>';
  } else {
    t.running = true;
    document.getElementById('start-label').textContent = 'Pause';
    document.getElementById('play-icon').innerHTML = '<rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/>';
    t.interval = setInterval(() => {
      t.remaining--;
      if (t.remaining <= 0) {
        if (t.phase === 'focus') {
          state.stats.sessionsToday++;
          state.stats.totalSessions++;
          state.stats.focusToday += state.presets[state.activePreset].focus;
          checkStreak();
          updateStats();
          t.phase = 'break';
          t.total = state.presets[state.activePreset].break * 60;
          t.remaining = t.total;
          notify('Break time!', 'Great work! Take a well-deserved break.');
        } else {
          t.phase = 'focus';
          t.session++;
          t.total = state.presets[state.activePreset].focus * 60;
          t.remaining = t.total;
          notify('Focus time!', 'Break over. Time to lock in!');
        }
      }
      updateTimerDisplay(); save();
    }, 1000);
  }
}

function resetTimer() {
  clearInterval(state.timer.interval);
  const preset = state.presets[state.activePreset];
  state.timer = { running: false, phase: 'focus', remaining: preset.focus * 60, total: preset.focus * 60, session: 1, interval: null };
  document.getElementById('start-label').textContent = 'Start';
  document.getElementById('play-icon').innerHTML = '<polygon points="5 3 19 12 5 21 5 3"/>';
  updateTimerDisplay();
}

function openAddPreset() {
  document.getElementById('preset-name-input').value = '';
  document.getElementById('preset-focus').value = '';
  document.getElementById('preset-break').value = '';
  showModal('modal-preset');
}

function addPreset() {
  const name = document.getElementById('preset-name-input').value.trim();
  const focus = parseInt(document.getElementById('preset-focus').value);
  const brk = parseInt(document.getElementById('preset-break').value);
  if (!name || !focus || !brk) return;
  state.presets.push({ id: Date.now(), name: `${name} (${focus}/${brk})`, focus, break: brk });
  save(); closeAllModals(); renderPresets();
}

function selectSound(btn) {
  document.querySelectorAll('.sound-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
}

function updateStats() {
  document.getElementById('sessions-today').textContent = state.stats.sessionsToday;
  const mins = state.stats.focusToday;
  document.getElementById('focus-today').textContent = mins >= 60 ? `${Math.floor(mins/60)}h ${mins%60}m` : `${mins}m`;
  document.getElementById('best-streak-disp').textContent = state.stats.bestStreak;
  document.getElementById('total-sessions').textContent = state.stats.totalSessions;
}

// ===== GOALS =====
function renderGoals() {
  const list = document.getElementById('goal-list');
  const empty = document.getElementById('no-goals');
  const summary = document.getElementById('goals-summary');

  const total = state.goals.length;
  const completed = state.goals.filter(g => g.milestones.every(m => m.done)).length;
  const inProgress = total - completed;

  summary.innerHTML = `
    <div class="gsummary-box"><div class="gsummary-num">${total}</div><div class="gsummary-lbl">Total</div></div>
    <div class="gsummary-box"><div class="gsummary-num">${inProgress}</div><div class="gsummary-lbl">Active</div></div>
    <div class="gsummary-box"><div class="gsummary-num">${completed}</div><div class="gsummary-lbl">Done</div></div>
  `;

  if (!total) { list.innerHTML = ''; empty.classList.remove('hidden'); return; }
  empty.classList.add('hidden');
  list.innerHTML = '';

  state.goals.forEach(goal => {
    const doneMil = goal.milestones.filter(m => m.done).length;
    const pct = goal.milestones.length ? Math.round((doneMil / goal.milestones.length) * 100) : 0;
    const daysLeft = goal.deadline ? Math.ceil((new Date(goal.deadline) - new Date()) / 86400000) : null;
    const deadlineText = daysLeft !== null ? (daysLeft < 0 ? 'Overdue' : daysLeft === 0 ? 'Due today' : `${daysLeft} days left`) : 'No deadline';

    const card = document.createElement('div');
    card.className = 'goal-card';
    card.innerHTML = `
      <div class="goal-card-top">
        <div class="goal-card-left">
          <div class="goal-name"><span class="goal-dot" style="background:${goal.color}"></span>${goal.title}</div>
          <div class="goal-deadline">${deadlineText}</div>
        </div>
        <div class="goal-pct" style="color:${goal.color}">${pct}%</div>
      </div>
      <div class="goal-track"><div class="goal-fill" style="width:${pct}%;background:${goal.color}"></div></div>
      <div class="milestones">
        ${goal.milestones.map((m,i) => `
          <div class="milestone-item ${m.done ? 'done' : ''}" onclick="toggleMilestone('${goal.id}',${i})">
            <div class="ms-circle">${m.done ? '✓' : ''}</div>
            <span>${m.text}</span>
          </div>
        `).join('')}
      </div>
      <div class="goal-actions">
        <button class="goal-action-btn danger" onclick="deleteGoal('${goal.id}')">Delete</button>
      </div>
    `;
    list.appendChild(card);
  });
}

function openAddGoal() {
  document.getElementById('goal-title-input').value = '';
  document.getElementById('goal-deadline').value = '';
  document.getElementById('goal-milestones').value = '';
  document.querySelectorAll('.color-dot').forEach(d => d.classList.remove('active'));
  document.querySelector('.color-dot[data-color="#34d399"]').classList.add('active');
  state.selectedColor = '#34d399';
  showModal('modal-goal');
}

function addGoal() {
  const title = document.getElementById('goal-title-input').value.trim();
  const deadline = document.getElementById('goal-deadline').value;
  const milestonesRaw = document.getElementById('goal-milestones').value;
  if (!title) return;
  const milestones = milestonesRaw.split('\n').map(m => m.trim()).filter(Boolean).map(text => ({ text, done: false }));
  if (state.goals.length >= 7) return showError('Free plan: up to 7 goals. Upgrade for unlimited!');
  state.goals.push({ id: Date.now().toString(), title, deadline, color: state.selectedColor, milestones });
  save(); closeAllModals(); renderGoals();
}

function toggleMilestone(goalId, idx) {
  const goal = state.goals.find(g => g.id === goalId);
  if (goal) { goal.milestones[idx].done = !goal.milestones[idx].done; }
  save(); renderGoals();
}

function deleteGoal(id) {
  state.goals = state.goals.filter(g => g.id !== id);
  save(); renderGoals();
}

function selectColor(btn) {
  document.querySelectorAll('.color-dot').forEach(d => d.classList.remove('active'));
  btn.classList.add('active');
  state.selectedColor = btn.dataset.color;
}

// ===== PROFILE =====
function showProfile() {
  document.getElementById('profile-name-input').value = state.user?.name || '';
  document.getElementById('profile-email-input').value = state.user?.email || '';
  updateAvatar();
  showModal('modal-profile');
}

function saveProfile() {
  const name = document.getElementById('profile-name-input').value.trim();
  if (name && state.user) { state.user.name = name; }
  save(); updateGreeting(); updateAvatar(); closeAllModals();
}

// ===== STREAK =====
function checkStreak() {
  const todayStr = new Date().toDateString();
  const lastActive = state.stats.lastActiveDay;
  if (lastActive === todayStr) return;
  const yesterday = new Date(); yesterday.setDate(yesterday.getDate() - 1);
  if (lastActive === yesterday.toDateString()) {
    state.stats.streak++;
  } else {
    state.stats.streak = 1;
  }
  state.stats.lastActiveDay = todayStr;
  if (state.stats.streak > state.stats.bestStreak) state.stats.bestStreak = state.stats.streak;
  updateStreakBadge(); updateStats();
}

// ===== MODALS =====
function showModal(id) {
  document.getElementById('modal-overlay').classList.remove('hidden');
  document.querySelectorAll('.modal').forEach(m => m.classList.add('hidden'));
  document.getElementById(id).classList.remove('hidden');
}

function closeAllModals() {
  document.getElementById('modal-overlay').classList.add('hidden');
}

function closeModal(e) {
  if (e.target === document.getElementById('modal-overlay')) closeAllModals();
}

// ===== NOTIFICATIONS =====
function notify(title, body) {
  if (!('Notification' in window)) return;
  if (Notification.permission === 'granted') {
    new Notification(title, { body, icon: 'icons/icon-192.png' });
  } else if (Notification.permission !== 'denied') {
    Notification.requestPermission().then(p => { if (p === 'granted') new Notification(title, { body }); });
  }
}

// ===== PWA INSTALL =====
let deferredPrompt = null;
function setupInstallPrompt() {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault(); deferredPrompt = e;
    const banner = document.getElementById('install-banner');
    if (!localStorage.getItem('ft_install_dismissed')) banner.classList.remove('hidden');
  });
}
function installApp() {
  if (deferredPrompt) { deferredPrompt.prompt(); deferredPrompt.userChoice.then(() => { deferredPrompt = null; dismissInstall(); }); }
}
function dismissInstall() {
  document.getElementById('install-banner').classList.add('hidden');
  localStorage.setItem('ft_install_dismissed', '1');
}

// ===== SERVICE WORKER =====
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
