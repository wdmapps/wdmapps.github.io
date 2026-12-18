import { initializeApp } from "firebase/app";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  onAuthStateChanged,
  signOut,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile,
  sendPasswordResetEmail,
  sendEmailVerification,
} from "firebase/auth";
const app = initializeApp(
  {
    apiKey: "AIzaSyAA4GTLi5nB89l5tLPf7X2y54dSrsJk2f4",
    authDomain: "wdm-barber.firebaseapp.com",
    projectId: "wdm-barber",
    appId: "1:741657245467:web:42b251df22a886c9e385be",
  },
  "wdm-barber",
);
const auth = getAuth(app);
auth.languageCode = "pt-BR";
const google = new GoogleAuthProvider();
google.setCustomParameters({ prompt: "select_account" });
window.BarberAccount = {
  observe: (fn, err) => onAuthStateChanged(auth, fn, err),
  google: () => signInWithPopup(auth, google).then((c) => c.user),
  signin: (email, password) =>
    signInWithEmailAndPassword(auth, email, password).then((c) => c.user),
  async register(name, email, password) {
    const result = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(result.user, { displayName: name });
    await sendEmailVerification(result.user).catch(() => {});
    return result.user;
  },
  async rename(name) {
    await updateProfile(auth.currentUser, { displayName: name });
    return auth.currentUser;
  },
  reset: (email) => sendPasswordResetEmail(auth, email),
  verify: () => sendEmailVerification(auth.currentUser),
  logout: () => signOut(auth),
};
