const voiceSelect = document.getElementById("voice");
const micBtn = document.getElementById("mic");
const listenBtn = document.getElementById("listen");
const statusEl = document.getElementById("status");
const logEl = document.getElementById("log");
const titleEl = document.getElementById("title");
const faceEl = document.getElementById("face");

// Raw Piper voice id → display character. Anything missing falls back to the
// raw name.
const CHARACTERS = {
  "en_US-amy-medium":   { label: "Claudia-1", face: "claudia1" },
  "en_GB-alba-medium":  { label: "Claudia-2", face: "claudia2" },
  "en_US-ryan-high":    { label: "Claudy-1",  face: "claudy1"  },
  "en_GB-alan-medium":  { label: "Claudy-2",  face: "claudy2"  },
};

const FACES = {
  // warm US blonde
  claudia1: `
    <svg viewBox="0 0 100 100">
      <ellipse cx="50" cy="58" rx="40" ry="42" fill="#f4d27a"/>
      <ellipse cx="50" cy="58" rx="27" ry="31" fill="#fbd6b9"/>
      <path d="M23 48 Q30 24 50 24 Q70 24 77 48 Q63 38 50 40 Q37 38 23 48Z" fill="#f4d27a"/>
      <circle cx="40" cy="55" r="2.6" fill="#3b7bbf"/>
      <circle cx="60" cy="55" r="2.6" fill="#3b7bbf"/>
      <ellipse class="mouth" cx="50" cy="72" rx="5" ry="1.6" fill="#d1577b"/>
    </svg>`,

  // dark bob, British
  claudia2: `
    <svg viewBox="0 0 100 100">
      <ellipse cx="50" cy="58" rx="38" ry="41" fill="#2f211f"/>
      <ellipse cx="50" cy="59" rx="26" ry="30" fill="#e7bfa2"/>
      <path d="M24 50 Q30 26 50 26 Q70 26 76 50 Q62 39 50 41 Q38 39 24 50Z" fill="#2f211f"/>
      <circle cx="40" cy="56" r="2.6" fill="#3c9a4a"/>
      <circle cx="60" cy="56" r="2.6" fill="#3c9a4a"/>
      <ellipse class="mouth" cx="50" cy="73" rx="5" ry="1.6" fill="#b93635"/>
    </svg>`,

  // US brown-haired guy
  claudy1: `
    <svg viewBox="0 0 100 100">
      <ellipse cx="50" cy="58" rx="28" ry="32" fill="#d89e74"/>
      <path d="M22 44 Q30 22 50 22 Q70 22 78 44 L78 50 Q60 38 50 41 Q40 38 22 50 Z" fill="#5a3a22"/>
      <circle cx="40" cy="56" r="2.4" fill="#6b4a2a"/>
      <circle cx="60" cy="56" r="2.4" fill="#6b4a2a"/>
      <ellipse class="mouth" cx="50" cy="73" rx="5" ry="1.4" fill="#a04a48"/>
    </svg>`,

  // British glasses guy
  claudy2: `
    <svg viewBox="0 0 100 100">
      <ellipse cx="50" cy="58" rx="28" ry="32" fill="#d39e78"/>
      <circle cx="34" cy="32" r="9" fill="#2a1a10"/>
      <circle cx="45" cy="26" r="9" fill="#2a1a10"/>
      <circle cx="55" cy="26" r="9" fill="#2a1a10"/>
      <circle cx="66" cy="32" r="9" fill="#2a1a10"/>
      <circle cx="40" cy="56" r="6" fill="none" stroke="#111418" stroke-width="1.6"/>
      <circle cx="60" cy="56" r="6" fill="none" stroke="#111418" stroke-width="1.6"/>
      <line x1="46" y1="56" x2="54" y2="56" stroke="#111418" stroke-width="1.6"/>
      <circle cx="40" cy="56" r="1.8" fill="#3a2a1a"/>
      <circle cx="60" cy="56" r="1.8" fill="#3a2a1a"/>
      <ellipse class="mouth" cx="50" cy="74" rx="5" ry="1.4" fill="#8f4644"/>
    </svg>`,

  // fallback (used for any unrecognized voice)
  default: `
    <svg viewBox="0 0 100 100">
      <circle cx="50" cy="52" r="34" fill="#2a3141"/>
      <circle cx="40" cy="50" r="2.6" fill="#c7d0e0"/>
      <circle cx="60" cy="50" r="2.6" fill="#c7d0e0"/>
      <ellipse class="mouth" cx="50" cy="70" rx="5" ry="1.6" fill="#c7d0e0"/>
    </svg>`,
};

