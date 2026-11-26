import { onAuthStateChanged, signInWithPopup, signOut as fbSignOut } from "firebase/auth";
import { auth, googleProvider } from "./firebase";

// Older builds cached the Firebase user object here; Firebase Auth keeps its own session.
try {
  localStorage.removeItem("currentUser");
} catch {}

export function watchAuth(callback) {
  return onAuthStateChanged(auth, callback);
}

export function signInWithGoogle() {
  return signInWithPopup(auth, googleProvider);
}

export function signOut() {
  return fbSignOut(auth);
}
