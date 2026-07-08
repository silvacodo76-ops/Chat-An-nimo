// js/firebaseConfig.js
//
// Configuracao real do projeto Firebase "anonimos-1d342".

import { initializeApp } from "https://www.gstatic.com/firebasejs/12.0.0/firebase-app.js";
import { getAnalytics, isSupported } from "https://www.gstatic.com/firebasejs/12.0.0/firebase-analytics.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/12.0.0/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/12.0.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyBz0Eb_R13kh_wY3sdgh0zvh6l_yt8iTsg",
  authDomain: "anonimos-1d342.firebaseapp.com",
  databaseURL: "https://anonimos-1d342-default-rtdb.firebaseio.com",
  projectId: "anonimos-1d342",
  storageBucket: "anonimos-1d342.firebasestorage.app",
  messagingSenderId: "298730454306",
  appId: "1:298730454306:web:f23a4d8bccb25544ff397b",
  measurementId: "G-V5QV1HDGK9"
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);

// Analytics só funciona em navegador (não em SSR/testes) e pode ser
// bloqueado por ad-blockers — por isso o try/catch aqui não quebra o app.
isSupported()
  .then((suportado) => {
    if (suportado) getAnalytics(app);
  })
  .catch(() => {});
