import { initAudio, toggleMute, sfx } from './audio.js';
import { THEMES, fetchBatchFromGemini, getNextQuestion, popNextLevelConfig } from './ai-director.js';
import { PlatformerStage, Match3Stage, PuzzleStage, ChestStage, DoodleStage } from './stages.js';

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');

const state = {
  started: false,
  cycle: 1,
  stage: 1,
  hp: 3,
  maxHp: 5,
  shield: 0,
  xp: 0,
  paused: true,
  theme: THEMES[0],
  enemySpeed: 2.2,
  activeQuestion: null,
  activeTrigger: null
};

const keys = { left: false, right: false };

/* =========================================================
   1. HELPER VISIBILITAS & HUD
   ========================================================= */
function showEl(id) {
  const el = document.getElementById(id);
  if (el) el.classList.remove('hidden');
}

function hideEl(id) {
  const el = document.getElementById(id);
  if (el) el.classList.add('hidden');
}

function isModalOpen(id) {
  const el = document.getElementById(id);
  return el && !el.classList.contains('hidden');
}

function clearMovementKeys() {
  keys.left = false;
  keys.right = false;
  document.getElementById('ctrl-left')?.classList.remove('pressed');
  document.getElementById('ctrl-right')?.classList.remove('pressed');
}

function setAIStatus(text, cls = '') {
  const el = document.getElementById('ai-status');
  if (!el) return;
  el.innerText = text;
  el.className = cls ? `ai-status ${cls}` : 'ai-status';
}

function updateHUD() {
  document.getElementById('btn-stage-picker').innerText = `🌍 C${state.cycle} • Stage ${state.stage}/5`;
  document.getElementById('hud-hp').innerText = state.hp > 0 ? '❤️'.repeat(state.hp) : '💀';

  const shieldEl = document.getElementById('hud-shield');
  if (state.shield > 0) {
    shieldEl.classList.remove('hidden');
    shieldEl.innerText = `🛡️ ${state.shield}`;
  } else {
    shieldEl.classList.add('hidden');
  }

  document.getElementById('hud-xp').innerText = `⭐ ${state.xp} XP`;
}

function triggerGameOver() {
  state.paused = true;
  clearMovementKeys();
  sfx.gameOver();
  document.getElementById('gameover-summary').innerText =
    `Kamu bertahan hingga Cycle ${state.cycle} • Stage ${state.stage}/5 dengan total ${state.xp} XP.`;
  showEl('gameover-modal');
}

function takeDamage(immediateGameOver = true) {
  if (state.shield > 0) {
    state.shield--;
    sfx.box();
    updateHUD();
    return;
  }

  state.hp = Math.max(0, state.hp - 1);
  sfx.hurt();
  updateHUD();

  if (state.hp <= 0 && immediateGameOver) {
    triggerGameOver();
  }
}

/* =========================================================
   2. MANAJEMEN PERPINDAHAN 5 STAGE
   ========================================================= */
function startStage(stageNum) {
  state.stage = stageNum;
  state.paused = false;
  clearMovementKeys();

  // Sembunyikan semua tampilan stage sebelum mengaktifkan stage tujuan
  hideEl('view-canvas');
  hideEl('view-match3');
  hideEl('view-puzzle');
  hideEl('view-chest');
  hideEl('arcade-controls');
  canvas.classList.remove('doodle-mode');

  updateHUD();
  const banner = document.getElementById('stage-banner');

  if (stageNum === 1) {
    canvas.width = 820;
    canvas.height = 420;
    showEl('view-canvas');
    showEl('arcade-controls');
    showEl('ctrl-jump');
    PlatformerStage.init(state, popNextLevelConfig());
    banner.innerText = `Stage 1 (Sky Ruins) • Tema: ${state.theme.themeName} • Double Jump aktif! Tabrak orb [?]`;
  } else if (stageNum === 2) {
    showEl('view-match3');
    Match3Stage.init(state, {
      sfx,
      onWin: () => {
        state.xp += 120;
        updateHUD();
        triggerQuiz('stage2_clear', 'TIU');
      },
      onOutOfMoves: () => {
        triggerQuiz('m3_second_chance', 'TIU');
      }
    });
    banner.innerText = `Stage 2 (Diamond Crush) • Capai target skor permata sebelum langkah habis!`;
  } else if (stageNum === 3) {
    showEl('view-puzzle');
    const bypassBtn = document.getElementById('btn-puzzle-bypass');
    bypassBtn.disabled = false;
    PuzzleStage.init(state, {
      sfx,
      onWin: () => {
        state.xp += 130;
        updateHUD();
        triggerQuiz('stage3_clear', 'TWK');
      }
    });
    banner.innerText = `Stage 3 (Cipher Puzzle) • Urutkan angka 1–8 untuk membuka segel keamanan!`;
  } else if (stageNum === 4) {
    showEl('view-chest');
    ChestStage.reset();
    const chestBtn = document.getElementById('btn-open-chest');
    chestBtn.disabled = false;
    banner.innerText = `Stage 4 (Mystery Chest) • Jawab Soal TKP: Poin 5 membuka Mythic Relic!`;
  } else if (stageNum === 5) {
    canvas.width = 460;
    canvas.height = 580;
    showEl('view-canvas');
    canvas.classList.add('doodle-mode');
    showEl('arcade-controls');
    hideEl('ctrl-jump'); // Otomatis memantul saat menyentuh pijakan
    DoodleStage.init(state, canvas);
    banner.innerText = `Stage 5 (Skyward Jump) • Capai puncak ${DoodleStage.targetHeight}m! Sentuh bintang [?] untuk Rocket Boost!`;
  }
}

