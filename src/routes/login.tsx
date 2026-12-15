import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { loginFn, authStatusFn } from "@/features/auth/auth.functions";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/login")({
  loader: async () => {
    const status = await authStatusFn();
    if (status.needsSetup) throw redirect({to:"/setup"});
    if (status.user) throw redirect({to:"/"});
    return null;
  },
  component: LoginPage,
});
function LoginPage() {
  const navigate=useNavigate(); const [username,setUsername]=useState(""); const [password,setPassword]=useState(""); const [error,setError]=useState(""); const [busy,setBusy]=useState(false);
  async function submit(e:React.FormEvent<HTMLFormElement>) {e.preventDefault();setBusy(true);setError("");try{await loginFn({data:{username,password}});await navigate({to:"/"});}catch(err){setError(err instanceof Error?err.message:"ورود انجام نشد.");}finally{setBusy(false);}}
  return <main className="min-h-screen grid place-items-center p-4" dir="rtl"><section className="w-full max-w-md rounded-2xl border bg-card p-6 shadow-xl"><h1 className="text-2xl font-bold">ورود به کیف پول خانواده</h1><p className="text-sm text-muted-foreground mt-2">با حساب کاربری شخصی خود وارد شوید.</p><form className="grid gap-3 mt-6" onSubmit={submit}><label className="form-field">نام کاربری<input className="form-input" required autoComplete="username" value={username} onChange={e=>setUsername(e.target.value)}/></label><label className="form-field">رمز عبور<input className="form-input" type="password" required autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)}/></label>{error&&<p className="form-error">{error}</p>}<Button type="submit" disabled={busy}>{busy?"در حال ورود…":"ورود"}</Button></form></section></main>;
}
