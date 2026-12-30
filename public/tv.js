
const socket = io();

const lobbyScreen = document.getElementById("lobbyScreen");
const raceScreen = document.getElementById("raceScreen");
const resultScreen = document.getElementById("resultScreen");

const qrBox = document.getElementById("qrcode");
const playerCount = document.getElementById("playerCount");
const startBtn = document.getElementById("startBtn");
const restartBtn = document.getElementById("restartBtn");

const raceTimer = document.getElementById("raceTimer");
const countdown = document.getElementById("countdown");
const raceLanes = document.getElementById("raceLanes");
const rankingList = document.getElementById("rankingList");
const podium = document.getElementById("podium");

const cars = [
  "Lamborghini Aventador SVJ",
  "Ferrari SF90 Stradale",
  "McLaren 765LT",
  "Bugatti Chiron",
  "Koenigsegg Jesko",
  "Porsche 911 GT3 RS"
];

const carEmojis = ["🏎️", "🚗", "🏎️", "🚘", "🏎️", "🚗"];

let currentScreen = null;
let countdownInterval = null;
let countdownTarget = null;
let lastOrder = "";
let finished = false;

function showScreen(screen) {
  if (currentScreen === screen) return;

  currentScreen = screen;

  lobbyScreen.style.display = "none";
  raceScreen.style.display = "none";
  resultScreen.style.display = "none";

  screen.style.display = "block";
}

socket.on("tv:qr", data => {
  qrBox.innerHTML = "";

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
    showScreen(lobbyScreen);
    startBtn.disabled = players.length === 0;
    startBtn.textContent = "ОЙЫНДЫ БАСТАУ";
    finished = false;
    return;
  }

  if (data.status === "countdown") {
    showScreen(raceScreen);
    startBtn.disabled = true;

    if (countdownTarget !== data.countdownEndsAt) {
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
  countdownTarget = endTime;

  countdownInterval = setInterval(() => {
    const remaining = Math.max(0, endTime - Date.now());
    const seconds = Math.ceil(remaining / 1000);

    if (seconds > 0) {
      countdown.textContent = seconds;
    } else {
      countdown.textContent = "GO!";
      clearInterval(countdownInterval);

      setTimeout(() => {
        countdown.textContent = "";
        countdownTarget = null;
      }, 800);
    }
  }, 100);
}

function updateTimer(milliseconds) {
  const seconds = Math.max(0, Math.ceil(milliseconds / 1000));
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;

  raceTimer.textContent =
    String(minutes).padStart(2, "0") +
    ":" +
    String(remainder).padStart(2, "0");
}

function renderRace(players) {
  const sorted = [...players].sort(
    (a, b) => b.progress - a.progress
  );

  sorted.forEach((player, index) => {
    let lane = document.getElementById("lane-" + player.id);

    if (!lane) {
      lane = document.createElement("div");
      lane.id = "lane-" + player.id;
      lane.className = "race-lane";

      const name = document.createElement("div");
      name.className = "lane-name";

      const track = document.createElement("div");
      track.className = "lane-track";

      const car = document.createElement("div");
      car.className = "race-car";

      const progress = document.createElement("div");
      progress.className = "lane-progress";

      track.append(progress, car);
      lane.append(name, track);
    }

    lane.querySelector(".lane-name").textContent =
      `${index + 1}. ${player.name}`;

    const car = lane.querySelector(".race-car");
    car.textContent = carEmojis[player.car] || "🏎️";
    car.title = cars[player.car] || "Supercar";
    car.style.left =
      `calc(${Math.min(100, player.progress)}% - 35px)`;
    car.style.color = player.color;

    lane.querySelector(".lane-progress").style.width =
      Math.min(100, player.progress) + "%";

    lane.style.borderColor = player.color || "#00eaff";
  });

  const activeIds = new Set(
    players.map(player => "lane-" + player.id)
  );

  [...raceLanes.children].forEach(lane => {
    if (!activeIds.has(lane.id)) lane.remove();
  });

  // Тек орын өзгергенде ғана жолақтардың орнын ауыстыру
  const order = sorted.map(p => p.id).join("|");

  if (order !== lastOrder) {
    sorted.forEach((player, index) => {
      const lane = document.getElementById("lane-" + player.id);
      const current = raceLanes.children[index];

      if (current !== lane) {
        raceLanes.insertBefore(lane, current || null);
      }
    });

    lastOrder = order;
  }

  renderRanking(sorted);
}

function renderRanking(players) {
  rankingList.innerHTML = "";

  players.slice(0, 10).forEach((player, index) => {
    const item = document.createElement("div");
    item.className = "ranking-item";

    const position = document.createElement("span");
    position.textContent = `${index + 1}.`;

    const name = document.createElement("span");
    name.textContent = player.name;

    const percent = document.createElement("span");
    percent.textContent = Math.round(player.progress) + "%";

    item.append(position, name, percent);
    rankingList.appendChild(item);
  });
}

socket.on("race:started", () => {
  countdown.textContent = "GO!";

  setTimeout(() => {
    countdown.textContent = "";
    countdownTarget = null;
  }, 800);
});

socket.on("race:finished", data => {
  finished = true;
  clearInterval(countdownInterval);

  showScreen(resultScreen);
  podium.innerHTML = "";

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
    car.textContent = carEmojis[player.car] || "🏎️";
    car.style.fontSize = "48px";

    const name = document.createElement("h2");
    name.textContent = player.name;

    const model = document.createElement("p");
    model.textContent = cars[player.car] || "Supercar";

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

  raceLanes.innerHTML = "";
  rankingList.innerHTML = "";
  podium.innerHTML = "";

  lastOrder = "";
  countdownTarget = null;
});

socket.on("connect_error", error => {
  console.error("Connection error:", error.message);
});
