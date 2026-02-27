import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import { getFirestore, doc, getDoc, setDoc, collection, getDocs, query, orderBy, limit } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";
import { getAuth, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js";

const firebaseConfig = {
  apiKey: "AIzaSyBRWTEI_zMiGS9ZQJrelSH6evb18gx1on8",
  authDomain: "mensagens-68cf4.firebaseapp.com",
  projectId: "mensagens-68cf4",
  storageBucket: "mensagens-68cf4.firebasestorage.app",
  messagingSenderId: "619122175372",
  appId: "1:619122175372:web:110bfe3a68aa6ebab5faa9",
  measurementId: "G-KQMG4W479R"
};

const ADMIN_UID = "7nIg2dUV0JV3IprWdDiMvHH3wOp2"; 

let db, auth, currentUser;
let GROQ_API_KEY = ""; 
let currentChapterText = "";
let adminUnlocked = false;
let remoteAdminPassword = null;

const sounds = {
    success: new Audio('https://www.myinstants.com/media/sounds/mario-coin.mp3'), 
    levelUp: new Audio('https://www.myinstants.com/media/sounds/final-fantasy-v-level-up.mp3'),  
    click: new Audio('https://actions.google.com/sounds/v1/cartoon/wood_plank_flick.ogg'), 
    error: new Audio('https://www.myinstants.com/media/sounds/erro.mp3'),
    combo: new Audio('https://www.myinstants.com/media/sounds/super-mario-mushroom-sound-effect.mp3') 
};

Object.values(sounds).forEach(s => { s.load(); s.volume = 0.4; });

function playSound(type) {
    if(sounds[type]) {
        try {
            const clone = sounds[type].cloneNode();
            clone.volume = 0.4;
            clone.play().catch(e => console.warn("Interaja para ouvir:", e));
        } catch(e) { console.warn("Erro som:", e); }
    }
}

function carregarDadosSeguro(chave, valorPadrao) {
    try { const dado = localStorage.getItem(chave); if (!dado || dado === "undefined" || dado === "null") return valorPadrao; return JSON.parse(dado); } catch (e) { return valorPadrao; }
}

let allTasks = carregarDadosSeguro('myRoutineTasksV7', {0:[],1:[],2:[],3:[],4:[],5:[],6:[]});
if (typeof allTasks !== 'object') allTasks = {0:[],1:[],2:[],3:[],4:[],5:[],6:[]};

let historyLog = carregarDadosSeguro('routineHistoryV7', []);
if (!Array.isArray(historyLog)) historyLog = [];

let medals = carregarDadosSeguro('userMedals', { gold: 0, silver: 0, bronze: 0 });
let userLevel = parseInt(localStorage.getItem('userLevel')) || 1;
let userScore = parseInt(localStorage.getItem('userScore')) || 0;
let lastEvaluationDate = localStorage.getItem('lastEvalDate');
let bibleStreak = parseInt(localStorage.getItem('bibleStreak')) || 0;
let lastBibleDate = localStorage.getItem('lastBibleDate');
let isSupporter = localStorage.getItem('isSupporter') === 'true';
let lastLocalUpdate = localStorage.getItem('lastLocalUpdate') || new Date().toISOString();

let userCustom = carregarDadosSeguro('userCustomV1', { nickname: "", avatar: "👤", themeColor: "#05d5ff" });
if(userCustom.themeColor) document.documentElement.style.setProperty('--pop-cyan', userCustom.themeColor);

let trophies = carregarDadosSeguro('userTrophiesV1', { owl: false, machine: false, veteran: false });

let todayIndex = new Date().getDay(); 
let viewIndex = todayIndex; 
let selectedRepeats = new Set(); 
let editingTaskIndex = null;
let alarmEnabled = false;
let readingTimer = null; 
let secondsRead = 0; 
let isReadingComplete = false;

let lastTaskCompletionTime = 0;
let comboCount = 0;
const categoryColors = { 'trabalho': 'var(--cat-trabalho)', 'saude': 'var(--cat-saude)', 'estudos': 'var(--cat-estudos)', 'casa': 'var(--cat-casa)', 'lazer': 'var(--cat-lazer)', 'eclesiastico': 'var(--cat-eclesiastico)', 'outros': 'var(--cat-outros)' };
const dailyQuotes = ["Tudo posso naquele que me fortalece.", "Seja forte e corajoso.", "Entrega o teu caminho ao Senhor.", "O Senhor é o meu pastor."];
const alarmAudio = new Audio('https://actions.google.com/sounds/v1/alarms/beep_short.ogg');

// --- SISTEMA ANTI-DISTRACÃO (DEEP WORK) ---
let deepWorkEndTime = null;

window.startDeepWork = function() {
    if(!confirm("⚠️ MODO HARDCORE!\nSerão 25 minutos de FOCO TOTAL.\nSe você trocar de aba ou sair do app, o foco será cancelado e você falhará.\n\nIniciar?")) return;
    playSound('click');
    deepWorkEndTime = Date.now() + (25 * 60 * 1000); // 25 min
    window.showToast("Deep Work Iniciado! Mantenha a tela aberta.", "warning");
    document.getElementById('btnDeepWork').style.display = 'none';
    document.querySelector('.timer-svg').classList.add('deep-work-active');
}

// Intercetar saída da janela (Mudança de Aba)
document.addEventListener("visibilitychange", () => {
    if (document.hidden && deepWorkEndTime) {
        deepWorkEndTime = null; // Falhou
        document.getElementById('btnDeepWork').style.display = 'inline-block';
        document.querySelector('.timer-svg').classList.remove('deep-work-active');
        window.showToast("Você saiu do app! Foco quebrado.", "error");
        playSound('error');
    }
});

// --- MISSÃO SURPRESA (ANTI-CHEAT) ---
let sqTargetTime = null;
let sqTimerInterval = null;
let currentSQXP = 0;

window.openSideQuest = async function() {
    const modal = document.getElementById('sideQuestModal');
    const titleEl = document.getElementById('sqTitle');
    const descEl = document.getElementById('sqDesc');
    const btn = document.getElementById('sqBtnAction');
    const rewardBox = document.getElementById('sqRewardInfo');
    
    modal.style.display = 'flex';
    titleEl.innerText = "Gerando Missão...";
    descEl.innerText = "A IA está pensando num desafio físico ou mental...";
    btn.disabled = true;
    btn.innerText = "AGUARDE...";
    btn.style.background = "var(--input-bg)";
    rewardBox.style.display = 'none';

    let apiKey = await waitForCloudKey(); 
    if(!apiKey) { titleEl.innerText = "Erro!"; descEl.innerText = "IA Offline."; return; }

    try {
        const prompt = `Gere um mini-desafio realista de produtividade, exercício ou organização para fazer agora mesmo. Retorne APENAS um JSON: { "title": "Título", "description": "O que fazer exatamente", "minutes": <numero de 2 a 5>, "xp": <numero de 30 a 100> }`;
        const response = await fetch("https://api.groq.com/openai/v1/chat/completions", { method: "POST", headers: { "Content-Type": "application/json", "Authorization": `Bearer ${apiKey}` }, body: JSON.stringify({ model: "llama-3.3-70b-versatile", messages: [{ role: "user", content: prompt }], temperature: 0.9 }) });
        const jsonResp = await response.json(); const data = extractJSON(jsonResp.choices[0].message.content);
        
        if(!data) throw new Error("JSON fail");

        titleEl.innerText = data.title;
        descEl.innerText = data.description;
        document.getElementById('sqXP').innerText = data.xp;
        document.getElementById('sqTime').innerText = data.minutes;
        rewardBox.style.display = 'block';
        currentSQXP = data.xp;
        
        btn.disabled = false;
        btn.innerText = "ACEITAR E INICIAR";
        btn.style.background = "var(--pop-green)";
        btn.onclick = () => { startSideQuestCountdown(data.minutes); };

    } catch (e) {
        titleEl.innerText = "Tente Novamente";
        descEl.innerText = "A IA está descansando agora.";
    }
}

function startSideQuestCountdown(minutes) {
    playSound('click');
    const btn = document.getElementById('sqBtnAction');
    sqTargetTime = Date.now() + (minutes * 60 * 1000);
    btn.disabled = true;
    btn.style.background = "var(--input-bg)";
    
    clearInterval(sqTimerInterval);
    sqTimerInterval = setInterval(() => {
        const remain = Math.floor((sqTargetTime - Date.now()) / 1000);
        if (remain <= 0) {
            clearInterval(sqTimerInterval);
            btn.disabled = false;
            btn.innerText = "RESGATAR RECOMPENSA";
            btn.style.background = "var(--pop-yellow)";
            playSound('success');
            btn.onclick = finishSideQuest;
        } else {
            const m = Math.floor(remain / 60);
            const s = remain % 60;
            btn.innerText = `EM ANDAMENTO (${m}:${s<10?'0':''}${s})`;
        }
    }, 1000);
}

function finishSideQuest() {
    playSound('levelUp');
    fireConfetti(true);
    showFloatingXP(currentSQXP);
    window.showToast(`Missão Concluída! +${currentSQXP} XP`, "combo");
    closeSideQuest();
}

window.closeSideQuest = function() {
    document.getElementById('sideQuestModal').style.display = 'none';
    clearInterval(sqTimerInterval);
    sqTargetTime = null;
}

// --- RENOVAÇÃO SEMANAL ---
window.checkWeeklyReset = function() {
    const now = new Date(); const currentDay = now.getDay(); let hasChanges = false;
    for (let d = 0; d < 7; d++) {
        if (!allTasks[d]) continue;
        const diff = d - currentDay; const targetDate = new Date(); targetDate.setDate(now.getDate() + diff); const targetDateString = targetDate.toLocaleDateString();
        allTasks[d].forEach(task => {
            if (task.done) {
                let needsReset = true;
                if (task.completedAt) { const taskDateString = new Date(task.completedAt).toLocaleDateString(); if (taskDateString === targetDateString) needsReset = false; }
                if (needsReset) { task.done = false; task.completedAt = null; task.status = null; hasChanges = true; }
            }
        });
    }
    if (hasChanges) { saveAll(); if (typeof renderTasks === "function") renderTasks(); }
};

function recarregarVariaveisGlobais() {
    allTasks = carregarDadosSeguro('myRoutineTasksV7', {0:[],1:[],2:[],3:[],4:[],5:[],6:[]});
    if (typeof allTasks !== 'object') allTasks = {0:[],1:[],2:[],3:[],4:[],5:[],6:[]};
    medals = carregarDadosSeguro('userMedals', { gold: 0, silver: 0, bronze: 0 });
    userLevel = parseInt(localStorage.getItem('userLevel')) || 1;
    userScore = parseInt(localStorage.getItem('userScore')) || 0;
    isSupporter = localStorage.getItem('isSupporter') === 'true';
    lastLocalUpdate = localStorage.getItem('lastLocalUpdate');
    userCustom = carregarDadosSeguro('userCustomV1', { nickname: "", avatar: "👤", themeColor: "#05d5ff" });
    trophies = carregarDadosSeguro('userTrophiesV1', { owl: false, machine: false, veteran: false });
    
    todayIndex = new Date().getDay(); 
    window.checkWeeklyReset();
    window.updateProfileUI();
    renderTasks();
    updateMedalsUI();
    updateScoreUI();
    checkBibleQuestState();
    checkEvaluationButton();
    renderTrophies();
    updateTimer(); 
}

// --- TROFÉUS UI ---
function renderTrophies() {
    if(trophies.owl) document.getElementById('trophyOwl').classList.add('unlocked');
    if(trophies.machine) document.getElementById('trophyMachine').classList.add('unlocked');
    if(trophies.veteran) document.getElementById('trophyVeteran').classList.add('unlocked');
}

function unlockTrophy(id, name) {
    if(!trophies[id]) {
        trophies[id] = true;
        window.showToast(`🏆 Troféu Desbloqueado: ${name}!`, "combo");
        playSound('levelUp');
        renderTrophies();
        saveAll();
    }
}

// --- VIP E PERSONALIZAÇÃO ---
window.updateProfileUI = function() {
    const avatarEl = document.getElementById('displayAvatar'); const nickEl = document.getElementById('displayNickname');
    if(avatarEl) avatarEl.innerText = userCustom.avatar || '👤';
    if(nickEl) nickEl.innerText = userCustom.nickname || 'Jogador';
    if(userCustom.themeColor) document.documentElement.style.setProperty('--pop-cyan', userCustom.themeColor);
}

window.openProfileEdit = function() {
    playSound('click'); const modal = document.getElementById('profileEditModal');
    document.getElementById('editNickname').value = userCustom.nickname || ''; document.getElementById('editAvatar').value = userCustom.avatar || '👤'; document.getElementById('editColor').value = userCustom.themeColor || '#05d5ff';
    const ouros = medals.gold || 0;
    if(ouros >= 1) document.getElementById('boxNick').classList.remove('locked'); else document.getElementById('boxNick').classList.add('locked');
    if(ouros >= 3) document.getElementById('boxAvatar').classList.remove('locked'); else document.getElementById('boxAvatar').classList.add('locked');
    if(ouros >= 5) document.getElementById('boxColor').classList.remove('locked'); else document.getElementById('boxColor').classList.add('locked');
    modal.classList.add('show');
}

window.saveProfileEdit = function() {
    playSound('success'); const ouros = medals.gold || 0;
    if(ouros >= 1) userCustom.nickname = document.getElementById('editNickname').value.trim();
    if(ouros >= 3) userCustom.avatar = document.getElementById('editAvatar').value.trim() || '👤';
    if(ouros >= 5) userCustom.themeColor = document.getElementById('editColor').value;
    localStorage.setItem('userCustomV1', JSON.stringify(userCustom)); saveAll(); window.updateProfileUI(); document.getElementById('profileEditModal').classList.remove('show'); window.showToast("Perfil VIP Atualizado!", "success"); fireConfetti(true);
}

window.loadLeaderboard = async function() {
    const container = document.getElementById('leaderboardList');
    if(!db || !container) return;
    container.innerHTML = '<div class="loader-spinner" style="width:25px; height:25px; margin:15px auto;"></div>';
    try {
        const q = query(collection(db, "rotinas"), orderBy("score", "desc"), limit(3));
        const snap = await getDocs(q);
        container.innerHTML = ""; let rank = 1; const emojis = ['👑', '🥈', '🥉']; const colors = ['var(--pop-yellow)', '#c0c0c0', '#cd7f32'];
        snap.forEach(docSnap => {
            const data = docSnap.data(); const score = data.score || 0; let nickname = "Jogador"; let avatar = "👤";
            if(data.custom && data.custom.nickname) { nickname = data.custom.nickname; if(data.custom.avatar) avatar = data.custom.avatar; } 
            else if(data.email) { nickname = data.email.split('@')[0]; nickname = nickname.charAt(0).toUpperCase() + nickname.slice(1); }
            if(nickname.length > 12) nickname = nickname.substring(0, 12) + '...';
            const row = document.createElement('div'); row.style.display = 'flex'; row.style.justifyContent = 'space-between'; row.style.alignItems = 'center'; row.style.padding = '12px 0'; row.style.borderBottom = rank < 3 ? '1px dashed rgba(255,255,255,0.1)' : 'none';
            row.innerHTML = `<div style="display:flex; align-items:center; gap:12px;"><div style="font-size:1.6rem; filter: drop-shadow(0 2px 4px rgba(0,0,0,0.5));">${emojis[rank-1]} ${avatar}</div><div style="font-weight:800; color:${colors[rank-1]}; font-size:1.1rem; font-family:'Fredoka'; letter-spacing:0.5px;">${nickname}</div></div><div style="background:rgba(0,0,0,0.4); padding:5px 12px; border-radius:15px; border:1px solid ${colors[rank-1]}; font-family:monospace; color:white; font-weight:bold; font-size:1rem; box-shadow: 0 0 10px ${colors[rank-1]}33;">${score} XP</div>`;
            container.appendChild(row); rank++;
        });
        if(rank === 1) container.innerHTML = '<p style="text-align:center; color:var(--text-muted); font-size:0.9rem;">Nenhum jogador no ranking ainda.</p>';
    } catch(e) { console.error("Erro Leaderboard:", e); container.innerHTML = '<p style="text-align:center; color:var(--pop-pink); font-size:0.8rem;">Erro ao carregar o ranking.</p>'; }
}

window.showToast = function(msg, type = 'info') {
    const c = document.getElementById('toast-container'); const t = document.createElement('div'); t.className = `gamer-toast ${type}`;
    let icon = '<i class="ph-fill ph-info"></i>'; 
    if(type==='success') icon='<i class="ph-fill ph-check-circle"></i>'; else if(type==='warning') icon='<i class="ph-fill ph-warning"></i>'; else if(type==='error') icon='<i class="ph-fill ph-x-circle"></i>'; else if(type==='quest') icon='<i class="ph-fill ph-scroll"></i>'; else if(type==='combo') icon='<i class="ph-fill ph-lightning"></i>';
    t.innerHTML = `<span>${icon}</span> <span>${msg}</span>`; c.prepend(t);
    setTimeout(() => { t.classList.add('leaving'); setTimeout(() => t.remove(), 300); }, 4000);
}

window.abrirDoacao = function() { document.getElementById('donationOverlay').classList.add('show'); document.querySelector('.floating-donate-btn').classList.add('stop-pulse'); playSound('click'); }
window.fecharDoacao = function() { document.getElementById('donationOverlay').classList.remove('show'); }
window.fazerDoacao = function() { isSupporter = true; saveAll(); window.open('https://mpago.la/17HANiT', '_blank'); fecharDoacao(); alert("Obrigado pelo apoio! ❤️"); fireConfetti(true); playSound('levelUp'); }
window.usarGratis = function() { sessionStorage.setItem("donationDismissed", "true"); fecharDoacao(); window.showToast("Bom uso! Considere apoiar futuramente.", "info"); }
window.fecharAdmin = function() { document.getElementById('adminModal').classList.remove('show'); }

window.showMasterTab = function(tabName) {
    document.getElementById('tab-master-config').style.display = tabName === 'config' ? 'block' : 'none';
    document.getElementById('tab-master-users').style.display = tabName === 'users' ? 'block' : 'none';
    if(tabName === 'users') window.carregarUsuariosReais();
}

window.salvarMasterConfig = async function() {
    const newKey = document.getElementById('masterApiKey').value; const newPass = document.getElementById('masterAdminPass').value; const msg = document.getElementById('masterGlobalMsg').value;
    try { await setDoc(doc(db, "config_sistema", "admin"), { globalGroqKey: newKey, password: newPass, globalMessage: msg }, { merge: true }); playSound('success'); window.showToast("Configurações Master Salvas!", "success"); window.remoteAdminPassword = newPass; window.GROQ_API_KEY = newKey; } catch(e) { playSound('error'); alert("Erro: " + e.message); }
}

window.carregarUsuariosReais = async function() {
    const container = document.getElementById('usersListContainer'); document.getElementById('totalUsersCount').innerText = "Buscando..."; container.innerHTML = '<div class="loader-spinner" style="margin:20px auto;"></div>';
    try {
        const q = query(collection(db, "rotinas")); const snap = await getDocs(q); container.innerHTML = ""; let total = 0; let onlineCount = 0; const now = new Date();
        snap.forEach(docSnap => {
            const data = docSnap.data(); const uid = docSnap.id; total++; let isOnline = false; let lastSeenStr = "Nunca";
            if(data.lastActive) { const lastDate = new Date(data.lastActive); const diffSec = (now - lastDate) / 1000; if(diffSec < 300) { isOnline = true; onlineCount++; } lastSeenStr = lastDate.toLocaleDateString() + " " + lastDate.toLocaleTimeString().slice(0,5); }
            const card = document.createElement('div'); card.style.background = isOnline ? "rgba(0, 255, 159, 0.15)" : "rgba(255,255,255,0.05)"; card.style.padding = "10px"; card.style.borderRadius = "10px"; card.style.borderLeft = isOnline ? "4px solid var(--pop-green)" : "4px solid #555"; card.style.marginBottom = "5px";
            const loc = data.location ? `${data.location.city}, ${data.location.region}` : "Local desc."; let deviceIcon = '❓';
            if(data.device) { if(data.device.includes('Android')) deviceIcon = '📱 Android'; else if(data.device.includes('iPhone')) deviceIcon = '📱 iPhone'; else if(data.device.includes('Windows')) deviceIcon = '💻 PC'; else if(data.device.includes('Mac')) deviceIcon = '🍎 Mac'; }
            card.innerHTML = `<div style="display:flex; justify-content:space-between; align-items:center;"><strong style="color:white; font-size:0.9rem;">${data.email || "Sem Email"}</strong><span style="font-size:0.7rem; background:${isOnline?'var(--pop-green)':'#444'}; color:${isOnline?'black':'#aaa'}; padding:2px 6px; border-radius:4px; font-weight:bold;">${isOnline ? 'ONLINE' : 'OFF'}</span></div><div style="font-size:0.75rem; color:#ccc; margin-top:5px; line-height:1.4; display:flex; justify-content:space-between; align-items:flex-end;"><div><i class="ph-fill ph-map-pin" style="color:var(--pop-cyan)"></i> ${loc} | ${deviceIcon}<br><i class="ph-fill ph-clock"></i> Visto: ${lastSeenStr}<br><i class="ph-fill ph-star" style="color:var(--pop-yellow)"></i> Nível: ${data.level || 1} | XP: ${data.score || 0}</div><button onclick="presentearXP('${uid}', ${data.score || 0}, '${data.email || 'Jogador'}')" style="background:linear-gradient(45deg, var(--pop-yellow), #ff9a00); color:black; border:none; padding:5px 10px; border-radius:5px; font-weight:900; cursor:pointer; font-size:0.75rem; box-shadow: 0 2px 5px rgba(255,215,0,0.3);"><i class="ph-bold ph-gift"></i> DAR XP</button></div>`;
            container.appendChild(card);
        });
        document.getElementById('totalUsersCount').innerText = `Total: ${total} | Online: ${onlineCount}`;
    } catch(e) { container.innerHTML = `<p style="color:var(--pop-pink); padding:10px;">Erro: ${e.message}<br><small>Verifique se as Regras do Firestore permitem que seu UID leia todas as coleções.</small></p>`; }
}

window.presentearXP = async function(uid, currentScore, email) {
    const extra = prompt(`Quantos XP você quer dar para ${email}?`); if (!extra) return; const extraNum = parseInt(extra);
    if (isNaN(extraNum) || extraNum <= 0) { window.showToast("Valor inválido.", "error"); return; }
    if(!confirm(`Confirmar envio de +${extraNum} XP para ${email}?`)) return;
    try { await setDoc(doc(db, "rotinas", uid), { score: currentScore + extraNum }, { merge: true }); playSound('levelUp'); fireConfetti(true); window.showToast(`Presente de +${extraNum} XP enviado!`, "success"); window.carregarUsuariosReais(); } catch(e) { window.showToast("Erro ao enviar.", "error"); }
}

window.switchTab = function(viewId, btn) {
    playSound('click');
    document.querySelectorAll('.view-section').forEach(el => el.classList.remove('active'));
    document.getElementById(viewId).classList.add('active');
    document.querySelectorAll('.nav-btn').forEach(el => el.classList.remove('active'));
    if(btn) btn.classList.add('active');
    if(viewId === 'view-tasks') { cancelEdit(); renderTasks(); }
    if(viewId === 'view-profile') { updateSkippedStats(); checkEvaluationButton(); checkApiStatus(); window.loadLeaderboard(); renderTrophies(); }
}

window.toggleTheme = function() { document.body.classList.toggle('light-mode'); localStorage.setItem('lightMode', document.body.classList.contains('light-mode')); playSound('click'); }

window.forceDownloadCloud = async function() {
    if(!db || !currentUser) return;
    if(!confirm("Tem certeza? Isso substituirá os dados locais pelos da nuvem.")) return;
    try {
        const docRef = doc(db, "rotinas", currentUser.uid); const docSnap = await getDoc(docRef);
        if(docSnap.exists()) {
            const cloudData = docSnap.data();
            let tasksToSave = cloudData.tasks; if (typeof tasksToSave === 'string') { try { tasksToSave = JSON.parse(tasksToSave); } catch(e) {} }
            if(tasksToSave) { localStorage.setItem('myRoutineTasksV7', JSON.stringify(tasksToSave)); allTasks = tasksToSave; }
            if(cloudData.medals) localStorage.setItem('userMedals', JSON.stringify(cloudData.medals));
            if(cloudData.level) localStorage.setItem('userLevel', cloudData.level);
            if(cloudData.score) localStorage.setItem('userScore', cloudData.score);
            if(cloudData.lastUpdate) localStorage.setItem('lastLocalUpdate', cloudData.lastUpdate);
            if(cloudData.custom) localStorage.setItem('userCustomV1', JSON.stringify(cloudData.custom));
            if(cloudData.trophies) localStorage.setItem('userTrophiesV1', JSON.stringify(cloudData.trophies));
            recarregarVariaveisGlobais(); playSound('success'); window.showToast("Sincronização forçada concluída!", "success");
        } else { playSound('error'); window.showToast("Nenhum dado encontrado na nuvem.", "warning"); }
    } catch(e) { playSound('error'); alert("Erro ao baixar."); }
}

window.evaluateDay = function() { 
    const todayStr = new Date().toLocaleDateString(); 
    if (lastEvaluationDate === todayStr) { window.showToast("Já avaliado hoje!", "info"); return; } 
    const tasks = allTasks[todayIndex]; 
    if (!tasks || tasks.length === 0) { window.showToast("Sem tarefas hoje.", "warning"); return; } 
    let lastTaskMinutes = 0; 
    tasks.forEach(t => { const [h, m] = t.time.split(':').map(Number); const mins = h*60+m; if(mins>lastTaskMinutes) lastTaskMinutes=mins; }); 
    const now = new Date(); const curMin = now.getHours()*60+now.getMinutes(); 
    if(curMin < lastTaskMinutes) { window.showToast(`Aguarde o fim do dia!`, "error"); playSound('error'); return; } 
    const total = tasks.length; const done = tasks.filter(t => t.done).length; const onTime = tasks.filter(t => t.done && t.status === "ontime").length; const rateDone = done/total; 
    let won = null; 
    if (rateDone === 1 && onTime/total >= 0.8) { medals.gold++; won = "🥇 OURO (Perfeito!)"; fireConfetti(true); showFloatingXP(200); playSound('levelUp'); } 
    else if (rateDone >= 0.9) { medals.silver++; won = "🥈 PRATA (Quase lá)"; fireConfetti(false); showFloatingXP(100); playSound('success'); } 
    else if (rateDone >= 0.5) { medals.bronze++; won = "🥉 BRONZE (Esforçado)"; fireConfetti(false); showFloatingXP(50); playSound('success'); } 
    if (won) { window.showToast(`Ganhou: ${won}`, "success"); lastEvaluationDate = todayStr; localStorage.setItem('lastEvalDate', lastEvaluationDate); saveAll(); checkLevelUp(); } 
    else { window.showToast("Tente ser mais pontual amanhã!", "warning"); playSound('error'); } 
    checkEvaluationButton(); 
}

window.exportBackup = function() { 
    const data = { version: "v89", date: new Date().toISOString(), tasks: allTasks, history: historyLog, medals: medals, level: userLevel, score: userScore, journal: localStorage.getItem('dailyJournal') || "", bibleStreak: bibleStreak, lastBibleDate: lastBibleDate, lastEvalDate: lastEvaluationDate, isSupporter: isSupporter }; 
    const b = new Blob([JSON.stringify(data)], {type:'application/json'}); const u = URL.createObjectURL(b); const a = document.createElement('a'); a.href=u; a.download=`rotina-pro-${new Date().toISOString().slice(0,10)}.json`; a.click(); window.showToast("Backup salvo!", "success"); playSound('success');
}

window.importBackup = function(elm) { 
    const f = elm.files[0]; if(!f) return; 
    if(!confirm('Restaurar backup e atualizar Nuvem?')) return; 
    const r = new FileReader(); 
    r.onload = async e => { 
        try { 
            const d = JSON.parse(e.target.result); 
            let tasks = d.tasks; while (typeof tasks === 'string') { try { tasks = JSON.parse(tasks); } catch(e) { break; } }
            localStorage.setItem('myRoutineTasksV7', JSON.stringify(tasks)); 
            if(d.medals) localStorage.setItem('userMedals', JSON.stringify(d.medals));
            if(d.level) localStorage.setItem('userLevel', d.level);
            if(d.score) localStorage.setItem('userScore', d.score);
            if(d.isSupporter) localStorage.setItem('isSupporter', d.isSupporter);
            localStorage.setItem('lastLocalUpdate', new Date().toISOString());
            if (window.saveToFirebase) { await window.saveToFirebase(); alert("Dados salvos na nuvem!"); } else { alert("Dados restaurados localmente."); }
            recarregarVariaveisGlobais();
        } catch(err) { alert("Erro ao ler backup."); } 
    }; r.readAsText(f); 
}

window.clearHistory = function() { if(confirm("Apagar tudo? Irreversível.")) { localStorage.clear(); location.reload(); } }

window.toggleAlarm = async function() { 
    if (!alarmEnabled) { let perm = Notification.permission; if (perm !== 'granted') { perm = await Notification.requestPermission(); }
        if (perm === 'granted') { alarmEnabled = true; window.showToast("Notificações e Alarme ON", "success"); playSound('success'); } else { window.showToast("Permissão negada pelo navegador!", "error"); playSound('error'); }
    } else { alarmEnabled = false; window.showToast("Alarme OFF", "info"); playSound('click'); }
}

window.toggleTask = function(index) { 
    const tasks = allTasks[viewIndex] || []; const task = tasks[index]; 
    if (viewIndex !== todayIndex) return window.showToast("Dias anteriores são somente leitura.", "warning");
    
    if (task.done) { 
        playSound('error'); window.showToast("Tarefa já concluída! Não é possível desfazer.", "error");
        const listItems = document.getElementById('taskList').children;
        if(listItems[index]) { const li = listItems[index]; const checkbox = li.querySelector('.task-checkbox'); if(checkbox) checkbox.checked = true; li.classList.add('shake'); setTimeout(() => li.classList.remove('shake'), 500); }
        return; 
    }

    const now = new Date(); const [h, m] = task.time.split(':').map(Number); const taskDate = new Date(); taskDate.setHours(h, m, 0, 0);
    if (now < taskDate) { 
        playSound('error'); const li = document.getElementById('taskList').children[index]; if(li) li.querySelector('.task-checkbox').checked = false;
        return window.showToast("Aguarde o horário! Sem pressa.", "warning"); 
    }
    
    const diffMinutes = (now - taskDate) / 60000; const currentTime = Date.now();
    if (currentTime - lastTaskCompletionTime < 5000) { comboCount++; playSound('combo'); window.showToast(`COMBO x${comboCount}! (+${comboCount * 5} XP)`, "combo"); showFloatingXP(comboCount * 5); } else { comboCount = 1; playSound('success'); }
    lastTaskCompletionTime = currentTime;

    // Conquista: Máquina (Combo x5)
    if(comboCount >= 5) unlockTrophy('machine', 'Máquina');

    // Conquista: Coruja (Entre 00h e 06h)
    if(now.getHours() >= 0 && now.getHours() < 6) unlockTrophy('owl', 'Coruja');

    let statusHtml = "";
    if (diffMinutes > 15) { task.status = "late"; showFloatingXP(5); statusHtml = `<span class="late">ATRASO</span>`; if(comboCount === 1) window.showToast("Tarefa atrasada! (+5 XP)", "warning"); } else { task.status = "ontime"; showFloatingXP(10); statusHtml = `<span class="punctual">PONTUAL</span>`; fireConfetti(false); }
    
    task.completedAt = new Date().toISOString(); task.done = true; saveAll(); 
    
    const listItems = document.getElementById('taskList').children;
    if(listItems[index]) {
        const li = listItems[index]; li.classList.add('completed'); li.querySelector('.task-checkbox').checked = true;
        const header = li.querySelector('.task-header'); if(header && !header.querySelector('.late') && !header.querySelector('.punctual')) { header.insertAdjacentHTML('beforeend', statusHtml); }
    }
    updateDailyProgress();
}

window.handleAction = function() { 
    const time = document.getElementById('taskTime').value; const title = document.getElementById('taskDesc').value; const cat = document.getElementById('taskCategory').value; 
    if(!time || !title) { window.showToast("Preencha tudo!", "warning"); playSound('error'); return; } 
    if(!allTasks[viewIndex]) allTasks[viewIndex] = [];
    if(editingTaskIndex !== null) { allTasks[viewIndex][editingTaskIndex] = { time, title, category: cat, done: false, completedAt: null }; saveAll(); renderTasks(); cancelEdit(); window.showToast("Editado!", "info"); } 
    else { const days = selectedRepeats.size > 0 ? Array.from(selectedRepeats) : [viewIndex]; days.forEach(d => { if(!allTasks[d]) allTasks[d] = []; allTasks[d].push({ time, title, category: cat, done: false, completedAt: null }); }); saveAll(); renderTasks(); document.getElementById('taskDesc').value = ''; selectedRepeats.clear(); document.querySelectorAll('.repeat-btn').forEach(b => b.classList.remove('active')); window.showToast("Criado!", "success"); playSound('success'); } 
}

window.deleteTask = function(i) { if(confirm('Apagar?')) { allTasks[viewIndex].splice(i, 1); saveAll(); renderTasks(); window.showToast("Apagado.", "error"); playSound('click'); } }
window.startEdit = function(i) { editingTaskIndex = i; const t = allTasks[viewIndex][i]; document.getElementById('taskTime').value = t.time; document.getElementById('taskDesc').value = t.title; document.getElementById('taskCategory').value = t.category; document.getElementById('mainActionBtn').innerHTML = "<i class='ph-bold ph-floppy-disk'></i>"; document.getElementById('mainActionBtn').classList.add('editing-mode'); document.getElementById('editControls').style.display = 'block'; }
window.cancelEdit = function() { editingTaskIndex = null; document.getElementById('taskTime').value = ''; document.getElementById('taskDesc').value = ''; document.getElementById('mainActionBtn').innerHTML = "<i class='ph-bold ph-plus'></i>"; document.getElementById('mainActionBtn').classList.remove('editing-mode'); document.getElementById('editControls').style.display = 'none'; }
window.toggleRepeat = function(i) { if(editingTaskIndex !== null) return; const btn = document.getElementById(`rep${i}`); if(selectedRepeats.has(i)) { selectedRepeats.delete(i); btn.classList.remove('active'); } else { selectedRepeats.add(i); btn.classList.add('active'); } }
window.switchViewDay = function(i) { viewIndex = i; cancelEdit(); renderDayButtons(); renderTasks(); }

window.openBibleReader = async function() {
    const modal = document.getElementById('bibleReaderModal'); modal.classList.add('show');
    document.getElementById('bibleTextContent').style.display = 'block'; document.getElementById('quizContent').style.display = 'none'; document.getElementById('readerFooter').style.display = 'block';
    const contentDiv = document.getElementById('bibleTextContent');
    contentDiv.innerHTML = `<div style="text-align:center; padding:50px; color:var(--pop-yellow);"><i class="ph-duotone ph-cloud-arrow-down" style="font-size:4rem; animation:pulse 1s infinite;"></i><h3 style="margin-top:20px;">Sincronizando...</h3><p style="font-size:0.9rem; color:var(--text-muted);">Buscando credenciais...</p></div>`;
    const btn = document.getElementById('btnConfirmRead'); btn.classList.remove('unlocked'); btn.disabled = true; btn.innerText = "AGUARDE..."; btn.onclick = startQuiz; isReadingComplete = false; secondsRead = 0;

    let apiKey = await waitForCloudKey(); if(apiKey) apiKey = apiKey.trim();

    if(apiKey) {
        contentDiv.innerHTML = `<div style="text-align:center; padding:50px; color:var(--pop-cyan);"><i class="ph-duotone ph-cpu" style="font-size:4rem; animation:pulse 1s infinite;"></i><h3 style="margin-top:20px;">Gerando Missão...</h3><p style="font-size:0.9rem; color:var(--text-muted);">Conectando ao Llama 3.3...</p></div>`;
        try {
            const books = [ { n: "Salmos", max: 150 }, { n: "Provérbios", max: 31 }, { n: "Eclesiastes", max: 12 }, { n: "João", max: 21 }, { n: "Romanos", max: 16 }, { n: "Tiago", max: 5 } ];
            const b = books[Math.floor(Math.random() * books.length)]; const c = Math.floor(Math.random() * b.max) + 1;
            const prompt = `Escreva o texto bíblico completo do livro de ${b.n}, Capítulo ${c}. Retorne APENAS um JSON válido e estrito no formato: { "reference": "${b.n} ${c}", "verses": [ { "verse": 1, "text": "texto" } ] }`;
            const response = await fetch("https://api.groq.com/openai/v1/chat/completions", { method: "POST", headers: { "Content-Type": "application/json", "Authorization": `Bearer ${apiKey}` }, body: JSON.stringify({ model: "llama-3.3-70b-versatile", messages: [{ role: "user", content: prompt }], temperature: 0.8 }) });
            if(!response.ok) throw new Error(`Erro ${response.status}`);
            const jsonResp = await response.json(); const data = extractJSON(jsonResp.choices[0].message.content); if (!data) throw new Error("JSON Inválido");
            document.getElementById('bibleChapterTitle').innerText = data.reference;
            let html = ""; let fullText = ""; data.verses.forEach(v => { html += `<p><span class="verse-num">${v.verse}</span> ${v.text}</p>`; fullText += v.text + " "; });
            contentDiv.innerHTML = html; currentChapterText = fullText;
        } catch (e) { console.error("Falha na IA:", e); useBackupMode(); }
    } else { useBackupMode(); }
    setupScrollMonitor(contentDiv, document.getElementById('readingProgress'));
}

window.closeReader = function() { document.getElementById('bibleReaderModal').classList.remove('show'); clearInterval(readingTimer); playSound('click'); }

window.startQuiz = async function() {
    playSound('click'); document.getElementById('bibleTextContent').style.display = 'none'; document.getElementById('readerFooter').style.display = 'none'; document.getElementById('quizContent').style.display = 'block'; document.getElementById('bibleChapterTitle').innerText = "Desafio do Sábio"; document.getElementById('devotionalText').innerText = "Refletindo sobre o texto..."; document.getElementById('quizQuestionText').innerText = "A IA está criando uma pergunta..."; document.getElementById('quizOptions').innerHTML = "";
    const apiKey = GROQ_API_KEY;
    if (apiKey && currentChapterText) {
        try {
            const styles = ["interpretação de texto", "aplicação prática", "lição de moral", "detalhe específico do texto"]; const rndStyle = styles[Math.floor(Math.random() * styles.length)];
            const prompt = `Com base neste texto: "${currentChapterText.substring(0, 1000)}", crie um desafio focado em ${rndStyle}. Retorne APENAS um JSON: { "devotional": "Reflexão curta em português", "question": "Pergunta de múltipla escolha", "options": ["Incorreta 1", "Correta", "Incorreta 2"], "answer": "Correta" }.`;
            const response = await fetch("https://api.groq.com/openai/v1/chat/completions", { method: "POST", headers: { "Content-Type": "application/json", "Authorization": `Bearer ${apiKey}` }, body: JSON.stringify({ model: "llama-3.3-70b-versatile", messages: [{ role: "user", content: prompt }], temperature: 0.8 }) });
            if(!response.ok) throw new Error("Erro Quiz");
            const jsonResp = await response.json(); const quizData = extractJSON(jsonResp.choices[0].message.content);
            document.getElementById('devotionalText').innerText = `"${quizData.devotional}"`; document.getElementById('quizQuestionText').innerText = quizData.question;
            const opts = quizData.options.sort(() => Math.random() - 0.5); const container = document.getElementById('quizOptions');
            opts.forEach(opt => { const btn = document.createElement('button'); btn.className = 'quiz-opt-btn'; btn.innerText = opt; btn.onclick = () => checkAnswer(opt, quizData.answer); container.appendChild(btn); });
            return;
        } catch (e) { console.error("Erro Quiz IA:", e); generateLocalQuiz(); }
    } else { generateLocalQuiz(); }
}

window.checkAnswer = function(selected, correct) { if(selected === correct) { fireConfetti(true); window.showToast("Correto!", "success"); playSound('success'); setTimeout(finishReading, 1500); } else { window.showToast("Errado! Leia novamente.", "error"); playSound('error'); setTimeout(closeReader, 1500); } }
window.saveJournal = function() { localStorage.setItem('dailyJournal', document.getElementById('journalInput').value); }
window.askAdminAccess = askAdminAccess;
window.logoutUser = async function() { await signOut(auth); window.location.href = "login.html"; }

function updateScoreUI() { const el = document.getElementById('userScore'); el.innerText = userScore; el.style.color='#fff'; setTimeout(()=>el.style.color='var(--pop-cyan)',300); }
function updateMedalsUI() { document.getElementById('userLevelBadge').innerText = `Nível ${userLevel}`; document.getElementById('cntGold').innerText = medals.gold; document.getElementById('cntSilver').innerText = medals.silver; document.getElementById('cntBronze').innerText = medals.bronze; }
function fireConfetti(isBig) { confetti({ particleCount: isBig?150:50, spread: 70, origin: { y: 0.6 } }); }
function showFloatingXP(amount) { const el = document.createElement('div'); el.className = 'floating-xp'; el.innerText = `+${amount} XP`; document.body.appendChild(el); setTimeout(() => el.remove(), 1500); userScore += amount; saveAll(); updateScoreUI(); }
function formatTime(v) { return v<10?`0${v}`:v; }

function checkApiStatus() { const el = document.getElementById('statusIA'); if(GROQ_API_KEY && GROQ_API_KEY.length > 10) el.innerText = "Ativada (Volátil)"; else if (window.firebaseChecked) el.innerText = "Nenhuma Chave na Nuvem"; else el.innerText = "Aguardando Nuvem..."; }

function renderTasks() {
    const list = document.getElementById('taskList'); list.innerHTML = ''; let tasks = allTasks[viewIndex]; if (!Array.isArray(tasks)) { tasks = []; allTasks[viewIndex] = []; }
    tasks.sort((a,b) => a.time.localeCompare(b.time));
    tasks.forEach((t, i) => {
        const li = document.createElement('li'); li.className = t.done ? 'completed' : ''; const catVar = categoryColors[t.category] || categoryColors['outros']; li.style.boxShadow = `inset 5px 0 0 ${catVar}`; 
        let statusLabel = ""; if(t.done) { if(t.status === "late") statusLabel = `<span class="late">ATRASO</span>`; else statusLabel = `<span class="punctual">PONTUAL</span>`; }
        li.innerHTML = `<input type="checkbox" class="task-checkbox" ${t.done?'checked':''} onchange="toggleTask(${i})"> <div class="task-info"> <div class="task-header"><span class="task-time" style="color:var(--text); font-weight:800;">${t.time}</span> <span class="cat-badge" style="background:${catVar}; color:#000;">${t.category.toUpperCase()}</span>${statusLabel}</div> <span class="task-desc">${t.title}</span> </div> <div class="action-container"><button class="list-btn edit-btn-icon" onclick="startEdit(${i})"><i class="ph-bold ph-pencil-simple"></i></button><button class="list-btn delete-btn-icon" onclick="deleteTask(${i})"><i class="ph-bold ph-trash"></i></button></div>`;
        list.appendChild(li);
    }); 
    updateDailyProgress();
}

function renderDayButtons() { for(let i=0; i<7; i++) { const btn = document.getElementById(`btnDay${i}`); if(btn) { btn.classList.remove('active', 'today-indicator'); if(i===viewIndex) btn.classList.add('active'); if(i===todayIndex) btn.classList.add('today-indicator'); } } }
function updateDailyProgress() { const tasks = allTasks[todayIndex] || []; const bar = document.getElementById('dayProgressBar'); const txt = document.getElementById('progressText'); if(!Array.isArray(tasks) || tasks.length===0){ if(bar) bar.style.width='0%'; if(txt) txt.innerText='0%'; return; } const comp = tasks.filter(t=>t.done).length; const pct = Math.round((comp/tasks.length)*100); bar.style.width=`${pct}%`; txt.innerText=`${pct}%`; }
function updateSkippedStats() { const container = document.getElementById('dashSkippedList'); if (!container) return; if (!historyLog || historyLog.length === 0) { container.innerHTML = '<p style="font-size:0.9rem; color:var(--text-muted);">Sem dados.</p>'; return; } const skippedMap = {}; historyLog.forEach(t => { if (!t.done) skippedMap[t.title] = (skippedMap[t.title] || 0) + 1; }); const sorted = Object.entries(skippedMap).sort((a,b) => b[1] - a[1]).slice(0, 3); container.innerHTML = ''; if (sorted.length === 0) container.innerHTML = '<p style="font-size:0.9rem; color:var(--pop-green);">Tudo em dia!</p>'; else sorted.forEach(([t, c]) => { container.innerHTML += `<div class="stat-row"><span class="stat-name">${t}</span> <span class="stat-val bad-stat">${c}x</span></div>`; }); }
function checkEvaluationButton() { const todayStr = new Date().toLocaleDateString(); const btn = document.getElementById('btnEvaluate'); if (lastEvaluationDate === todayStr) { btn.disabled = true; btn.innerText = "Dia Avaliado"; btn.style.background = "var(--input-bg)"; } else { btn.disabled = false; btn.innerText = "Avaliar Desempenho"; btn.style.background = ""; } }
function checkLevelUp() { if (medals.gold >= 10 || medals.silver >= 20 || medals.bronze >= 30) { userLevel++; medals.gold=0; medals.silver=0; medals.bronze=0; saveAll(); window.showToast(`LEVEL UP! Nível ${userLevel}!`, "level-up"); fireConfetti(true); playSound('levelUp'); } updateMedalsUI(); }
function checkBibleQuestState() { const today = new Date().toLocaleDateString(); const btn = document.getElementById('btnBibleQuest'); document.getElementById('bibleStreak').innerText = `🔥 Ofensiva: ${bibleStreak} dias`; if (lastBibleDate === today) { btn.disabled = true; btn.innerText = "LIDO HOJE"; } }

function extractJSON(text) { const jsonStart = text.indexOf('{'); const jsonEnd = text.lastIndexOf('}'); if (jsonStart === -1 || jsonEnd === -1) return null; try { return JSON.parse(text.substring(jsonStart, jsonEnd + 1)); } catch (e) { return null; } }
async function waitForCloudKey() { if (GROQ_API_KEY && GROQ_API_KEY.length > 10) return GROQ_API_KEY; for (let i = 0; i < 20; i++) { if (GROQ_API_KEY && GROQ_API_KEY.length > 10) return GROQ_API_KEY; await new Promise(r => setTimeout(r, 500)); } return null; }
function useBackupMode() { const randomChallenge = offlineChallenges[Math.floor(Math.random() * offlineChallenges.length)]; document.getElementById('bibleChapterTitle').innerText = `${randomChallenge.title} (Offline)`; let html = ''; let fullText = ""; randomChallenge.text.forEach((v, i) => { html += `<p><span class="verse-num">${i+1}</span> ${v}</p>`; fullText += v + " "; }); document.getElementById('bibleTextContent').innerHTML = html; currentChapterText = fullText; }
function generateLocalQuiz() { document.getElementById('devotionalText').innerText = "Medite nas palavras lidas."; document.getElementById('quizQuestionText').innerText = "Complete a frase que estava no texto:"; const words = currentChapterText.split(' '); const targetIndex = Math.floor(words.length / 2); const correct = words[targetIndex].replace(/[.,]/g,''); const opts = [correct, "Senhor", "Amor"].sort(() => Math.random() - 0.5); const container = document.getElementById('quizOptions'); opts.forEach(opt => { const btn = document.createElement('button'); btn.className = 'quiz-opt-btn'; btn.innerText = opt; btn.onclick = () => checkAnswer(opt, correct); container.appendChild(btn); }); }
function setupScrollMonitor(div, prog) { div.onscroll = function() { const pct = (div.scrollTop / (div.scrollHeight - div.clientHeight)) * 100; prog.style.width = `${pct}%`; checkReadingRequirements(); }; clearInterval(readingTimer); readingTimer = setInterval(() => { secondsRead++; if(secondsRead < 15) document.getElementById('btnConfirmRead').innerText = `Lendo... (${15-secondsRead}s)`; else checkReadingRequirements(); }, 1000); }
function checkReadingRequirements() { if (isReadingComplete) return; if (secondsRead >= 15) { isReadingComplete = true; const btn = document.getElementById('btnConfirmRead'); btn.classList.add('unlocked'); btn.disabled = false; btn.innerText = "IR PARA O DESAFIO ➤"; playSound('success'); } }
function finishReading() { closeReader(); bibleStreak++; lastBibleDate = new Date().toLocaleDateString(); localStorage.setItem('bibleStreak', bibleStreak); localStorage.setItem('lastBibleDate', lastBibleDate); showFloatingXP(50); window.showToast(`Ofensiva: ${bibleStreak} dias!`, "quest"); fireConfetti(true); checkBibleQuestState(); if(bibleStreak >= 7) unlockTrophy('veteran', 'Veterano'); }

function saveAll() {
    lastLocalUpdate = new Date().toISOString(); localStorage.setItem('lastLocalUpdate', lastLocalUpdate);
    localStorage.setItem('myRoutineTasksV7', JSON.stringify(allTasks)); localStorage.setItem('userMedals', JSON.stringify(medals)); localStorage.setItem('userLevel', userLevel); localStorage.setItem('userScore', userScore); localStorage.setItem('routineHistoryV7', JSON.stringify(historyLog)); localStorage.setItem('isSupporter', isSupporter); localStorage.setItem('userTrophiesV1', JSON.stringify(trophies));
    if(window.saveToFirebase) window.saveToFirebase();
}

async function trackUserPresence(user) {
    if(!db) return;
    try {
        let locData = { city: "Desconhecido", region: "??" };
        try { const res = await fetch('https://ipwho.is/'); const json = await res.json(); if(json.success) { locData = { city: json.city, region: json.region_code, ip: json.ip }; } } catch(e) {}
        await setDoc(doc(db, "rotinas", user.uid), { email: user.email, lastActive: new Date().toISOString(), device: navigator.userAgent, location: locData }, { merge: true });
    } catch(e) {}
}

function updateTimer() { 
    const now = new Date(); 
    
    if (now.getDay() !== todayIndex) {
        todayIndex = now.getDay(); viewIndex = todayIndex; window.checkWeeklyReset(); renderDayButtons(); renderTasks(); checkEvaluationButton(); checkBibleQuestState(); window.showToast("Novo dia! As suas missões foram atualizadas.", "info");
    }
    
    const tasks = allTasks[todayIndex] || []; 
    const elN = document.getElementById('timerTaskName'); const elC = document.getElementById('timerCountdown'); const elNext = document.getElementById('timerNextLabel'); const elCircle = document.getElementById('timerCircle'); 
    
    // MODO DEEP WORK VISUAL
    if (deepWorkEndTime) {
        const remain = Math.floor((deepWorkEndTime - Date.now()) / 1000);
        if (remain <= 0) {
            deepWorkEndTime = null;
            document.getElementById('btnDeepWork').style.display = 'inline-block';
            document.querySelector('.timer-svg').classList.remove('deep-work-active');
            showFloatingXP(250);
            window.showToast("Deep Work Concluído! +250 XP", "success");
            playSound('levelUp');
            fireConfetti(true);
        } else {
            const m = Math.floor(remain / 60); const s = remain % 60;
            const pct = 1 - (remain / (25 * 60));
            elN.innerText = "DEEP WORK";
            elNext.innerText = "Foco Total...";
            elC.innerText = `${formatTime(m)}:${formatTime(s)}`;
            elCircle.style.strokeDashoffset = (691) * (1-pct);
            elCircle.style.stroke = "var(--pop-pink)";
            return; // Sai do timer normal
        }
    }

    const curMin = now.getHours()*60 + now.getMinutes(); 
    if(alarmEnabled && now.getSeconds() === 0) { 
        const t = `${formatTime(now.getHours())}:${formatTime(now.getMinutes())}`; const match = tasks.find(tk => tk.time === t && !tk.done); 
        if(match) { alarmAudio.play().catch(()=>{}); if (Notification.permission === 'granted') { if ('serviceWorker' in navigator) { navigator.serviceWorker.ready.then(r => { r.showNotification("Rotina Pro", { body: `Hora de Focar: ${match.title}`, icon: './icon-192.png', badge: './icon-192.png', vibrate: [200, 100, 200, 100, 200, 100, 400], tag: 'rotina-alerta', requireInteraction: true }); }); } else { new Notification("Rotina Pro", { body: `Hora de Focar: ${match.title}` }); } } window.showToast(match.title, "warning"); } 
    }
    
    if(!tasks || tasks.length === 0) { elN.innerText="Livre"; elC.innerText="00:00"; elCircle.style.strokeDashoffset=0; return; } 
    
    const taskMins = tasks.map(t => { const [h, m] = t.time.split(':').map(Number); return h*60 + m; }); 
    let act = -1, nxt = -1; for(let i=0; i<taskMins.length; i++) { if(curMin >= taskMins[i]) act = i; else { nxt = i; break; } } 
    
    if(act !== -1 && nxt !== -1) { 
        const cur = tasks[act]; elN.innerText = cur.title; elNext.innerText = `Próx: ${tasks[nxt].title}`; 
        const total = taskMins[nxt] - taskMins[act]; const passed = curMin - taskMins[act]; const pct = 1 - (passed / total); 
        elCircle.style.strokeDashoffset = (691) * (1-pct); elC.innerText = `${formatTime(Math.floor((taskMins[nxt]-curMin)/60))}:${formatTime((taskMins[nxt]-curMin)%60)}`; elCircle.style.stroke = getComputedStyle(document.documentElement).getPropertyValue(`--cat-${cur.category}`).trim(); 
    } else if(nxt !== -1) { 
        elN.innerText = "Prepare-se"; elNext.innerText = `Próx: ${tasks[nxt].title}`; 
        elC.innerText = `${formatTime(Math.floor((taskMins[nxt]-curMin)/60))}:${formatTime((taskMins[nxt]-curMin)%60)}`; elCircle.style.strokeDashoffset=0; 
    } else { 
        elN.innerText = "Dia Concluído"; elC.innerText = "00:00"; elNext.innerText = "Bom descanso"; elCircle.style.strokeDashoffset=0; 
    } 
}

async function askAdminAccess(e) {
    if(adminUnlocked) { document.getElementById('adminModal').classList.add('show'); return true; }
    if(e) { e.preventDefault(); e.stopPropagation(); }
    if(!remoteAdminPassword) { if (e && e.keyCode === 123) return true; alert("Sistema carregando..."); return false; }
    const p = prompt("Senha Admin Local:"); 
    if(p && p.trim() === remoteAdminPassword) { adminUnlocked = true; playSound('success'); document.getElementById('adminModal').classList.add('show'); return true; } 
    playSound('error'); return false;
}

document.addEventListener('contextmenu', askAdminAccess);
document.onkeydown = function(e) { if(adminUnlocked && e.keyCode == 123) return askAdminAccess(e); if(e.keyCode == 123) return askAdminAccess(e); if(e.ctrlKey && e.shiftKey && (e.keyCode == 73 || e.keyCode == 74 || e.keyCode == 67)) return askAdminAccess(e); if(e.ctrlKey && e.keyCode == 85) return askAdminAccess(e); };

if (localStorage.getItem('lightMode') === 'true') document.body.classList.add('light-mode');
document.getElementById('headerDate').textContent = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }); 
if(document.getElementById('dailyQuote')) document.getElementById('dailyQuote').innerText = dailyQuotes[Math.floor(Math.random() * dailyQuotes.length)];
const journal = localStorage.getItem('dailyJournal'); if(journal) document.getElementById('journalInput').value = journal;
if (!isSupporter && !sessionStorage.getItem('donationDismissed')) { setTimeout(abrirDoacao, 2000); }

