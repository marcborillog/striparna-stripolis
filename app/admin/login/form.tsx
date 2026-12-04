"use client";
import { useActionState } from "react";
import { login } from "../actions";
import { ADMINS } from "@/lib/auth";

export function LoginForm() {
  const [state, action, pending] = useActionState(login, {});
  return (
    <form action={action}>
      <h1 style={{ fontSize: 28 }}>Striparna Stripolis</h1>
      <fieldset style={{ border: 0, padding: 0, margin: 0, display: "flex", gap: 8 }}>
        <legend style={{ fontWeight: 600, marginBottom: 6 }}>Kdo si? / Who are you?</legend>
        {ADMINS.map((u, i) => (
          <label key={u} className="who-pick">
            <input type="radio" name="user" value={u} defaultChecked={i === 0} required /> {u}
          </label>
        ))}
      </fieldset>
      <label style={{ display: "grid", gap: 6, fontWeight: 600 }}>
        Geslo / Password
        <input className="input" type="password" name="password" autoFocus required autoComplete="current-password" />
      </label>
      <button className="btn" disabled={pending}>Vstopi / Enter</button>
      {state?.error && <p className="err">Napačno geslo / Wrong password</p>}
    </form>
  );
}
