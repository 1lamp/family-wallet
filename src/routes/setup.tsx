import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { setupInitialAdminFn, authStatusFn } from "@/features/auth/auth.functions";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/setup")({
  loader: async () => {
    const status = await authStatusFn();
    if (!status.needsSetup) throw redirect({ to: status.user ? "/" : "/login" });
    return null;
  },
  component: SetupPage,
});
function SetupPage() {
  const navigate = useNavigate();
  const [name,setName]=useState(""); const [username,setUsername]=useState(""); const [password,setPassword]=useState(""); const [error,setError]=useState(""); const [busy,setBusy]=useState(false);
  async function submit(e:React.FormEvent<HTMLFormElement>) { e.preventDefault(); setBusy(true); setError(""); try { await setupInitialAdminFn({data:{name,username,password}}); await navigate({to:"/"}); } catch(err) { setError(err instanceof Error?err.message:"راه‌اندازی انجام نشد."); } finally {setBusy(false);} }
  return <main className="min-h-screen grid place-items-center p-4" dir="rtl"><section className="w-full max-w-md rounded-2xl border bg-card p-6 shadow-xl"><h1 className="text-2xl font-bold">راه‌اندازی کیف پول خانواده</h1><p className="text-sm text-muted-foreground mt-2">اولین حساب، مدیر خانواده خواهد بود و پس از آن ثبت‌نام عمومی بسته می‌شود.</p><form className="grid gap-3 mt-6" onSubmit={submit}><label className="form-field">نام نمایشی<input className="form-input" required minLength={2} value={name} onChange={e=>setName(e.target.value)}/></label><label className="form-field">نام کاربری<input className="form-input" required minLength={3} autoComplete="username" value={username} onChange={e=>setUsername(e.target.value)}/></label><label className="form-field">رمز عبور (حداقل ۱۰ کاراکتر)<input className="form-input" type="password" required minLength={10} autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)}/></label>{error&&<p className="form-error">{error}</p>}<Button type="submit" disabled={busy}>{busy?"در حال ایجاد مدیر…":"ساخت حساب مدیر خانواده"}</Button></form></section></main>;
}
