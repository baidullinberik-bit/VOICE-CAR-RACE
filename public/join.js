
const socket = io();

const nameInput = document.getElementById("playerName");
const joinBtn = document.getElementById("joinBtn");
const message = document.getElementById("message");
const micBtn = document.getElementById("micBtn");
const voiceLevel = document.getElementById("voiceLevel");
const micStatus = document.getElementById("micStatus");

let joined = false;
let audioContext = null;
let analyser = null;
let microphoneStream = null;
let animationId = null;
let lastSent = 0;

joinBtn.addEventListener("click", () => {
  const name = nameInput.value.trim();

  if (!name) {
    message.textContent = "Атыңызды енгізіңіз!";
    return;
  }

  joinBtn.disabled = true;
  message.textContent = "Серверге қосылуда...";

  socket.emit("player:join", { name });
});

socket.on("player:joined", () => {
  joined = true;
  nameInput.disabled = true;
  joinBtn.style.display = "none";
  micBtn.style.display = "block";

  message.textContent =
    "🏁 Ойынға қосылдыңыз! Микрофонды қосыңыз.";
});

socket.on("join:error", text => {
  joinBtn.disabled = false;
  message.textContent = text;
});

socket.on("connect", () => {
  if (!joined) {
    message.textContent = "Атыңызды енгізіп, ойынға қосылыңыз.";
  }
});

socket.on("disconnect", () => {
  message.textContent = "Байланыс үзілді. Қайта қосылуда...";
  joinBtn.disabled = false;
  joined = false;
  stopMicrophone();
});

micBtn.addEventListener("click", startMicrophone);

async function startMicrophone() {
  try {
    micBtn.disabled = true;
    micStatus.textContent = "Микрофонға рұқсат сұралуда...";

    microphoneStream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false
      }
    });

    audioContext = new (
      window.AudioContext || window.webkitAudioContext
    )();

    await audioContext.resume();

    const source = audioContext.createMediaStreamSource(
      microphoneStream
    );

    analyser = audioContext.createAnalyser();
    analyser.fftSize = 1024;
    analyser.smoothingTimeConstant = 0.35;

    source.connect(analyser);

    micBtn.textContent = "🎤 МИКРОФОН ҚОСЫЛДЫ";
    micStatus.textContent =
      "Дайын! Қатты дыбыс шығарып, көлігіңізді жүргізіңіз.";

    measureVoice();
  } catch (error) {
    console.error(error);

    micStatus.textContent =
      "Микрофон қосылмады. Браузерден микрофонға рұқсат беріңіз.";

    micBtn.disabled = false;
  }
}

function measureVoice() {
  if (!analyser) return;

  const data = new Uint8Array(analyser.fftSize);
  analyser.getByteTimeDomainData(data);

  let sum = 0;

  for (let i = 0; i < data.length; i++) {
    const sample = (data[i] - 128) / 128;
    sum += sample * sample;
  }

  const rms = Math.sqrt(sum / data.length);

  const level = Math.min(
    1,
    Math.max(0, (rms - 0.015) * 5)
  );

  const percent = Math.round(level * 100);

  voiceLevel.textContent = `ДАУЫС ДЕҢГЕЙІ: ${percent}%`;

  const now = Date.now();

  if (now - lastSent > 50 && socket.connected) {
    socket.emit("player:voice", { level });
    lastSent = now;
  }

  animationId = requestAnimationFrame(measureVoice);
}

function stopMicrophone() {
  if (animationId) {
    cancelAnimationFrame(animationId);
    animationId = null;
  }

  if (microphoneStream) {
    microphoneStream.getTracks().forEach(track => track.stop());
    microphoneStream = null;
  }

  if (audioContext) {
    audioContext.close();
    audioContext = null;
  }

  analyser = null;
}

window.addEventListener("beforeunload", stopMicrophone);
