const voiceSelect = document.getElementById("voice");
const micBtn = document.getElementById("mic");
const statusEl = document.getElementById("status");
const logEl = document.getElementById("log");

const history = [];
let recorder = null;
let chunks = [];
let recording = false;

async function loadVoices() {
  const res = await fetch("/api/voices");
  const { voices } = await res.json();
  if (!voices.length) {
    setStatus("no voices installed — drop .onnx files in voices/");
    micBtn.disabled = true;
    return;
  }
  for (const v of voices) {
    const opt = document.createElement("option");
    opt.value = v;
    opt.textContent = v.replace(/^en_/, "").replace(/-/g, " ");
    voiceSelect.appendChild(opt);
  }
}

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

async function startRecording() {
  if (recording) return;
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  chunks = [];
  recorder = new MediaRecorder(stream);
  recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  recorder.onstop = () => {
    stream.getTracks().forEach((t) => t.stop());
    sendRecording(new Blob(chunks, { type: recorder.mimeType || "audio/webm" }));
  };
  recorder.start();
  recording = true;
  micBtn.classList.add("recording");
  setStatus("listening...");
}

function stopRecording() {
  if (!recording) return;
  recorder.stop();
  recording = false;
  micBtn.classList.remove("recording");
  setStatus("thinking...");
}

async function sendRecording(blob) {
  const form = new FormData();
  const ext = (blob.type.split("/")[1] || "webm").split(";")[0];
  form.append("audio", blob, `mic.${ext}`);
  form.append("voice", voiceSelect.value);
  form.append("history", JSON.stringify(history));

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

    const audio = new Audio(`data:audio/wav;base64,${audio_base64}`);
    audio.onended = () => setStatus("idle");
    audio.play();
    setStatus("speaking...");
  } catch (err) {
    setStatus(`error: ${err.message}`);
  } finally {
    micBtn.disabled = false;
  }
}

micBtn.addEventListener("mousedown", startRecording);
micBtn.addEventListener("touchstart", (e) => { e.preventDefault(); startRecording(); });
micBtn.addEventListener("mouseup", stopRecording);
micBtn.addEventListener("mouseleave", stopRecording);
micBtn.addEventListener("touchend", (e) => { e.preventDefault(); stopRecording(); });

loadVoices();