function advanceToNextStage() {
  sfx.clear();
  if (state.stage < 5) {
    startStage(state.stage + 1);
  } else {
    state.cycle++;
    startStage(1);
  }
}

function startNewGame() {
  initAudio();
  state.started = true;
  state.cycle = 1;
  state.stage = 1;
  state.hp = 3;
  state.shield = 0;
  state.xp = 0;

  hideEl('start-screen');
  hideEl('gameover-modal');
  showEl('top-hud');
  showEl('arena-container');

  startStage(1);
  if (localStorage.getItem('skd_gemini_key')) {
    fetchBatchFromGemini(setAIStatus);
  }
}

/* =========================================================
   3. SISTEM KUIS SKD (TWK, TIU, & SKORING TKP 1–5)
   ========================================================= */
function triggerQuiz(triggerType, preferredCat = null) {
  if (isModalOpen('quiz-modal')) return;

  state.paused = true;
  clearMovementKeys();
  state.activeTrigger = triggerType;

  const q = getNextQuestion(preferredCat, setAIStatus);
  state.activeQuestion = q;

  document.getElementById('quiz-category').innerText = q.category;
  document.getElementById('quiz-source').innerText = q.source || '✨ Gemini AI';
  document.getElementById('quiz-question').innerText = q.question;

  hideEl('quiz-explanation');
  const nextBtn = document.getElementById('btn-quiz-next');
  nextBtn.innerText = 'Lanjut Petualangan ▶';
  hideEl('btn-quiz-next');

  const optContainer = document.getElementById('quiz-options');
  optContainer.innerHTML = '';

  q.options.forEach((optText, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'opt-btn';
    btn.innerText = optText;
    btn.addEventListener('click', () => handleAnswer(idx));
    optContainer.appendChild(btn);
  });

  showEl('quiz-modal');
}