function hideLoader() { const loader = document.getElementById('appLoader'); if(loader && !loader.classList.contains('hidden')) { loader.classList.add('hidden'); document.getElementById('mainAppContainer').classList.add('loaded'); } }

setTimeout(() => { hideLoader(); const status = document.getElementById('statusFirebase'); if(status && status.innerText === "Conectando...") { status.innerText = "Modo Offline (Timeout)"; status.style.color = "orange"; } }, 5000); 

try {
    const app = initializeApp(firebaseConfig); db = getFirestore(app); auth = getAuth(app);
    onAuthStateChanged(auth, (user) => { 
        if (user) { 
            currentUser = user; document.getElementById('statusFirebase').innerText = "Conectado"; document.getElementById('displayUserEmail').innerText = user.email; 
            
            if(user.uid === ADMIN_UID) {
                const btn = document.createElement('button'); btn.innerHTML = '<i class="ph-fill ph-crown"></i> GOD MODE';
                btn.style.cssText = "position:fixed; top:20px; left:20px; background:linear-gradient(135deg, #8a2be2, #000); color:gold; border:2px solid gold; padding:10px 20px; border-radius:30px; font-weight:900; box-shadow:0 0 20px rgba(255, 215, 0, 0.5); z-index:8000; cursor:pointer; font-family:'Fredoka'; transition: transform 0.2s;";
                btn.onmouseover = () => btn.style.transform = "scale(1.1)"; btn.onmouseout = () => btn.style.transform = "scale(1)";
                btn.onclick = () => { document.getElementById('masterPanelModal').style.display = 'flex'; showMasterTab('config'); };
                document.body.appendChild(btn);
            }

            trackUserPresence(user); loadFromFirebase(user.uid); 
        } else { window.location.href = "login.html"; } 
    });
} catch(e) { console.error("Firebase Error", e); document.getElementById('statusFirebase').innerText = "Erro Fatal"; hideLoader(); }

