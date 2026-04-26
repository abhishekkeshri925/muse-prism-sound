// Firebase Web SDK setup. The config values are public identifiers — safe to ship in client code.
// Security is enforced in the Firebase console: enabled providers + Authorized domains.
import { initializeApp, getApps, getApp, type FirebaseApp } from "firebase/app";
import { getAuth, GoogleAuthProvider, type Auth } from "firebase/auth";

const firebaseConfig = {
  apiKey: "AIzaSyBVVitxWAjRa9zHlTC8hoJzAiphl78PWzM",
  authDomain: "music1-bcdaa.firebaseapp.com",
  projectId: "music1-bcdaa",
  storageBucket: "music1-bcdaa.firebasestorage.app",
  messagingSenderId: "132134857705",
  appId: "1:132134857705:web:2cb2de39158fa3e1c03978",
  measurementId: "G-BEWYK6QMZF",
};

// Re-use existing app instance during HMR / SSR rehydration.
const app: FirebaseApp = getApps().length ? getApp() : initializeApp(firebaseConfig);

export const auth: Auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });

export default app;