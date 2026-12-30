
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

let currentPlayers = [];
let countdownInterval = null;
let raceFinished = false;

function showScreen(screen) {
  lobbyScreen.style.display = "none";
  raceScreen.style.display = "none";
  resultScreen.style.display = "none";

  screen.style.display = "block";
}

socket.on("connect", () => {
  console.log("VOICE CAR RACE TV connected");
});

socket.on("tv:qr", data => {
  qrBox.innerHTML = "";

  const img = document.createElement("img");
  img.src = data.qr;
  img.alt = "Ойынға қосылу QR коды";
  img.style.width = "100%";
  img.style.height = "100%";

  qrBox.appendChild(img);

  console.log("Join URL:", data.joinUrl);
});

socket.on("game:update", data => {
  currentPlayers = data.players || [];

  playerCount.textContent = currentPlayers.length;

  if (data.status === "waiting") {
    showScreen(lobbyScreen);

    startBtn.disabled = currentPlayers.length === 0;
    startBtn.textContent = "ОЙЫНДЫ БАСТАУ";

    raceFinished = false;
  }

  if (data.status === "countdown") {
    showScreen(raceScreen);

    startBtn.disabled = true;

    runCountdown(data.countdownEndsAt);
  }

  if (data.status === "racing") {
    showScreen(raceScreen);

    startBtn.disabled = true;
    countdown.textContent = "";

    updateTimer(data.remaining);
    renderRace(currentPlayers);
  }

  if (data.status === "finished") {
    startBtn.disabled = true;
  }
});

function runCountdown(endTime) {
  clearInterval(countdownInterval);

  countdown.style.display = "block";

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

      track.appendChild(progress);
      track.appendChild(car);

      lane.appendChild(name);
      lane.appendChild(track);
    }

    const nameElement = lane.querySelector(".lane-name");
    const carElement = lane.querySelector(".race-car");
    const progressElement = lane.querySelector(".lane-progress");

    nameElement.textContent = `${index + 1}. ${player.name}`;

    carElement.textContent =
      carEmojis[player.car] || "🏎️";

    carElement.title = cars[player.car] || "Supercar";
    carElement.style.left =
      `calc(${Math.min(100, player.progress)}% - 35px)`;

    carElement.style.color = player.color;

    progressElement.style.width =
      Math.min(100, player.progress) + "%";

    lane.style.borderColor = player.color || "#00eaff";

    // Көшбасшылар жоғарыға көтеріледі
    raceLanes.appendChild(lane);
  });

  // Ойыннан шыққан қатысушылардың жолын өшіру
  const activeIds = new Set(players.map(p => "lane-" + p.id));

  [...raceLanes.children].forEach(lane => {
    if (!activeIds.has(lane.id)) {
      lane.remove();
    }
  });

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
    percent.textContent =
      Math.round(player.progress) + "%";

    item.append(position, name, percent);
    rankingList.appendChild(item);
  });
}

socket.on("race:started", () => {
  countdown.textContent = "GO!";

  setTimeout(() => {
    countdown.textContent = "";
  }, 800);
});

socket.on("race:finished", data => {
  raceFinished = true;

  clearInterval(countdownInterval);

  showScreen(resultScreen);

  const winners = data.winners || [];

  podium.innerHTML = "";

  const positions = [
    { label: "🥇 1-ОРЫН", className: "first" },
    { label: "🥈 2-ОРЫН", className: "second" },
    { label: "🥉 3-ОРЫН", className: "third" }
  ];

  winners.forEach((player, index) => {
    const card = document.createElement("div");
    card.className =
      "podium-card " + positions[index].className;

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
  podium.innerHTML = "";
  raceLanes.innerHTML = "";
  rankingList.innerHTML = "";
  countdown.textContent = "";
});

socket.on("connect_error", error => {
  console.error("Connection error:", error.message);
});
