const WS_URL = `ws://${location.host}/ws`;
const INTERVAL = 5; // seconds

let ws = null;
let countdownVal = INTERVAL;
let countdownTimer = null;

// DOM refs
const wsLabel   = document.getElementById('ws-label');
const wsDot     = document.getElementById('ws-dot');
const descText  = document.getElementById('description-text');
const objList   = document.getElementById('objects-list');
const cameraImg = document.getElementById('camera-img');
const noFeed    = document.getElementById('no-feed');
const scanOvl   = document.getElementById('scan-overlay');
const progBar   = document.getElementById('progress-bar');
const countdown = document.getElementById('countdown');
const btnAnalyze= document.getElementById('btn-analyze');
const btnAudio  = document.getElementById('btn-audio');
const connOvl   = document.getElementById('conn-overlay');
const connMsg   = document.getElementById('conn-msg');
const frameTs   = document.getElementById('frame-ts');

let audioEnabled = false;

// ── WebSocket ──────────────────────────────────
function connect() {
  ws = new WebSocket(WS_URL);

  ws.onopen = () => {
    wsDot.className = 'dot on';
    wsLabel.textContent = 'Live';
    connOvl.classList.add('hidden');
    showToast('Connected to Netra AI');
    startCountdown();
  };

  ws.onclose = () => {
    wsDot.className = 'dot err';
    wsLabel.textContent = 'Reconnecting…';
    connOvl.classList.remove('hidden');
    connMsg.textContent = 'Connection lost. Reconnecting…';
    stopCountdown();
    setTimeout(connect, 3000);
  };

  ws.onerror = () => {};

  ws.onmessage = (e) => {
    const msg = JSON.parse(e.data);
    if (msg.type === 'analysis') {
      renderAnalysis(msg.data, true);
    }
    else if (msg.type === 'history') {
      msg.data.forEach(d => renderAnalysis(d, false));
    }
  };
}

// ── Render Analysis ────────────────────────────
function renderAnalysis(data, isNew) {
  // Update UI state
  noFeed.style.display = 'none';
  frameTs.textContent = data.timestamp;

  if (isNew && cameraImg.src.indexOf('/video_feed') === -1) {
    cameraImg.src = '/video_feed';
  }

  // Description
  descText.classList.remove('loading');
  descText.textContent = data.description || 'No description.';

  // Objects
  objList.innerHTML = '';
  const objs = data.objects || [];
  if (objs.length === 0) {
    objList.innerHTML = '<span class="obj-tag" style="opacity:.35">None detected</span>';
  } else {
    objs.forEach((o, i) => {
      const tag = document.createElement('span');
      tag.className = 'obj-tag';
      tag.textContent = o;
      tag.style.animationDelay = (i * 0.04) + 's';
      objList.appendChild(tag);
    });
  }

  // Overlay bounding boxes if available
  if (data.boxes && window.drawBoxes) {
      window.drawBoxes(data.boxes);
  }

  // Scan flash and reset countdown
  if (isNew) {
    triggerScan();
    resetCountdown();
    
    if (data.is_scene_change) {
       showToast("Scene change detected");
       // Frontend TTS
       if (audioEnabled && 'speechSynthesis' in window && data.description) {
           window.speechSynthesis.cancel(); // stop any ongoing speech
           let ut = new SpeechSynthesisUtterance(data.description);
           ut.rate = 1.0;
           window.speechSynthesis.speak(ut);
       } else if (!audioEnabled) {
           showToast("Audio disabled. Click 'Enable Audio' at the top.");
       }
    }
  }

  // History
  if (isNew) prependHistory(data);
}

// ── Scan animation ─────────────────────────────
function triggerScan() {
  scanOvl.classList.add('active');
  setTimeout(() => scanOvl.classList.remove('active'), 1400);
}

// ── Countdown / progress bar ───────────────────
function startCountdown() {
  resetCountdown();
}

function resetCountdown() {
  countdownVal = INTERVAL;
  updateCountdownUI();
  if (countdownTimer) clearInterval(countdownTimer);
  countdownTimer = setInterval(() => {
    countdownVal = Math.max(0, countdownVal - 0.25);
    updateCountdownUI();
    if (countdownVal === 0) countdownVal = INTERVAL; 
  }, 250);
}

function stopCountdown() {
  if (countdownTimer) clearInterval(countdownTimer);
}

function updateCountdownUI() {
  const pct = ((INTERVAL - countdownVal) / INTERVAL) * 100;
  progBar.style.width = pct + '%';
  countdown.textContent = Math.ceil(countdownVal);
}

// ── History ────────────────────────────────────
function prependHistory(data) {
  const item = document.createElement('div');
  item.className = 'hist-item';
  item.innerHTML = `
    <div class="hist-time">⬤ ${data.timestamp} ${data.is_scene_change ? "(Scene Changed)" : ""}</div>
    <div class="hist-desc">${data.description || '—'}</div>
    <div class="hist-objs">${(data.objects||[]).slice(0,6).map(o=>`<span class="hist-tag">${o}</span>`).join('')}</div>
  `;
  item.addEventListener('click', () => {
    if (data.image_b64) {
      cameraImg.src = 'data:image/jpeg;base64,' + data.image_b64;
      descText.textContent = data.description;
      objList.innerHTML = '';
      (data.objects||[]).forEach(o => {
        const t = document.createElement('span'); t.className='obj-tag'; t.textContent=o; objList.appendChild(t);
      });
      if (data.boxes && window.drawBoxes) window.drawBoxes(data.boxes);
    }
  });
  histList.prepend(item);

  while (histList.children.length > 20) histList.removeChild(histList.lastChild);
}

// ── Manual trigger ──────────────────────────────
btnAnalyze.addEventListener('click', () => {
  if (!ws || ws.readyState !== WebSocket.OPEN) { showToast('Not connected'); return; }
  btnAnalyze.disabled = true;
  btnAnalyze.textContent = 'Analyzing…';
  triggerScan();
  ws.send(JSON.stringify({ action: 'analyze' }));
  setTimeout(() => {
    btnAnalyze.disabled = false;
    btnAnalyze.textContent = '⚡ Analyze Now';
  }, 3000);
});

btnAudio.addEventListener('click', () => {
  if (!audioEnabled) {
    audioEnabled = true;
    btnAudio.textContent = '🔊 Audio On';
    btnAudio.style.borderColor = 'var(--accent2)';
    btnAudio.style.color = 'var(--accent2)';
    
    // Play a silent utterance to unlock the Web Speech API on iOS/Chrome
    if ('speechSynthesis' in window) {
      let ut = new SpeechSynthesisUtterance("");
      window.speechSynthesis.speak(ut);
      showToast('Audio descriptions enabled!');
    }
  } else {
    audioEnabled = false;
    btnAudio.textContent = '🔇 Enable Audio';
    btnAudio.style.borderColor = 'var(--accent)';
    btnAudio.style.color = 'var(--text)';
    window.speechSynthesis.cancel();
    showToast('Audio descriptions muted.');
  }
});

// ── Toast ──────────────────────────────────────
let toastTimer = null;
function showToast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2800);
}

// ── Start ──────────────────────────────────────
connect();