// VAD tuning. Tweak if pickup is too hot or too quiet.
const SPEECH_RMS = 0.015;
const MIN_SPEECH_MS = 400;
const TRAILING_SILENCE_MS = 1100;
const MAX_UTTERANCE_MS = 20000;

const history = [];
let recorder = null;
let stream = null;
let audioCtx = null;
let analyser = null;
let chunks = [];
let recording = false;
let listenMode = false;
let vadTimer = null;
let speechStartedAt = 0;
let lastSpeechAt = 0;
let utteranceStartedAt = 0;
let currentAudio = null;

function setStatus(text) { statusEl.textContent = text; }

function appendTurn(who, text) {
  const el = document.createElement("div");
  el.className = `turn ${who}`;
  const who_label = who === "user" ? "you" : (characterFor(voiceSelect.value).label.toLowerCase());
  el.innerHTML = `<span class="who">${who_label}</span>`;
  el.appendChild(document.createTextNode(text));
  logEl.appendChild(el);
  logEl.scrollTop = logEl.scrollHeight;
}

function characterFor(voiceId) {
  return CHARACTERS[voiceId] || { label: voiceId, face: "default" };
}

function applyCharacter() {
  const c = characterFor(voiceSelect.value);
  titleEl.textContent = c.label;
  document.title = `${c.label} · pi-agent`;
  faceEl.innerHTML = FACES[c.face] || FACES.default;
  faceEl.classList.remove("talking");
}

function setTalking(on) {
  faceEl.classList.toggle("talking", !!on);
}

async function loadVoices() {
  const res = await fetch("/api/voices");
  const { voices } = await res.json();
  if (!voices.length) {
    setStatus("no voices installed — run ./download_voices.sh");
    micBtn.disabled = true;
    listenBtn.disabled = true;
    return;
  }
  // Sort so our labeled characters come first, in Claudia-1/2, Claudy-1/2 order.
  const preferred = ["en_US-amy-medium", "en_GB-alba-medium", "en_US-ryan-high", "en_GB-alan-medium"];
  const ordered = [
    ...preferred.filter((v) => voices.includes(v)),
    ...voices.filter((v) => !preferred.includes(v)),
  ];
  for (const v of ordered) {
    const opt = document.createElement("option");
    opt.value = v;
    opt.textContent = characterFor(v).label;
    voiceSelect.appendChild(opt);
  }
  applyCharacter();
}

voiceSelect.addEventListener("change", applyCharacter);

// --- mic / recording plumbing ---

async function openMic() {
  if (stream) return;
  stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  const source = audioCtx.createMediaStreamSource(stream);
  analyser = audioCtx.createAnalyser();
  analyser.fftSize = 512;
  source.connect(analyser);
}

function closeMic() {
  if (stream) { stream.getTracks().forEach((t) => t.stop()); stream = null; }
  if (audioCtx) { audioCtx.close(); audioCtx = null; }
  analyser = null;
}

function currentRms() {
  if (!analyser) return 0;
  const buf = new Float32Array(analyser.fftSize);
  analyser.getFloatTimeDomainData(buf);
  let sum = 0;
  for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
  return Math.sqrt(sum / buf.length);
}

function startRecorder() {
  chunks = [];
  recorder = new MediaRecorder(stream);
  recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  recorder.start();
  recording = true;
  utteranceStartedAt = Date.now();
  speechStartedAt = 0;
  lastSpeechAt = 0;
}

function stopRecorderAndSend() {
  if (!recording) return;
  recording = false;
  const mimeType = recorder.mimeType || "audio/webm";
  recorder.onstop = () => {
    const blob = new Blob(chunks, { type: mimeType });
    chunks = [];
    sendRecording(blob);
  };
  recorder.stop();
}

