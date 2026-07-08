// js/auth.js
//
// Responsavel por: cadastro, login, recuperacao de senha, logout
// e manter o nome/emoji do usuario logado visivel na tela.
// Usa Firestore (colecao "users") para os dados de perfil.

import { auth, db } from "./firebaseConfig.js";

import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut,
  onAuthStateChanged,
  setPersistence,
  browserLocalPersistence
} from "https://www.gstatic.com/firebasejs/12.0.0/firebase-auth.js";

import {
  doc,
  setDoc,
  getDoc,
  updateDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.0.0/firebase-firestore.js";

/* ------------------------------------------------ */
/* Utilidades                                        */
/* ------------------------------------------------ */

function mostrarErro(msg) {
  const erro = document.getElementById("erro");
  if (erro) erro.textContent = msg;
}

function limparErro() {
  const erro = document.getElementById("erro");
  if (erro) erro.textContent = "";
}

setPersistence(auth, browserLocalPersistence);

/* ------------------------------------------------ */
/* Cadastro                                          */
/* ------------------------------------------------ */

const btnCadastrar = document.getElementById("btnCadastrar");

if (btnCadastrar) {
  btnCadastrar.addEventListener("click", async () => {
    limparErro();

    const nome = document.getElementById("nome").value.trim();
    const email = document.getElementById("email").value.trim();
    const senha = document.getElementById("senha").value;
    const confirmar = document.getElementById("confirmarSenha").value;
    const emoji = window.emojiSelecionado || "😀";

    if (!nome || !email || !senha) {
      mostrarErro("Preencha todos os campos.");
      return;
    }
    if (senha.length < 6) {
      mostrarErro("A senha precisa ter pelo menos 6 caracteres.");
      return;
    }
    if (senha !== confirmar) {
      mostrarErro("As senhas não coincidem.");
      return;
    }

    try {
      const cred = await createUserWithEmailAndPassword(auth, email, senha);

      await setDoc(doc(db, "users", cred.user.uid), {
        uid: cred.user.uid,
        nome,
        email,
        emoji,
        foto: "",
        online: true,
        criadoEm: serverTimestamp(),
        ultimoAcesso: serverTimestamp()
      });

      window.location.href = "index.html";
    } catch (e) {
      console.error(e);
      switch (e.code) {
        case "auth/email-already-in-use":
          mostrarErro("Este e-mail já está cadastrado.");
          break;
        case "auth/invalid-email":
          mostrarErro("E-mail inválido.");
          break;
        case "auth/weak-password":
          mostrarErro("Senha muito fraca.");
          break;
        case "auth/invalid-api-key":
          mostrarErro("Config. do Firebase ausente (veja js/firebaseConfig.js).");
          break;
        default:
          mostrarErro("Erro ao criar conta.");
      }
    }
  });
}

/* ------------------------------------------------ */
/* Login                                             */
/* ------------------------------------------------ */

const btnLogin = document.getElementById("btnLogin");

if (btnLogin) {
  btnLogin.addEventListener("click", async () => {
    limparErro();

    const email = document.getElementById("email").value.trim();
    const senha = document.getElementById("senha").value;

    try {
      const cred = await signInWithEmailAndPassword(auth, email, senha);

      await updateDoc(doc(db, "users", cred.user.uid), {
        online: true,
        ultimoAcesso: serverTimestamp()
      });

      window.location.href = "index.html";
    } catch (e) {
      console.error(e);
      switch (e.code) {
        case "auth/user-not-found":
          mostrarErro("Usuário não encontrado.");
          break;
        case "auth/wrong-password":
          mostrarErro("Senha incorreta.");
          break;
        case "auth/invalid-credential":
          mostrarErro("E-mail ou senha inválidos.");
          break;
        case "auth/invalid-api-key":
          mostrarErro("Config. do Firebase ausente (veja js/firebaseConfig.js).");
          break;
        default:
          mostrarErro("Erro ao fazer login.");
      }
    }
  });
}

/* ------------------------------------------------ */
/* Recuperar senha                                   */
/* ------------------------------------------------ */

const recuperar = document.getElementById("esqueciSenha");

if (recuperar) {
  recuperar.addEventListener("click", async (e) => {
    e.preventDefault();
    const email = document.getElementById("email").value.trim();

    if (!email) {
      mostrarErro("Digite seu e-mail primeiro.");
      return;
    }

    try {
      await sendPasswordResetEmail(auth, email);
      alert("Enviamos um e-mail para recuperação da senha.");
    } catch {
      mostrarErro("Não foi possível enviar o e-mail.");
    }
  });
}

/* ------------------------------------------------ */
/* Logout                                            */
/* ------------------------------------------------ */

window.logout = async () => {
  if (auth.currentUser) {
    try {
      await updateDoc(doc(db, "users", auth.currentUser.uid), {
        online: false,
        ultimoAcesso: serverTimestamp()
      });
    } catch (e) {
      console.warn("Não foi possível atualizar status online:", e);
    }
  }
  await signOut(auth);
  window.location.href = "login.html";
};

/* ------------------------------------------------ */
/* Estado do usuário logado (usado no index.html)    */
/* ------------------------------------------------ */

export function aoLogar(callback) {
  onAuthStateChanged(auth, async (user) => {
    if (!user) {
      // Protege index.html: sem usuário logado, volta pro login.
      if (!window.location.pathname.endsWith("login.html") &&
          !window.location.pathname.endsWith("cadastro.html")) {
        window.location.href = "login.html";
      }
      return;
    }

    const snap = await getDoc(doc(db, "users", user.uid));
    const dados = snap.exists() ? snap.data() : { nome: "Você", emoji: "😀" };

    const nomeTela = document.getElementById("userName");
    if (nomeTela) nomeTela.textContent = `${dados.emoji} ${dados.nome}`;

    callback(user, dados);
  });
}
