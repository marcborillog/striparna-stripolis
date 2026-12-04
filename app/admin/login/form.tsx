"use client";
import { useActionState } from "react";
import { login } from "../actions";
import { LogoMark } from "@/components/Logo";

export function LoginForm() {
  const [state, action, pending] = useActionState(login, {});
  return (
    <form action={action}>
      <div style={{ width: 56 }}><LogoMark /></div>
      <h1 style={{ fontSize: 40 }}>Stripolis</h1>
      <label style={{ display: "grid", gap: 6, fontWeight: 600 }}>
        Geslo / Password
        <input className="input" type="password" name="password" autoFocus required autoComplete="current-password" />
      </label>
      <button className="btn pink" disabled={pending}>Vstopi / Enter →</button>
      {state?.error && <p className="err">Napačno geslo / Wrong password</p>}
    </form>
  );
}
