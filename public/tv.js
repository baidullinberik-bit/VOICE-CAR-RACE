
const socket = io();

const $ = id => document.getElementById(id);

const lobbyScreen = $("lobbyScreen");
const raceScreen = $("raceScreen");
const resultScreen = $("resultScreen");

const qrBox = $("qrcode");
const playerCount = $("playerCount");
const startBtn = $("startBtn");
const restartBtn = $("restartBtn");

const raceTimer = $("raceTimer");
const countdown = $("countdown");
const raceLanes = $("raceLanes");
const rankingList = $("rankingList");
const podium = $("podium");

const carNames = [
  "LAMBORGHINI AVENTADOR SVJ",
  "FERRARI SF90 STRADALE",
  "MCLAREN 765LT",
  "BUGATTI CHIRON",
  "KOENIGSEGG JESKO",
  "PORSCHE 911 GT3 RS"
];

const laneElements = new Map();
const rankingElements = new Map();

let activeScreen = null;
let lastLaneOrder = "";
let lastRankingOrder = "";
let countdownInterval = null;
let countdownEnd = null;

function showScreen(screen) {
  if (activeScreen === screen) return;

  activeScreen = screen;

  lobbyScreen.style.display = "none";
  raceScreen.style.display = "none";
  resultScreen.style.display = "none";

  screen.style.display = "block";
}

socket.on("connect", () => {
  console.log("VOICE CAR RACE connected");
});

socket.on("tv:qr", data => {
  qrBox.replaceChildren();

  const img = document.createElement("img");
  img.src = data.qr;
  img.alt = "Ойынға қосылу QR коды";

  qrBox.appendChild(img);
  console.log("Join URL:", data.joinUrl);
});

socket.on("game:update", data => {
  const players = data.players || [];

  playerCount.textContent = players.length;

  if (data.status === "waiting") {
    clearInterval(countdownInterval);
    countdownEnd = null;

    showScreen(lobbyScreen);

    startBtn.disabled = players.length === 0;
    startBtn.textContent = "ОЙЫНДЫ БАСТАУ";
    return;
  }

  if (data.status === "countdown") {
    showScreen(raceScreen);
    startBtn.disabled = true;
    startBtn.textContent = "ДАЙЫНДАЛЫҢЫЗ!";

    if (countdownEnd !== data.countdownEndsAt) {
      runCountdown(data.countdownEndsAt);
    }
    return;
  }

  if (data.status === "racing") {
    showScreen(raceScreen);
    startBtn.disabled = true;

    countdown.textContent = "";
    updateTimer(data.remaining);
    renderRace(players);
    return;
  }

  if (data.status === "finished") {
    startBtn.disabled = true;
  }
});

function runCountdown(endTime) {
  clearInterval(countdownInterval);
  countdownEnd = endTime;

  countdown.style.display = "block";

  const tick = () => {
    const remaining = Math.max(0, endTime - Date.now());
    const seconds = Math.ceil(remaining / 1000);

    countdown.textContent = seconds > 0 ? seconds : "GO!";

    if (remaining <= 0) {
      clearInterval(countdownInterval);

      setTimeout(() => {
        countdown.textContent = "";
        countdownEnd = null;
      }, 700);
    }
  };

  tick();
  countdownInterval = setInterval(tick, 100);
}

