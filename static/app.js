const voiceSelect = document.getElementById("voice");
const micBtn = document.getElementById("mic");
const listenBtn = document.getElementById("listen");
const statusEl = document.getElementById("status");
const logEl = document.getElementById("log");

const history = [];

// VAD tuning. Tweak these if pickup is too hot or too quiet.
const SPEECH_RMS = 0.015;      // min RMS to count as speech
const MIN_SPEECH_MS = 400;     // require this much speech before trusting silence
const TRAILING_SILENCE_MS = 1100; // silence after speech → end of utterance
const MAX_UTTERANCE_MS = 20000;   // hard cap so nothing runs forever

// Shared recording state
let recorder = null;
let stream = null;
let audioCtx = null;
let analyser = null;
let chunks = [];
let recording = false;
let listenMode = false;     // continuous loop armed
let vadTimer = null;
let speechStartedAt = 0;
let lastSpeechAt = 0;
let utteranceStartedAt = 0;
let currentAudio = null;

function setStatus(text) {
  statusEl.textContent = text;
}

function appendTurn(who, text) {
  const el = document.createElement("div");
  el.className = `turn ${who}`;
  el.innerHTML = `<span class="who">${who === "user" ? "you" : "pi"}</span>`;
  el.appendChild(document.createTextNode(text));
  logEl.appendChild(el);
  logEl.scrollTop = logEl.scrollHeight;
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
  for (const v of voices) {
    const opt = document.createElement("option");
    opt.value = v;
    opt.textContent = v.replace(/^en_/, "").replace(/-/g, " ");
    voiceSelect.appendChild(opt);
  }
}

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
  if (stream) {
    stream.getTracks().forEach((t) => t.stop());
    stream = null;
  }
  if (audioCtx) {
    audioCtx.close();
    audioCtx = null;
  }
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
    if (!res.ok) {
      const msg = await res.text();
      throw new Error(msg || res.statusText);
    }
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
    currentAudio.onended = currentAudio.onerror = () => {
      currentAudio = null;
      if (listenMode) {
        resumeListening();
      } else {
        setStatus("idle");
      }
      resolve();
    };
    currentAudio.play().catch(() => {
      currentAudio = null;
      if (listenMode) resumeListening();
      else setStatus("idle");
      resolve();
    });
  });
}

// --- toggle mode ---

async function toggleMic() {
  if (listenMode) return; // handled by listen-mode loop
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

// --- listen mode (VAD loop) ---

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
  if (vadTimer) {
    clearInterval(vadTimer);
    vadTimer = null;
  }
  if (recording) {
    recorder.onstop = () => { chunks = []; };
    recorder.stop();
    recording = false;
  }
  if (currentAudio) {
    currentAudio.pause();
    currentAudio = null;
  }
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
        // nothing heard — restart quietly instead of sending silence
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
  if (listenMode) exitListenMode();
  else enterListenMode();
});

loadVoices();
