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
  // Claudia-1: warm US blonde. Freckles, blush, sparkle eyes, tiny hoops.
  claudia1: `
    <svg viewBox="0 0 100 100">
      <path d="M18 45 Q12 80 30 96 L70 96 Q88 80 82 45 Q78 20 50 18 Q22 20 18 45Z" fill="#f5c769"/>
      <path d="M18 45 Q14 62 18 78" stroke="#d4a53f" stroke-width="2.4" fill="none" opacity="0.55"/>
      <path d="M82 45 Q86 62 82 78" stroke="#d4a53f" stroke-width="2.4" fill="none" opacity="0.55"/>
      <ellipse cx="50" cy="60" rx="27" ry="32" fill="#fbd6b9"/>
      <path d="M22 42 Q28 22 50 23 Q72 22 78 42 Q66 34 55 40 Q44 36 38 40 Q28 36 22 42Z" fill="#f5c769"/>
      <path d="M33 50 Q40 46 47 50" stroke="#a47a30" stroke-width="2.2" fill="none" stroke-linecap="round"/>
      <path d="M53 50 Q60 46 67 50" stroke="#a47a30" stroke-width="2.2" fill="none" stroke-linecap="round"/>
      <ellipse cx="40" cy="57" rx="3.6" ry="4.2" fill="#3b7bbf"/>
      <ellipse cx="60" cy="57" rx="3.6" ry="4.2" fill="#3b7bbf"/>
      <circle cx="41" cy="55.2" r="1.3" fill="#fff"/>
      <circle cx="61" cy="55.2" r="1.3" fill="#fff"/>
      <path d="M36 53 l-1.2 -2 M43 52.5 l0 -2 M57 52.5 l0 -2 M64 53 l1.2 -2" stroke="#3a2a10" stroke-width="1" stroke-linecap="round"/>
      <ellipse cx="32" cy="70" rx="4.4" ry="2.2" fill="#f7a8a8" opacity="0.7"/>
      <ellipse cx="68" cy="70" rx="4.4" ry="2.2" fill="#f7a8a8" opacity="0.7"/>
      <circle cx="45" cy="67" r="0.8" fill="#c88a5a"/>
      <circle cx="55" cy="67" r="0.8" fill="#c88a5a"/>
      <circle cx="50" cy="65" r="0.8" fill="#c88a5a"/>
      <circle cx="23" cy="66" r="1.6" fill="#f5c769" stroke="#c29333" stroke-width="0.6"/>
      <circle cx="77" cy="66" r="1.6" fill="#f5c769" stroke="#c29333" stroke-width="0.6"/>
      <ellipse class="mouth" cx="50" cy="76" rx="5.4" ry="1.7" fill="#d1577b"/>
    </svg>`,

  // Claudia-2: edgy British. Blunt bob, eyeliner wings, red lips, beauty mark.
  claudia2: `
    <svg viewBox="0 0 100 100">
      <path d="M18 44 Q17 82 30 90 L70 90 Q83 82 82 44 Q78 18 50 16 Q22 18 18 44Z" fill="#1f1412"/>
      <ellipse cx="50" cy="60" rx="25" ry="31" fill="#e7bfa2"/>
      <path d="M22 44 L22 52 L78 52 L78 44 Q78 22 50 20 Q22 22 22 44Z" fill="#1f1412"/>
      <path d="M34 51 L47 49" stroke="#0a0405" stroke-width="2.6" stroke-linecap="round"/>
      <path d="M53 49 L66 51" stroke="#0a0405" stroke-width="2.6" stroke-linecap="round"/>
      <ellipse cx="40" cy="57" rx="3.4" ry="3" fill="#3fa84f"/>
      <ellipse cx="60" cy="57" rx="3.4" ry="3" fill="#3fa84f"/>
      <circle cx="41" cy="56" r="1.1" fill="#fff"/>
      <circle cx="61" cy="56" r="1.1" fill="#fff"/>
      <path d="M36 55 l-2 3 M64 55 l2 3" stroke="#0a0405" stroke-width="1.6" stroke-linecap="round" fill="none"/>
      <path d="M48 66 Q50 69 52 66" stroke="#b89075" stroke-width="1" fill="none" stroke-linecap="round"/>
      <circle cx="62" cy="72" r="0.9" fill="#2a1a10"/>
      <ellipse class="mouth" cx="50" cy="76" rx="5.2" ry="1.8" fill="#b93635"/>
    </svg>`,

  // Claudy-1: confident US dude. Quiff + fade, thick brows (one raised), stubble.
  claudy1: `
    <svg viewBox="0 0 100 100">
      <ellipse cx="50" cy="60" rx="27" ry="32" fill="#c98f62"/>
      <path d="M22 45 Q26 18 50 18 Q74 18 78 45 Q72 28 50 30 Q38 28 22 45Z" fill="#3e2814"/>
      <path d="M22 45 L22 58 L26 50 Z" fill="#1f1207"/>
      <path d="M78 45 L78 58 L74 50 Z" fill="#1f1207"/>
      <path d="M34 50 Q40 46 47 49" stroke="#2a1a0a" stroke-width="2.8" fill="none" stroke-linecap="round"/>
      <path d="M53 47 Q60 43 66 46" stroke="#2a1a0a" stroke-width="2.8" fill="none" stroke-linecap="round"/>
      <ellipse cx="40" cy="57" rx="3" ry="3.2" fill="#6b4a2a"/>
      <ellipse cx="60" cy="57" rx="3" ry="3.2" fill="#6b4a2a"/>
      <circle cx="41" cy="56" r="1" fill="#fff"/>
      <circle cx="61" cy="56" r="1" fill="#fff"/>
      <g fill="#4a2a18" opacity="0.55">
        <circle cx="36" cy="73" r="0.7"/>
        <circle cx="40" cy="77" r="0.7"/>
        <circle cx="44" cy="80" r="0.7"/>
        <circle cx="50" cy="82" r="0.7"/>
        <circle cx="56" cy="80" r="0.7"/>
        <circle cx="60" cy="77" r="0.7"/>
        <circle cx="64" cy="73" r="0.7"/>
        <circle cx="39" cy="70" r="0.7"/>
        <circle cx="61" cy="70" r="0.7"/>
      </g>
      <ellipse class="mouth" cx="50" cy="74" rx="5.2" ry="1.6" fill="#8a3f3d"/>
    </svg>`,

  // Claudy-2: nerdy Brit. Curly cloud-hair, big round glasses, goofy grin.
  claudy2: `
    <svg viewBox="0 0 100 100">
      <ellipse cx="50" cy="60" rx="27" ry="32" fill="#d4a07a"/>
      <circle cx="28" cy="36" r="10" fill="#3a2210"/>
      <circle cx="40" cy="26" r="10" fill="#3a2210"/>
      <circle cx="52" cy="22" r="10" fill="#3a2210"/>
      <circle cx="64" cy="26" r="10" fill="#3a2210"/>
      <circle cx="74" cy="36" r="9" fill="#3a2210"/>
      <circle cx="25" cy="44" r="7" fill="#3a2210"/>
      <circle cx="75" cy="44" r="7" fill="#3a2210"/>
      <path d="M34 47 Q40 43 47 47" stroke="#2a1a10" stroke-width="2" fill="none" stroke-linecap="round"/>
      <path d="M53 47 Q60 43 66 47" stroke="#2a1a10" stroke-width="2" fill="none" stroke-linecap="round"/>
      <circle cx="40" cy="57" r="8.2" fill="rgba(255,255,255,0.05)" stroke="#0c0c10" stroke-width="2.2"/>
      <circle cx="60" cy="57" r="8.2" fill="rgba(255,255,255,0.05)" stroke="#0c0c10" stroke-width="2.2"/>
      <line x1="48.2" y1="57" x2="51.8" y2="57" stroke="#0c0c10" stroke-width="2.2"/>
      <circle cx="40" cy="57" r="2" fill="#3a2a1a"/>
      <circle cx="60" cy="57" r="2" fill="#3a2a1a"/>
      <circle cx="41" cy="56" r="0.7" fill="#fff"/>
      <circle cx="61" cy="56" r="0.7" fill="#fff"/>
      <ellipse class="mouth" cx="50" cy="76" rx="6" ry="2" fill="#7a3432"/>
      <rect x="47" y="75" width="6" height="1.5" fill="#fff" opacity="0.85"/>
    </svg>`,

  // Fallback for any unmapped voice.
  default: `
    <svg viewBox="0 0 100 100">
      <circle cx="50" cy="54" r="34" fill="#1a1a1a" stroke="#2a7a42" stroke-width="1"/>
      <circle cx="40" cy="52" r="2.6" fill="#5eff8a"/>
      <circle cx="60" cy="52" r="2.6" fill="#5eff8a"/>
      <ellipse class="mouth" cx="50" cy="70" rx="5" ry="1.6" fill="#5eff8a"/>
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