async function sendRecording(blob) {
  const form = new FormData();
  const ext = (blob.type.split("/")[1] || "webm").split(";")[0];
  form.append("audio", blob, `mic.${ext}`);
  form.append("voice", voiceSelect.value);
  form.append("history", JSON.stringify(history));

  setStatus("thinking...");
  micBtn.disabled = true;
  try {
    const res = await fetch("/api/chat", { method: "POST", body: form });
    if (!res.ok) throw new Error((await res.text()) || res.statusText);
    const { transcript, reply, audio_base64 } = await res.json();

    appendTurn("user", transcript);
    appendTurn("agent", reply);
    history.push({ role: "user", content: transcript });
    history.push({ role: "assistant", content: reply });

    await playReply(`data:audio/wav;base64,${audio_base64}`);
  } catch (err) {
    setStatus(`error: ${err.message}`);
    if (listenMode) resumeListening();
  } finally {
    micBtn.disabled = false;
  }
}

function playReply(src) {
  return new Promise((resolve) => {
    currentAudio = new Audio(src);
    setStatus("speaking...");
    const finish = () => {
      setTalking(false);
      currentAudio = null;
      if (listenMode) resumeListening();
      else setStatus("idle");
      resolve();
    };
    currentAudio.onplay = () => setTalking(true);
    currentAudio.onended = finish;
    currentAudio.onerror = finish;
    currentAudio.play().catch(finish);
  });
}

// --- toggle mic ---

async function toggleMic() {
  if (listenMode) return;
  if (!recording) {
    await openMic();
    startRecorder();
    micBtn.textContent = "stop & send";
    micBtn.classList.add("recording");
    setStatus("listening...");
  } else {
    micBtn.textContent = "start talking";
    micBtn.classList.remove("recording");
    stopRecorderAndSend();
    closeMic();
  }
}

// --- listen mode (hands-free VAD loop) ---

async function enterListenMode() {
  listenMode = true;
  listenBtn.textContent = "listen mode: on";
  listenBtn.classList.add("on");
  micBtn.disabled = true;
  micBtn.textContent = "start talking";
  micBtn.classList.remove("recording");
  await openMic();
  resumeListening();
}

function exitListenMode() {
  listenMode = false;
  listenBtn.textContent = "listen mode: off";
  listenBtn.classList.remove("on");
  micBtn.disabled = false;
  if (vadTimer) { clearInterval(vadTimer); vadTimer = null; }
  if (recording) {
    recorder.onstop = () => { chunks = []; };
    recorder.stop();
    recording = false;
  }
  if (currentAudio) { currentAudio.pause(); currentAudio = null; }
  setTalking(false);
  closeMic();
  setStatus("idle");
}

function resumeListening() {
  if (!listenMode) return;
  if (vadTimer) clearInterval(vadTimer);
  startRecorder();
  setStatus("listening...");
  vadTimer = setInterval(() => {
    if (!recording) return;
    const now = Date.now();
    const rms = currentRms();
    if (rms > SPEECH_RMS) {
      if (!speechStartedAt) speechStartedAt = now;
      lastSpeechAt = now;
    }
    const talkedLongEnough = speechStartedAt && (lastSpeechAt - speechStartedAt) >= MIN_SPEECH_MS;
    const trailingSilence = lastSpeechAt && (now - lastSpeechAt) >= TRAILING_SILENCE_MS;
    const hardStop = (now - utteranceStartedAt) >= MAX_UTTERANCE_MS;

    if ((talkedLongEnough && trailingSilence) || hardStop) {
      clearInterval(vadTimer);
      vadTimer = null;
      if (!speechStartedAt) {
        recorder.onstop = () => { chunks = []; resumeListening(); };
        recording = false;
        recorder.stop();
        return;
      }
      stopRecorderAndSend();
    }
  }, 80);
}

micBtn.addEventListener("click", toggleMic);
listenBtn.addEventListener("click", () => {
  if (listenMode) exitListenMode(); else enterListenMode();
});

loadVoices();
