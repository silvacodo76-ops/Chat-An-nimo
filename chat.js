// js/chat.js
//
// Fila de espera + pareamento + chat em tempo real, tudo via Firestore
// (sem Cloud Functions, para manter 100% no plano gratuito).
//
// Coleções usadas:
//   fila/{uid}          -> { uid, nome, emoji, entrouEm, salaId }
//   salas/{salaId}      -> { participantes: [uidA, uidB], ativa, criadaEm }
//   salas/{salaId}/mensagens/{msgId} -> { remetente, texto, criadoEm }

import { auth, db } from "./firebaseConfig.js";
import { aoLogar } from "./auth.js";
import {
  collection,
  doc,
  addDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  getDocs,
  query,
  where,
  orderBy,
  limit,
  onSnapshot,
  serverTimestamp,
  runTransaction
} from "https://www.gstatic.com/firebasejs/12.0.0/firebase-firestore.js";

/* ------------------------------------------------ */
/* Elementos da tela                                 */
/* ------------------------------------------------ */

const app = document.querySelector(".app");
const btnBuscar = document.getElementById("btnBuscar");
const btnProximo = document.getElementById("btnProximo");
const btnEncerrar = document.getElementById("btnEncerrar");
const statusFila = document.getElementById("statusFila");
const messagesEl = document.getElementById("messages");
const chatForm = document.getElementById("chatForm");
const messageInput = document.getElementById("messageInput");
const chatHeaderTitle = document.getElementById("chatHeaderTitle");
const chatHeaderStatus = document.getElementById("chatHeaderStatus");

/* ------------------------------------------------ */
/* Estado local                                      */
/* ------------------------------------------------ */

let uid = null;
let meuNome = "Você";
let meuEmoji = "😀";

let unsubFila = null;
let unsubSala = null;
let unsubMensagens = null;
let salaAtualId = null;
let emFila = false;

/* ------------------------------------------------ */
/* Troca de telas (idle / buscando / chat)           */
/* ------------------------------------------------ */

function setEstado(estado) {
  if (app) app.dataset.estadoChat = estado; // 'idle' | 'buscando' | 'chat'
}

/* ------------------------------------------------ */
/* Entrar na fila                                    */
/* ------------------------------------------------ */

async function entrarNaFila() {
  if (!uid || emFila || salaAtualId) return;
  emFila = true;
  setEstado("buscando");
  if (statusFila) statusFila.textContent = "Procurando alguém para conversar...";

  const filaRef = doc(db, "fila", uid);

  await setDoc(filaRef, {
    uid,
    nome: meuNome,
    emoji: meuEmoji,
    entrouEm: serverTimestamp(),
    salaId: null
  });

  // Ouve o próprio documento da fila: se outra pessoa nos casar
  // primeiro, salaId vai aparecer aqui.
  if (unsubFila) unsubFila();
  unsubFila = onSnapshot(filaRef, (snap) => {
    const dados = snap.data();
    if (dados && dados.salaId && !salaAtualId) {
      entrarNaSala(dados.salaId);
    }
  });

  await tentarCasar();
}

async function tentarCasar() {
  if (!uid || salaAtualId) return;

  const q = query(
    collection(db, "fila"),
    where("salaId", "==", null),
    orderBy("entrouEm", "asc"),
    limit(5)
  );

  const snap = await getDocs(q);
  const candidatos = snap.docs.filter((d) => d.id !== uid);

  for (const candidato of candidatos) {
    const pareou = await tentarParearCom(candidato.id);
    if (pareou) return;
  }
  // Nenhum candidato disponível agora: fica esperando o listener da fila.
}

async function tentarParearCom(outroUid) {
  const minhaFilaRef = doc(db, "fila", uid);
  const outraFilaRef = doc(db, "fila", outroUid);
  const novaSalaRef = doc(collection(db, "salas"));

  try {
    await runTransaction(db, async (tx) => {
      const minhaSnap = await tx.get(minhaFilaRef);
      const outraSnap = await tx.get(outraFilaRef);

      if (!minhaSnap.exists() || !outraSnap.exists()) {
        throw new Error("cancelado: doc inexistente");
      }
      if (minhaSnap.data().salaId || outraSnap.data().salaId) {
        throw new Error("cancelado: já pareado");
      }

      tx.set(novaSalaRef, {
        participantes: [uid, outroUid],
        ativa: true,
        criadaEm: serverTimestamp()
      });
      tx.update(minhaFilaRef, { salaId: novaSalaRef.id });
      tx.update(outraFilaRef, { salaId: novaSalaRef.id });
    });

    await entrarNaSala(novaSalaRef.id);
    return true;
  } catch (e) {
    // Alguém chegou primeiro nesse candidato: tenta o próximo.
    return false;
  }
}