function handleAnswer(selectedIdx) {
  const q = state.activeQuestion;
  const buttons = document.querySelectorAll('#quiz-options .opt-btn');
  buttons.forEach(b => {
    b.disabled = true;
  });

  const isTKP = q.category.toUpperCase().includes('TKP') && Array.isArray(q.tkpScores);
  let feedback = '';

  if (isTKP) {
    const score = q.tkpScores[selectedIdx] || 1;
    buttons[selectedIdx]?.classList.add(score === 5 ? 'correct' : score >= 3 ? 'tkp-mid' : 'wrong');

    const bestIdx = q.tkpScores.indexOf(5);
    if (bestIdx >= 0 && buttons[bestIdx]) {
      buttons[bestIdx].classList.add('correct');
    }

    if (state.activeTrigger === 'chest_tkp') {
      if (score === 5) {
        ChestStage.unlock(3);
        state.xp += 200;
        state.shield++;
        if (state.hp < state.maxHp) state.hp++;
        sfx.chest();
        feedback = `👑 MYTHIC RELIC TERBUKA (Poin 5/5)! +200 XP, +1 🛡️ Shield & +1 ❤️ HP!`;
      } else if (score >= 3) {
        ChestStage.unlock(2);
        state.xp += 100;
        if (state.hp < state.maxHp) state.hp++;
        sfx.chest();
        feedback = `🧰 GOLDEN VAULT TERBUKA (Poin ${score}/5)! +100 XP & +1 ❤️ HP!`;
      } else {
        ChestStage.unlock(1);
        takeDamage(false);
        feedback = `📦 WOODEN CRATE TRAP (Poin ${score}/5)! Terkena jebakan -1 ❤️ HP!`;
      }
    } else if (score === 5) {
      state.xp += 120;
      sfx.correct();
      feedback = `🏆 Poin TKP Sempurna (5/5)! +120 XP!`;
    } else if (score >= 3) {
      state.xp += score * 20;
      sfx.coin();
      feedback = `👍 Poin TKP (${score}/5)! +${score * 20} XP.`;
    } else {
      takeDamage(false);
      feedback = `⚠️ Poin TKP Rendah (${score}/5)! -1 ❤️ HP.`;
    }
  } else {
    const isCorrect = selectedIdx === q.correctIndex;
    buttons[selectedIdx]?.classList.add(isCorrect ? 'correct' : 'wrong');
    if (!isCorrect && buttons[q.correctIndex]) {
      buttons[q.correctIndex].classList.add('correct');
    }

    if (isCorrect) {
      state.xp += 100;
      sfx.correct();
      feedback = `✅ Jawaban Tepat! +100 XP!`;

      if (state.activeTrigger === 'm3_second_chance') {
        Match3Stage.moves += 5;
        Match3Stage.render();
        feedback += ` Bonus +5 Langkah di Diamond Crush!`;
      } else if (state.activeTrigger === 'doodle_star') {
        DoodleStage.boostTimer = 50;
        feedback += ` 🚀 Rocket Boost Aktif!`;
      }
    } else {
      takeDamage(false);
      feedback = `❌ Kurang Tepat! -1 ❤️ HP.`;

      if (state.activeTrigger === 'm3_second_chance') {
        Match3Stage.moves += 3;
        Match3Stage.render();
        feedback += ` Dapat +3 langkah darurat untuk melanjutkan.`;
      }
    }
  }

  updateHUD();

  const expBox = document.getElementById('quiz-explanation');
  expBox.innerHTML = `<strong>${feedback}</strong><br><br>💡 <b>Pembahasan:</b> ${q.explanation}`;
  showEl('quiz-explanation');

  const nextBtn = document.getElementById('btn-quiz-next');
  if (state.hp <= 0) {
    nextBtn.innerText = 'Lihat Hasil Akhir 💀';
  }
  showEl('btn-quiz-next');
}

function closeQuiz() {
  hideEl('quiz-modal');

  if (state.hp <= 0) {
    triggerGameOver();
    return;
  }

  const trigger = state.activeTrigger;
  state.activeTrigger = null;
  state.paused = false;

  if (
    trigger === 'stage1_clear' ||
    trigger === 'stage2_clear' ||
    trigger === 'stage3_clear' ||
    trigger === 'puzzle_bypass' ||
    trigger === 'chest_tkp' ||
    trigger === 'stage5_clear'
  ) {
    advanceToNextStage();
  }
}

/* =========================================================
   4. KONTROL KEYBOARD & TOMBOL VIRTUAL LAYAR SENTUH
   ========================================================= */
window.addEventListener('blur', clearMovementKeys);

window.addEventListener('keydown', e => {
  if (!state.started || state.paused) return;

  if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
    keys.left = true;
    document.getElementById('ctrl-left')?.classList.add('pressed');
  }
  if (e.code === 'ArrowRight' || e.code === 'KeyD') {
    keys.right = true;
    document.getElementById('ctrl-right')?.classList.add('pressed');
  }
  if ((e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'Space') && !e.repeat) {
    e.preventDefault();
    initAudio();
    if (state.stage === 1) {
      PlatformerStage.jump(sfx);
    }
  }
});

window.addEventListener('keyup', e => {
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
    keys.left = false;
    document.getElementById('ctrl-left')?.classList.remove('pressed');
  }
  if (e.code === 'ArrowRight' || e.code === 'KeyD') {
    keys.right = false;
    document.getElementById('ctrl-right')?.classList.remove('pressed');
  }
});

function bindVirtualControl(id, action) {
  const el = document.getElementById(id);
  if (!el) return;

  const start = e => {
    e.preventDefault();
    if (!state.started || state.paused) return;
    initAudio();
    el.classList.add('pressed');
    if (action === 'jump') {
      if (state.stage === 1) PlatformerStage.jump(sfx);
    } else {
      keys[action] = true;
    }
  };

  const end = e => {
    e.preventDefault();
    el.classList.remove('pressed');
    if (action !== 'jump') {
      keys[action] = false;
    }
  };

  el.addEventListener('touchstart', start, { passive: false });
  el.addEventListener('touchend', end, { passive: false });
  el.addEventListener('touchcancel', end, { passive: false });
  el.addEventListener('mousedown', start);
  el.addEventListener('mouseup', end);
  el.addEventListener('mouseleave', end);
}

