const STORAGE_KEY = "heritage_guardian_demo_state_v1";

const ALERT_SEED = [
  {
    id: "alert-yunnan-mask",
    title: "云南红河州芒鼓舞面具工艺",
    location: "云南红河州",
    description: "仅存1位掌握传统工序的高龄传承人，存在失传风险。",
    urgency: "🔥🔥🔥",
    claimed: false
  },
  {
    id: "alert-shaanxi-shadow",
    title: "陕西皮影雕刻口述谱系",
    location: "陕西渭南",
    description: "核心口述谱系未系统记录，年轻学习者断层明显。",
    urgency: "🔥🔥",
    claimed: false
  },
  {
    id: "alert-guizhou-song",
    title: "黔东南古歌唱腔样本",
    location: "贵州黔东南",
    description: "村落迁移导致唱腔场景减少，素材散落难以汇总。",
    urgency: "🔥🔥",
    claimed: false
  }
];

const QUIZ_ANSWERS = {
  q1: "A",
  q2: "B",
  q3: "A"
};

const MARKER_META = {
  shandong: { label: "山东·剪纸", trigger: "知识闯关通关" },
  shaanxi: { label: "陕西·皮影", trigger: "记录者申请通过" },
  yunnan: { label: "云南·面具舞", trigger: "认领云南预警" }
};

function getDefaultState() {
  return {
    userProfile: {
      name: "守护者001",
      region: "上海",
      interests: ["民俗", "工艺", "口述史"]
    },
    mapProgress: {
      shandong: "locked",
      shaanxi: "locked",
      yunnan: "locked"
    },
    badges: [],
    alerts: ALERT_SEED.map((item) => ({ ...item })),
    chainLogs: [],
    completedQuizHeritage: [],
    recordSubmissions: []
  };
}

function normalizeState(input) {
  const defaults = getDefaultState();
  const state = input && typeof input === "object" ? input : {};

  const alertsById = new Map();
  if (Array.isArray(state.alerts)) {
    state.alerts.forEach((a) => {
      if (a && a.id) {
        alertsById.set(a.id, a);
      }
    });
  }

  return {
    userProfile: {
      name: state.userProfile?.name || defaults.userProfile.name,
      region: state.userProfile?.region || defaults.userProfile.region,
      interests: Array.isArray(state.userProfile?.interests)
        ? state.userProfile.interests
        : defaults.userProfile.interests
    },
    mapProgress: {
      shandong: state.mapProgress?.shandong === "lit" ? "lit" : "locked",
      shaanxi: state.mapProgress?.shaanxi === "lit" ? "lit" : "locked",
      yunnan: state.mapProgress?.yunnan === "lit" ? "lit" : "locked"
    },
    badges: Array.isArray(state.badges) ? state.badges : [],
    alerts: ALERT_SEED.map((seed) => ({
      ...seed,
      claimed: Boolean(alertsById.get(seed.id)?.claimed)
    })),
    chainLogs: Array.isArray(state.chainLogs) ? state.chainLogs : [],
    completedQuizHeritage: Array.isArray(state.completedQuizHeritage)
      ? state.completedQuizHeritage
      : [],
    recordSubmissions: Array.isArray(state.recordSubmissions)
      ? state.recordSubmissions
      : []
  };
}

function loadProgress() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return getDefaultState();
    }
    return normalizeState(JSON.parse(raw));
  } catch (_error) {
    return getDefaultState();
  }
}

