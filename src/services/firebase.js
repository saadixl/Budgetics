import { initializeApp } from "firebase/app";
import { connectDatabaseEmulator, getDatabase } from "firebase/database";
import { connectAuthEmulator, getAuth, GoogleAuthProvider } from "firebase/auth";

const firebaseConfig = {
  apiKey: "AIzaSyDG4U1M-o7ITT7nLPyQPyZcB426Gxi-mQU",
  authDomain: "budgetics.firebaseapp.com",
  databaseURL:
    "https://budgetics-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "budgetics",
  storageBucket: "budgetics.appspot.com",
  messagingSenderId: "598733546693",
  appId: "1:598733546693:web:9b85a293f797683fc7fcac",
  measurementId: "G-2LC7PZWJRG",
};

const app = initializeApp(firebaseConfig);
export const db = getDatabase(app);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });

// `npm run start:emu` points the app at local Auth + RTDB emulators (see `npm run emulators`).
if (process.env.REACT_APP_USE_EMULATORS === "true") {
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  connectDatabaseEmulator(db, "127.0.0.1", 9000);
  // Lets browser tests sign in a fake emulator user without the Google popup.
  window.__emulatorSignIn = (name = "Test User") =>
    import("firebase/auth").then(({ signInWithCredential }) =>
      signInWithCredential(
        auth,
        GoogleAuthProvider.credential(JSON.stringify({ sub: "test-user", email: "test@example.com", name })),
      ),
    );
}