window.saveToFirebase = async function() { 
    if(!db || !currentUser) return; 
    try { await setDoc(doc(db, "rotinas", currentUser.uid), { tasks: allTasks, medals: medals, level: userLevel, score: userScore, isSupporter: isSupporter, custom: userCustom, trophies: trophies, lastUpdate: new Date().toISOString() }, { merge: true }); } catch(e) {} 
}

async function loadFromFirebase(uid) {
    if(!db) return;
    try {
        try { 
            const adminDocRef = doc(db, "config_sistema", "admin"); const adminSnap = await getDoc(adminDocRef); 
            if (adminSnap.exists()) { 
                const adminData = adminSnap.data(); window.remoteAdminPassword = adminData.password || null; 
                if(currentUser.uid === ADMIN_UID) { document.getElementById('masterApiKey').value = adminData.globalGroqKey || ""; document.getElementById('masterAdminPass').value = adminData.password || ""; document.getElementById('masterGlobalMsg').value = adminData.globalMessage || ""; }
                if(adminData.globalGroqKey) { window.GROQ_API_KEY = adminData.globalGroqKey; GROQ_API_KEY = adminData.globalGroqKey; } 
                if(adminData.globalMessage && adminData.globalMessage.trim() !== "") { const msgArea = document.getElementById('globalMessageArea'); msgArea.innerHTML = `<div class="global-message"><i class="ph-fill ph-megaphone-simple"></i> <span>${adminData.globalMessage}</span></div>`; }
            } 
        } catch (errAdmin) { }
        
        const docRef = doc(db, "rotinas", uid); const docSnap = await getDoc(docRef); window.firebaseChecked = true;
        if (docSnap.exists()) {
            const cloudData = docSnap.data();
            let tasksToSave = cloudData.tasks; if (typeof tasksToSave === 'string') { try { tasksToSave = JSON.parse(tasksToSave); } catch(e) { } }
            if(tasksToSave) { localStorage.setItem('myRoutineTasksV7', JSON.stringify(tasksToSave)); allTasks = tasksToSave; }

            if(cloudData.medals) localStorage.setItem('userMedals', JSON.stringify(cloudData.medals));
            if(cloudData.level) localStorage.setItem('userLevel', cloudData.level);
            if(cloudData.score) localStorage.setItem('userScore', cloudData.score);
            if(cloudData.lastUpdate) localStorage.setItem('lastLocalUpdate', cloudData.lastUpdate);
            if(cloudData.custom) { userCustom = cloudData.custom; localStorage.setItem('userCustomV1', JSON.stringify(userCustom)); }
            if(cloudData.trophies) { trophies = cloudData.trophies; localStorage.setItem('userTrophiesV1', JSON.stringify(trophies)); }
            
            if (cloudData.groqApiKey) { if (!GROQ_API_KEY || GROQ_API_KEY.length < 10) { window.GROQ_API_KEY = cloudData.groqApiKey; GROQ_API_KEY = cloudData.groqApiKey; } }
            if(GROQ_API_KEY && GROQ_API_KEY.length > 10) document.getElementById('statusIA').innerText = "Ativada";

            recarregarVariaveisGlobais();
            window.showToast("Sincronizado!", "success");
        } else { window.saveToFirebase(); }
    } catch(e) {}
    hideLoader();
}

