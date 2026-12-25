// Configuração do banco de dados (Firebase) do site Aluguel BH.
//
// Cole abaixo, entre as duas linhas marcadas, o bloco que o Firebase mostra
// depois que você registra o app da Web. Ele começa com
//     const firebaseConfig = {
// e termina com
//     };
// Cole o bloco inteiro, do jeito que veio. Não precisa mudar mais nada.
//
// ===== COLE AQUI (começo) =====

// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyCmDUU7K8DsBSTLeQgiPkAZQxZRosfheo0",
  authDomain: "aluguel-bh.firebaseapp.com",
  projectId: "aluguel-bh",
  storageBucket: "aluguel-bh.firebasestorage.app",
  messagingSenderId: "240136285251",
  appId: "1:240136285251:web:cbeeadda59153c9b43f8f6",
  measurementId: "G-1TN26XS0YP"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);

// ===== COLE AQUI (fim) =====

window.FIREBASE_CONFIG = (typeof firebaseConfig !== "undefined") ? firebaseConfig : null;
