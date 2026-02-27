import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import { getAuth, signInWithEmailAndPassword, createUserWithEmailAndPassword, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js";

// Credenciais ATUALIZADAS para bater exatamente com o rotina.js
const firebaseConfig = {
  apiKey: "AIzaSyBRWTEI_zMiGS9ZQJrelSH6evb18gx1on8",
  authDomain: "mensagens-68cf4.firebaseapp.com",
  projectId: "mensagens-68cf4",
  storageBucket: "mensagens-68cf4.firebasestorage.app",
  messagingSenderId: "619122175372",
  appId: "1:619122175372:web:110bfe3a68aa6ebab5faa9",
  measurementId: "G-KQMG4W479R"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

onAuthStateChanged(auth, (user) => { if (user) { window.location.href = "rotina.html"; } });

let isRegister = false;

window.toggleMode = () => {
    isRegister = !isRegister;
    document.getElementById('pageTitle').innerText = isRegister ? "Criar Conta" : "Bem-vindo";
    document.getElementById('btnAction').innerText = isRegister ? "CADASTRAR" : "ENTRAR";
    document.getElementById('toggleBtn').innerText = isRegister ? "Já tem conta? Faça login." : "Não tem conta? Cadastre-se.";
    clearError();
};

window.handleAuth = async () => {
    const email = document.getElementById('email').value;
    const pass = document.getElementById('pass').value;
    const btn = document.getElementById('btnAction');
    if(!email || !pass) return showError("Preencha todos os campos.");
    
    btn.disabled = true;
    btn.innerText = "PROCESSANDO...";
    clearError();

    try {
        if (isRegister) await createUserWithEmailAndPassword(auth, email, pass);
        else await signInWithEmailAndPassword(auth, email, pass);
        btn.innerText = "SUCESSO!"; btn.style.background = "var(--pop-green)";
    } catch (error) {
        console.error(error);
        btn.disabled = false; btn.innerText = isRegister ? "CADASTRAR" : "ENTRAR"; btn.style.background = ""; 
        let msg = "Erro desconhecido.";
        if(error.code.includes('invalid-email')) msg = "E-mail inválido.";
        if(error.code.includes('invalid-credential')) msg = "E-mail ou senha incorretos.";
        if(error.code.includes('user-not-found')) msg = "Usuário não encontrado.";
        if(error.code.includes('wrong-password')) msg = "Senha incorreta.";
        if(error.code.includes('email-already-in-use')) msg = "Este e-mail já existe.";
        if(error.code.includes('weak-password')) msg = "Senha fraca (mínimo 6 caracteres).";
        showError(msg);
        document.getElementById('loginBox').classList.add('shake');
        setTimeout(() => document.getElementById('loginBox').classList.remove('shake'), 500);
    }
};

function showError(msg) { const el = document.getElementById('errorDisplay'); el.innerText = msg; el.classList.add('visible'); }
function clearError() { document.getElementById('errorDisplay').classList.remove('visible'); }