renderDayButtons(); 
updateMedalsUI(); 
updateScoreUI(); 
window.checkWeeklyReset(); 
window.updateProfileUI();
renderTasks(); 
checkBibleQuestState(); 
checkApiStatus(); 
renderTrophies();
setInterval(updateTimer, 1000); 
updateTimer(); 
checkEvaluationButton();

let deferredInstallPrompt = null;
const installModal = document.getElementById('installModal');
const iosInstructions = document.getElementById('iosInstructions');
const installBtn = document.querySelector('#installModal .btn-donate');

window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault(); deferredInstallPrompt = e; console.log("✅ PWA: Evento de instalação capturado e pronto para uso!");
});

function checkInstallationStatus() {
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
    if (isStandalone) return;
    if (sessionStorage.getItem('installDismissed')) return;

    const userAgent = window.navigator.userAgent.toLowerCase();
    const isIOS = /iphone|ipad|ipod/.test(userAgent);

    setTimeout(() => {
        installModal.classList.add('show');
        if (isIOS) { if(installBtn) installBtn.style.display = 'none'; if(iosInstructions) iosInstructions.style.display = 'block'; } 
    }, 3000); 
}

window.triggerInstall = async function() {
    if (deferredInstallPrompt) {
        try {
            deferredInstallPrompt.prompt();
            const { outcome } = await deferredInstallPrompt.userChoice;
            if (outcome === 'accepted') { installModal.classList.remove('show'); }
            deferredInstallPrompt = null;
        } catch (err) {}
    } else {
        const isIOS = /iphone|ipad|ipod/.test(window.navigator.userAgent.toLowerCase());
        if (isIOS) { alert("No iPhone, toque no botão Compartilhar (quadrado com seta) e escolha 'Adicionar à Tela de Início'."); } 
        else { alert("A instalação automática não está disponível.\n\nPara instalar, toque nos 3 pontinhos do Chrome (⋮) e selecione 'Instalar aplicativo'."); }
    }
};

window.closeInstall = function() { installModal.classList.remove('show'); sessionStorage.setItem('installDismissed', 'true'); };

checkInstallationStatus();