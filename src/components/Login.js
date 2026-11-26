import { useState } from "react";
import { signInWithGoogle } from "../services/auth";
import Icon, { BrandMark, GoogleMark } from "./Icons";

export default function Login() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const signIn = async () => {
    setBusy(true);
    setError("");
    try {
      await signInWithGoogle();
    } catch (e) {
      if (e?.code !== "auth/popup-closed-by-user" && e?.code !== "auth/cancelled-popup-request") {
        setError("Couldn't sign you in. Please try again.");
      }
      setBusy(false);
    }
  };

  return (
    <div className="login">
      <div className="login-inner">
        <BrandMark size={56} />
        <h1 className="login-title">
          Know what's <span className="grad">left to spend.</span>
        </h1>
        <p className="login-lead">
          Budgetics keeps every budget for the month in one calm view: what you've spent, what's left, and how much you
          can safely spend each day.
        </p>
        <button className="btn google" onClick={signIn} disabled={busy}>
          {busy ? <span className="spinner sm" /> : <GoogleMark />}
          Continue with Google
        </button>
        {error && <p className="error">{error}</p>}

        <ul className="login-points">
          <li>
            <span><Icon name="bolt" size={16} /></span>
            Log an expense in two taps
          </li>
          <li>
            <span><Icon name="trend" size={16} /></span>
            See your pace for the period
          </li>
          <li>
            <span><Icon name="shield" size={16} /></span>
            Synced across your devices
          </li>
        </ul>
      </div>
    </div>
  );
}