function saveProgress(state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function randomHex(length) {
  const bytes = new Uint8Array(Math.ceil(length / 2));
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0"))
    .join("")
    .slice(0, length);
}

function generateHash(eventType, payload) {
  const base = `${eventType}:${JSON.stringify(payload)}:${Date.now()}`;
  let hash = 2166136261;
  for (let i = 0; i < base.length; i += 1) {
    hash ^= base.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const partA = (hash >>> 0).toString(16).padStart(8, "0");
  const partB = Date.now().toString(16).slice(-8).padStart(8, "0");
  const partC = randomHex(24);
  return `0x${partA}${partB}${partC}`.slice(0, 42);
}

let appState = loadProgress();

function nowLabel() {
  return new Date().toLocaleString("zh-CN", { hour12: false });
}

function addLog(eventType, description, payload) {
  const hash = generateHash(eventType, payload);
  appState.chainLogs.unshift({
    eventType,
    description,
    time: nowLabel(),
    hash
  });
  appState.chainLogs = appState.chainLogs.slice(0, 60);
  saveProgress(appState);
  return hash;
}

function ensureBadge(id, name) {
  const exists = appState.badges.some((badge) => badge.id === id);
  if (exists) {
    return false;
  }
  appState.badges.unshift({ id, name, at: nowLabel() });
  return true;
}

function lightMarker(markerId) {
  if (!MARKER_META[markerId]) {
    return false;
  }
  if (appState.mapProgress[markerId] === "lit") {
    return false;
  }
  appState.mapProgress[markerId] = "lit";
  return true;
}

function getGuardianTitle() {
  const litCount = Object.values(appState.mapProgress).filter((v) => v === "lit").length;
  if (litCount >= 10) {
    return "高级守护者";
  }
  if (litCount >= 3) {
    return "初级守护者";
  }
  if (litCount >= 1) {
    return "见习守护者";
  }
  return "新手守护者";
}

function completeQuiz(heritageId, score) {
  if (score < 3) {
    return {
      ok: false,
      message: `本次得分 ${score}/3，未通关，请再试一次。`
    };
  }

  const doneBefore = appState.completedQuizHeritage.includes(heritageId);
  if (!doneBefore) {
    appState.completedQuizHeritage.push(heritageId);
    ensureBadge("badge-paper-cut", "剪纸守护者奖牌");
    lightMarker("shandong");
    const hash = addLog("QUIZ_COMPLETE", "完成剪纸知识闯关", { heritageId, score });
    saveProgress(appState);
    return {
      ok: true,
      hash,
      message: "闯关成功，已获得剪纸守护者奖牌并完成上链存证。"
    };
  }

  return {
    ok: true,
    message: "你已完成过该闯关，本次不重复计数。"
  };
}

function claimAlert(alertId) {
  const alert = appState.alerts.find((item) => item.id === alertId);
  if (!alert) {
    return {
      ok: false,
      message: "预警不存在，请刷新页面后重试。"
    };
  }
  if (alert.claimed) {
    return {
      ok: false,
      message: "该预警已认领，无需重复操作。"
    };
  }

  alert.claimed = true;
  if (alert.id === "alert-yunnan-mask") {
    lightMarker("yunnan");
  }
  ensureBadge("badge-rescuer", "文化抢救者奖牌");
  const hash = addLog("ALERT_CLAIM", `认领预警：${alert.title}`, { alertId });
  saveProgress(appState);
  return {
    ok: true,
    hash,
    message: "认领成功，你已成为该线索的记录志愿者。"
  };
}

function submitRecord(formData) {
  const score = 88 + Math.floor(Math.random() * 8);
  const status = score >= 85 ? "AI审核通过" : "进入人工复核";
  const lighted = score >= 85 ? lightMarker("shaanxi") : false;
  if (score >= 85) {
    ensureBadge("badge-recorder", "非遗记录者奖牌");
  }

  const payload = {
    heritageName: formData.heritageName,
    location: formData.location,
    inheritor: formData.inheritor,
    score,
    status
  };

  const hash = addLog("RECORD_SUBMIT", `提交记录者申请：${formData.heritageName}`, payload);
  appState.recordSubmissions.unshift({
    ...payload,
    at: nowLabel(),
    hash
  });
  appState.recordSubmissions = appState.recordSubmissions.slice(0, 20);
  saveProgress(appState);

  return {
    score,
    status,
    hash,
    lighted
  };
}

function setResultBox(id, type, content) {
  const box = document.getElementById(id);
  if (!box) {
    return;
  }
  box.classList.remove("ok", "warn");
  if (type === "ok") {
    box.classList.add("ok");
  }
  if (type === "warn") {
    box.classList.add("warn");
  }
  box.innerHTML = content;
}

function renderAlerts() {
  const listEl = document.getElementById("alerts-list");
  listEl.innerHTML = "";
  appState.alerts.forEach((alert) => {
    const card = document.createElement("article");
    card.className = "alert-card";
    card.innerHTML = `
      <h3>${alert.title}</h3>
      <p class="meta">${alert.location}</p>
      <p>${alert.description}</p>
      <p class="urgency">紧急度：${alert.urgency}</p>
      <button class="btn btn-primary" data-claim="${alert.id}" ${alert.claimed ? "disabled" : ""}>
        ${alert.claimed ? "已认领" : "我要认领"}
      </button>
    `;
    listEl.appendChild(card);
  });
}

function renderMap() {
  const ids = ["shandong", "shaanxi", "yunnan"];
  ids.forEach((id) => {
    const marker = document.getElementById(`marker-${id}`);
    if (!marker) {
      return;
    }
    const lit = appState.mapProgress[id] === "lit";
    marker.classList.toggle("lit", lit);
  });

  const litCount = Object.values(appState.mapProgress).filter((v) => v === "lit").length;
  const tip = document.getElementById("map-tip");
  tip.textContent = `当前已点亮 ${litCount}/3 个地标，当前称号：${getGuardianTitle()}。`;
}

function renderProfile() {
  document.getElementById("profile-name").textContent = `昵称：${appState.userProfile.name}`;
  document.getElementById("profile-region").textContent = `地区：${appState.userProfile.region}`;
  document.getElementById("profile-title").textContent = `称号：${getGuardianTitle()}`;

  const badgeList = document.getElementById("badge-list");
  badgeList.innerHTML = "";
  if (!appState.badges.length) {
    badgeList.innerHTML = "<li>暂无奖牌，先去完成一次互动吧。</li>";
  } else {
    appState.badges.forEach((badge) => {
      const li = document.createElement("li");
      li.textContent = `${badge.name} · ${badge.at}`;
      badgeList.appendChild(li);
    });
  }

  const alertStatusList = document.getElementById("alert-status-list");
  alertStatusList.innerHTML = "";
  appState.alerts.forEach((alert) => {
    const li = document.createElement("li");
    li.textContent = `${alert.title}：${alert.claimed ? "已认领" : "待认领"}`;
    alertStatusList.appendChild(li);
  });

  const logList = document.getElementById("log-list");
  logList.innerHTML = "";
  if (!appState.chainLogs.length) {
    logList.innerHTML = "<li>暂无上链记录。</li>";
  } else {
    appState.chainLogs.forEach((log) => {
      const li = document.createElement("li");
      li.textContent = `[${log.time}] ${log.eventType} | ${log.description} | ${log.hash}`;
      logList.appendChild(li);
    });
  }
}

function renderKpi() {
  const litCount = Object.values(appState.mapProgress).filter((v) => v === "lit").length;
  document.getElementById("kpi-lit").textContent = String(litCount);
  document.getElementById("kpi-badge").textContent = String(appState.badges.length);
  document.getElementById("kpi-log").textContent = String(appState.chainLogs.length);
}

function renderAll() {
  renderAlerts();
  renderMap();
  renderProfile();
  renderKpi();
}

function handleQuizSubmit(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const formData = new FormData(form);
  const answer1 = formData.get("q1");
  const answer2 = formData.get("q2");
  const answer3 = formData.get("q3");

  if (!answer1 || !answer2 || !answer3) {
    setResultBox("quiz-result", "warn", "请先完成全部三题后再提交。");
    return;
  }

  const score =
    Number(answer1 === QUIZ_ANSWERS.q1) +
    Number(answer2 === QUIZ_ANSWERS.q2) +
    Number(answer3 === QUIZ_ANSWERS.q3);

  const result = completeQuiz("paper-cutting", score);
  if (result.ok) {
    const hashLine = result.hash ? `<br>上链哈希：<code>${result.hash}</code>` : "";
    setResultBox("quiz-result", "ok", `${result.message}<br>得分：${score}/3${hashLine}`);
  } else {
    setResultBox("quiz-result", "warn", result.message);
  }
  renderAll();
}

function handleAlertClaim(event) {
  const btn = event.target.closest("[data-claim]");
  if (!btn) {
    return;
  }
  const alertId = btn.getAttribute("data-claim");
  const result = claimAlert(alertId);
  if (result.ok) {
    setResultBox(
      "alerts-result",
      "ok",
      `${result.message}<br>上链哈希：<code>${result.hash}</code>`
    );
  } else {
    setResultBox("alerts-result", "warn", result.message);
  }
  renderAll();
}

function handleRecordSubmit(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const fd = new FormData(form);
  const payload = {
    heritageName: String(fd.get("heritageName") || "").trim(),
    location: String(fd.get("location") || "").trim(),
    inheritor: String(fd.get("inheritor") || "").trim(),
    description: String(fd.get("description") || "").trim()
  };

  if (!payload.heritageName || !payload.location || !payload.inheritor || !payload.description) {
    setResultBox("record-result", "warn", "请完整填写所有字段后再提交。");
    return;
  }

  const result = submitRecord(payload);
  const markerLine = result.lighted
    ? "<br>地图更新：陕西地标已点亮。"
    : "<br>地图更新：本次未触发点亮。";
  setResultBox(
    "record-result",
    result.status === "AI审核通过" ? "ok" : "warn",
    `${result.status}，可信度 ${result.score}%。${markerLine}<br>上链哈希：<code>${result.hash}</code>`
  );
  form.reset();
  renderAll();
}

function handleReset() {
  localStorage.removeItem(STORAGE_KEY);
  appState = getDefaultState();
  setResultBox("alerts-result", "", "演示数据已重置。");
  setResultBox("quiz-result", "", "");
  setResultBox("record-result", "", "");
  renderAll();
}

function init() {
  document.getElementById("alerts-list").addEventListener("click", handleAlertClaim);
  document.getElementById("quiz-form").addEventListener("submit", handleQuizSubmit);
  document.getElementById("recorder-form").addEventListener("submit", handleRecordSubmit);
  document.getElementById("reset-btn").addEventListener("click", handleReset);

  setResultBox("alerts-result", "", "选择一条预警并点击“我要认领”开始。");
  setResultBox("quiz-result", "", "完成三题后提交，答对3题即可领奖。");
  setResultBox("record-result", "", "填写记录者信息并提交，模拟AI审核结果。");
  renderAll();
}

init();