bindVirtualControl('ctrl-left', 'left');
bindVirtualControl('ctrl-right', 'right');
bindVirtualControl('ctrl-jump', 'jump');

/* =========================================================
   5. EVENT LISTENER TOMBOL UI & MODAL
   ========================================================= */
document.getElementById('btn-start-game').addEventListener('click', startNewGame);
document.getElementById('btn-restart-game').addEventListener('click', startNewGame);

document.getElementById('btn-mute').addEventListener('click', () => {
  const muted = toggleMute();
  document.getElementById('btn-mute').innerText = muted ? '🔇' : '🔊';
});

document.getElementById('btn-quiz-next').addEventListener('click', closeQuiz);

document.getElementById('btn-puzzle-bypass').addEventListener('click', e => {
  e.currentTarget.disabled = true;
  triggerQuiz('puzzle_bypass');
});

document.getElementById('btn-open-chest').addEventListener('click', e => {
  e.currentTarget.disabled = true;
  triggerQuiz('chest_tkp', 'TKP');
});

// Modal Navigasi Stage
document.getElementById('btn-stage-picker').addEventListener('click', () => {
  if (isModalOpen('quiz-modal') || isModalOpen('gameover-modal')) return;
  state.paused = true;
  clearMovementKeys();
  showEl('picker-modal');
});

document.getElementById('btn-close-picker').addEventListener('click', () => {
  hideEl('picker-modal');
  if (state.started && !isModalOpen('quiz-modal') && !isModalOpen('gameover-modal')) {
    state.paused = false;
  }
});

document.querySelectorAll('[data-pick-stage]').forEach(btn => {
  btn.addEventListener('click', () => {
    const stageNum = Number(btn.getAttribute('data-pick-stage'));
    hideEl('picker-modal');
    startStage(stageNum);
  });
});

// Modal Pengaturan Gemini AI
function openSettingsModal() {
  if (isModalOpen('quiz-modal')) return;
  state.paused = true;
  clearMovementKeys();
  document.getElementById('input-api-key').value = localStorage.getItem('skd_gemini_key') || '';
  document.getElementById('select-model').value = localStorage.getItem('skd_gemini_model') || 'gemini-3.5-flash';
  hideEl('settings-feedback');
  showEl('settings-modal');
}

function closeSettingsModal() {
  hideEl('settings-modal');
  if (state.started && !isModalOpen('quiz-modal') && !isModalOpen('gameover-modal')) {
    state.paused = false;
  }
}

document.getElementById('btn-open-settings-start').addEventListener('click', openSettingsModal);
document.getElementById('btn-open-settings').addEventListener('click', openSettingsModal);
document.getElementById('btn-close-settings').addEventListener('click', closeSettingsModal);

document.getElementById('btn-save-settings').addEventListener('click', async () => {
  const saveBtn = document.getElementById('btn-save-settings');
  const feedbackEl = document.getElementById('settings-feedback');
  const key = document.getElementById('input-api-key').value.trim();
  const model = document.getElementById('select-model').value;

  if (key) {
    localStorage.setItem('skd_gemini_key', key);
  } else {
    localStorage.removeItem('skd_gemini_key');
  }
  localStorage.setItem('skd_gemini_model', model);

  saveBtn.disabled = true;
  saveBtn.innerText = '⏳ Menghubungkan ke Gemini...';

  const result = await fetchBatchFromGemini(setAIStatus);

  feedbackEl.innerText = result.message;
  feedbackEl.className = `settings-feedback ${result.ok ? 'ok' : 'err'}`;
  showEl('settings-feedback');

  saveBtn.disabled = false;
  saveBtn.innerText = '💾 Simpan & Hubungkan AI';
});

/* =========================================================
   6. MAIN ANIMATION LOOP (60 FPS)
   ========================================================= */
function gameLoop() {
  if (state.started && !state.paused) {
    if (state.stage === 1) {
      PlatformerStage.update(state, keys, canvas, {
        sfx,
        onDamage: () => takeDamage(true),
        onQuiz: triggerQuiz,
        onHudUpdate: updateHUD
      });
      PlatformerStage.draw(ctx, canvas, state);
    } else if (state.stage === 5) {
      DoodleStage.update(state, keys, canvas, {
        sfx,
        onDamage: () => takeDamage(true),
        onQuiz: triggerQuiz,
        onWin: () => {
          state.xp += 200;
          updateHUD();
          triggerQuiz('stage5_clear');
        }
      });
      DoodleStage.draw(ctx, canvas, state);
    }
  }

  requestAnimationFrame(gameLoop);
}

// Mulai loop render (menunggu klik tombol Mulai Petualangan)
requestAnimationFrame(gameLoop);