/* ------------------------------------------------ */
/* Sala / Chat                                       */
/* ------------------------------------------------ */

async function entrarNaSala(salaId) {
  salaAtualId = salaId;
  emFila = false;

  if (unsubFila) { unsubFila(); unsubFila = null; }
  // Limpeza best-effort do próprio doc de fila (não bloqueia o fluxo)
  deleteDoc(doc(db, "fila", uid)).catch(() => {});

  if (messagesEl) messagesEl.innerHTML = "";
  setEstado("chat");
  if (chatHeaderTitle) chatHeaderTitle.textContent = "Desconhecido";
  if (chatHeaderStatus) chatHeaderStatus.textContent = "Conectado";

  const salaRef = doc(db, "salas", salaId);

  if (unsubSala) unsubSala();
  unsubSala = onSnapshot(salaRef, (snap) => {
    const dados = snap.data();
    if (dados && dados.ativa === false && salaAtualId === salaId) {
      encerrarConversa(false);
      if (statusFila) statusFila.textContent = "A outra pessoa encerrou a conversa.";
    }
  });

  const mensagensRef = collection(db, "salas", salaId, "mensagens");
  const q = query(mensagensRef, orderBy("criadoEm", "asc"));

  if (unsubMensagens) unsubMensagens();
  unsubMensagens = onSnapshot(q, (snap) => {
    if (!messagesEl) return;
    messagesEl.innerHTML = "";
    snap.forEach((docSnap) => {
      const msg = docSnap.data();
      const div = document.createElement("div");
      div.className = "message " + (msg.remetente === uid ? "sent" : "received");
      const bubble = document.createElement("div");
      bubble.className = "bubble";
      bubble.textContent = msg.texto;
      div.appendChild(bubble);
      messagesEl.appendChild(div);
    });
    messagesEl.scrollTop = messagesEl.scrollHeight;
  });
}

async function enviarMensagem(texto) {
  if (!texto.trim() || !salaAtualId) return;
  await addDoc(collection(db, "salas", salaAtualId, "mensagens"), {
    remetente: uid,
    texto: texto.trim(),
    criadoEm: serverTimestamp()
  });
}

async function encerrarConversa(marcarInativa = true) {
  if (unsubSala) { unsubSala(); unsubSala = null; }
  if (unsubMensagens) { unsubMensagens(); unsubMensagens = null; }

  if (marcarInativa && salaAtualId) {
    updateDoc(doc(db, "salas", salaAtualId), { ativa: false }).catch(() => {});
  }

  salaAtualId = null;
  if (messagesEl) messagesEl.innerHTML = "";
  setEstado("idle");
  if (statusFila) statusFila.textContent = "";
}

/* ------------------------------------------------ */
/* Botões                                            */
/* ------------------------------------------------ */

if (btnBuscar) btnBuscar.addEventListener("click", entrarNaFila);

if (btnProximo) {
  btnProximo.addEventListener("click", async () => {
    await encerrarConversa(true);
    await entrarNaFila();
  });
}

if (btnEncerrar) {
  btnEncerrar.addEventListener("click", async () => {
    await encerrarConversa(true);
  });
}

if (chatForm) {
  chatForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const texto = messageInput.value;
    messageInput.value = "";
    await enviarMensagem(texto);
  });
}

/* ------------------------------------------------ */
/* Limpeza ao fechar a aba (melhor esforço)          */
/* ------------------------------------------------ */

window.addEventListener("beforeunload", () => {
  if (emFila && uid) {
    deleteDoc(doc(db, "fila", uid)).catch(() => {});
  }
  if (salaAtualId) {
    updateDoc(doc(db, "salas", salaAtualId), { ativa: false }).catch(() => {});
  }
});

/* ------------------------------------------------ */
/* Início                                            */
/* ------------------------------------------------ */

aoLogar((user, dados) => {
  uid = user.uid;
  meuNome = dados.nome || "Você";
  meuEmoji = dados.emoji || "😀";
  setEstado("idle");
});