function updateTimer(milliseconds) {
  const totalSeconds = Math.max(0, Math.ceil(milliseconds / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;

  raceTimer.textContent =
    String(minutes).padStart(2, "0") +
    ":" +
    String(seconds).padStart(2, "0");
}

// Оңға қарап тұрған спорттық көлік силуэті
function createCarSVG() {
  return `
    <svg viewBox="0 0 160 64" class="supercar-svg"
         xmlns="http://www.w3.org/2000/svg"
         aria-label="Жарыс көлігі">
      <defs>
        <linearGradient id="carBody" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#ffffff"/>
          <stop offset="35%" stop-color="var(--car-color)"/>
          <stop offset="100%" stop-color="#10172b"/>
        </linearGradient>
      </defs>

      <!-- Көлік шанағы: алдыңғы бөлігі оң жақта -->
      <path d="M8 43 L15 31 L39 27 L59 12
               Q67 6 83 9 L111 20
               L133 25 L151 36
               L157 44 L151 49
               L12 49 Z"
            fill="url(#carBody)"
            stroke="var(--car-color)"
            stroke-width="2"/>

      <!-- Терезелер -->
      <path d="M48 26 L64 12 Q70 9 82 12
               L105 22 L111 26 Z"
            fill="#07182c"
            stroke="#8cefff"
            stroke-width="1.5"/>

      <!-- Алдыңғы әйнек -->
      <path d="M108 27 L129 30 L143 39
               L114 39 Z"
            fill="#0b2740"
            stroke="#8cefff"
            stroke-width="1.2"/>

      <!-- Жарық -->
      <path d="M145 35 L155 39 L151 43 L140 41 Z"
            fill="#e9ffff"/>

      <!-- Дөңгелектер -->
      <circle cx="39" cy="47" r="10" fill="#05070d"
              stroke="#9eb8d9" stroke-width="3"/>
      <circle cx="39" cy="47" r="4" fill="#00eaff"/>

      <circle cx="124" cy="47" r="10" fill="#05070d"
              stroke="#9eb8d9" stroke-width="3"/>
      <circle cx="124" cy="47" r="4" fill="#00eaff"/>

      <!-- Неон астындағы жарық -->
      <path d="M24 55 L139 55"
            stroke="var(--car-color)"
            stroke-width="3"
            stroke-linecap="round"
            opacity=".9"/>
    </svg>
  `;
}

function createLane(player) {
  const lane = document.createElement("div");
  lane.className = "race-lane";
  lane.id = "lane-" + player.id;

  const name = document.createElement("div");
  name.className = "lane-name";

  const model = document.createElement("div");
  model.className = "lane-model";

  const track = document.createElement("div");
  track.className = "lane-track";

  const progress = document.createElement("div");
  progress.className = "lane-progress";

  const car = document.createElement("div");
  car.className = "race-car";
  car.innerHTML = createCarSVG();

  track.append(progress, car);
  lane.append(name, model, track);

  return lane;
}

function renderRace(players) {
  const sorted = [...players].sort(
    (a, b) => b.progress - a.progress
  );

  const activeIds = new Set(sorted.map(p => p.id));

  // Жолақтарды тек жаңа ойыншы келгенде жасау
  for (const player of sorted) {
    let lane = laneElements.get(player.id);

    if (!lane) {
      lane = createLane(player);
      laneElements.set(player.id, lane);
    }

    updateLane(lane, player);
  }

  // Ойыннан кеткен ойыншының жолағын алып тастау
  for (const [id, lane] of laneElements) {
    if (!activeIds.has(id)) {
      lane.remove();
      laneElements.delete(id);
    }
  }

  // Рейтинг орны өзгергенде ғана DOM ретін жаңарту
  const order = sorted.map(p => p.id).join("|");

  if (order !== lastLaneOrder) {
    const fragment = document.createDocumentFragment();

    for (const player of sorted) {
      fragment.appendChild(laneElements.get(player.id));
    }

    raceLanes.appendChild(fragment);
    lastLaneOrder = order;
  }

  renderRanking(sorted);
}

function updateLane(lane, player) {
  const progress = Math.max(0, Math.min(100, player.progress || 0));
  const color = player.color || "#00eaff";
  const modelName = carNames[player.car] || "SUPERCAR";

  lane.style.setProperty("--car-color", color);
  lane.style.borderColor = color;

  lane.querySelector(".lane-name").textContent = player.name;
  lane.querySelector(".lane-model").textContent = modelName;

  const track = lane.querySelector(".lane-track");
  const car = lane.querySelector(".race-car");
  const bar = lane.querySelector(".lane-progress");

  const carWidth = 100;
  const available = Math.max(0, track.clientWidth - carWidth);
  const x = available * progress / 100;

  car.style.transform = `translate3d(${x}px, 0, 0)`;
  bar.style.width = progress + "%";
}

function renderRanking(players) {
  const topPlayers = players.slice(0, 10);
  const order = topPlayers.map(p => p.id).join("|");

  if (order !== lastRankingOrder) {
    rankingList.replaceChildren();
    rankingElements.clear();

    for (const player of topPlayers) {
      const item = document.createElement("div");
      item.className = "ranking-item";

      const position = document.createElement("span");
      const name = document.createElement("span");
      const percent = document.createElement("span");

      item.append(position, name, percent);
      rankingList.appendChild(item);

      rankingElements.set(player.id, {
        item,
        position,
        name,
        percent
      });
    }

    lastRankingOrder = order;
  }

  topPlayers.forEach((player, index) => {
    const row = rankingElements.get(player.id);
    if (!row) return;

    row.position.textContent = `${index + 1}.`;
    row.name.textContent = player.name;
    row.percent.textContent =
      Math.round(player.progress) + "%";
  });
}

socket.on("race:started", () => {
  countdown.textContent = "GO!";

  setTimeout(() => {
    countdown.textContent = "";
    countdownEnd = null;
  }, 700);
});

socket.on("race:finished", data => {
  clearInterval(countdownInterval);
  showScreen(resultScreen);

  podium.replaceChildren();

  const winners = data.winners || [];

  const positions = [
    { label: "🥇 1-ОРЫН", className: "first" },
    { label: "🥈 2-ОРЫН", className: "second" },
    { label: "🥉 3-ОРЫН", className: "third" }
  ];

  winners.forEach((player, index) => {
    const card = document.createElement("div");
    card.className = "podium-card " + positions[index].className;

    const position = document.createElement("h2");
    position.textContent = positions[index].label;

    const car = document.createElement("div");
    car.className = "podium-car";
    car.innerHTML = createCarSVG();
    car.style.setProperty(
      "--car-color",
      player.color || "#00eaff"
    );

    const name = document.createElement("h2");
    name.textContent = player.name;

    const model = document.createElement("p");
    model.textContent = carNames[player.car] || "SUPERCAR";

    card.append(position, car, name, model);
    podium.appendChild(card);
  });

  if (winners.length === 0) {
    podium.textContent = "Қатысушылар тіркелмеді.";
  }
});

startBtn.addEventListener("click", () => {
  socket.emit("race:start");
});

restartBtn.addEventListener("click", () => {
  socket.emit("race:restart");

  raceLanes.replaceChildren();
  rankingList.replaceChildren();
  podium.replaceChildren();

  laneElements.clear();
  rankingElements.clear();

  lastLaneOrder = "";
  lastRankingOrder = "";
  countdownEnd = null;
});

socket.on("connect_error", error => {
  console.error("Connection error:", error.message);
});
