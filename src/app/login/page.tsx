"use client";

import { useEffect, useState, type FormEvent } from "react";
import { CreditCard, Eye, EyeOff, LoaderCircle, LockKeyhole, Mail, QrCode, ShieldCheck, Sparkles } from "lucide-react";
import Image from "next/image";
import { DEFAULT_COMPANY_LOGO } from "@/lib/card-defaults";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [authConfigurationMissing, setAuthConfigurationMissing] = useState(false);

  useEffect(() => {
    setAuthConfigurationMissing(new URLSearchParams(window.location.search).get("configuration") === "auth");
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "Unable to sign in.");
      if (result.user?.mustChangePassword) {
        window.location.assign("/change-password");
        return;
      }
      const requestedPath = new URLSearchParams(window.location.search).get("next");
      const nextPath = requestedPath?.startsWith("/") && !requestedPath.startsWith("//")
        ? requestedPath
        : "/";
      window.location.assign(nextPath);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Unable to sign in.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-50 lg:grid lg:grid-cols-[1.08fr_0.92fr]">
      <section className="relative hidden min-h-screen overflow-hidden bg-[#082f49] px-12 py-10 text-white lg:flex lg:flex-col xl:px-16">
        <div className="absolute -left-24 top-24 h-80 w-80 rounded-full border border-white/10" />
        <div className="absolute -left-10 top-38 h-56 w-56 rounded-full border border-white/10" />
        <div className="absolute right-[-8rem] bottom-[-12rem] h-[28rem] w-[28rem] rounded-full bg-sky-400/10 blur-2xl" />
        <div className="absolute inset-0 opacity-[0.06]" style={{ backgroundImage: "radial-gradient(circle at 1px 1px, white 1px, transparent 0)", backgroundSize: "24px 24px" }} />

        <div className="relative flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-2xl bg-white p-1 shadow-lg shadow-black/10">
            <Image src={DEFAULT_COMPANY_LOGO} alt="Brihaspathi Technologies logo" width={44} height={44} className="h-full w-full object-contain" />
          </span>
          <div>
            <p className="text-sm font-bold tracking-wide">CARD READER</p>
            <p className="mt-0.5 text-xs text-sky-100/70">Digital Visiting Cards</p>
          </div>
        </div>

        <div className="relative my-auto max-w-xl py-12">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-sky-300/20 bg-sky-300/10 px-3 py-1.5 text-xs font-semibold text-sky-100">
            <Sparkles size={14} />
            One card. Every connection.
          </div>
          <h2 className="max-w-lg text-4xl font-bold leading-[1.08] tracking-tight xl:text-5xl">
            Make every introduction memorable.
          </h2>
          <p className="mt-5 max-w-md text-base leading-7 text-sky-100/75">
            Manage your team, share professional digital cards, and keep every contact within reach.
          </p>

          <div className="relative mt-10 h-64 max-w-md">
            <div className="absolute left-0 top-5 w-[82%] rotate-[-3deg] rounded-3xl border border-white/15 bg-white/10 p-5 shadow-2xl backdrop-blur-md">
              <div className="flex items-center justify-between">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#082f49]">
                  <CreditCard size={19} />
                </span>
                <span className="rounded-full border border-white/15 px-2.5 py-1 text-[10px] font-semibold text-sky-100">DIGITAL CARD</span>
              </div>
              <div className="mt-8">
                <div className="h-3 w-32 rounded-full bg-white/90" />
                <div className="mt-3 h-2 w-20 rounded-full bg-sky-100/55" />
              </div>
              <div className="mt-6 flex gap-2">
                <div className="h-7 w-20 rounded-lg border border-white/15 bg-white/10" />
                <div className="h-7 w-16 rounded-lg border border-white/15 bg-white/10" />
              </div>
            </div>
            <div className="absolute bottom-0 right-0 flex h-36 w-36 rotate-[4deg] items-center justify-center rounded-3xl border border-slate-200 bg-white shadow-2xl">
              <QrCode size={102} strokeWidth={1.5} className="text-[#082f49]" />
            </div>
          </div>
        </div>

        <div className="relative flex items-center gap-6 text-xs text-sky-100/65">
          <span className="flex items-center gap-2"><ShieldCheck size={15} /> Secure access</span>
          <span className="h-1 w-1 rounded-full bg-sky-300/50" />
          <span>Company workspaces</span>
        </div>
      </section>

      <section className="flex min-h-screen items-center justify-center px-5 py-8 sm:px-8">
        <div className="w-full max-w-[420px]">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <span className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-2xl bg-white p-1 shadow-md">
              <Image src={DEFAULT_COMPANY_LOGO} alt="Brihaspathi Technologies logo" width={44} height={44} className="h-full w-full object-contain" />
            </span>
            <div>
              <p className="text-sm font-bold text-slate-950">Card Reader</p>
              <p className="text-xs text-slate-500">Digital Visiting Cards</p>
            </div>
          </div>

          <div className="mb-7">
            <p className="mb-3 text-xs font-bold uppercase tracking-[0.18em] text-[#07518a]">Workspace sign in</p>
            <h1 className="text-3xl font-bold tracking-tight text-slate-950 sm:text-[2.25rem]">Welcome back</h1>
            <p className="mt-3 text-sm leading-6 text-slate-500">Enter your account details to continue to your workspace.</p>
          </div>

          {authConfigurationMissing && (
            <p role="alert" className="mb-5 rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-sm leading-6 text-amber-800">
              The session security secret is not configured. Set AUTH_SECRET before signing in.
            </p>
          )}
          {error && <p role="alert" className="mb-5 rounded-2xl border border-red-200 bg-red-50 p-3.5 text-sm leading-6 text-red-700">{error}</p>}

          <form onSubmit={submit} className="space-y-5">
            <label className="block text-sm font-semibold text-slate-700">
              Email address
              <span className="mt-2 flex h-12 items-center gap-3 rounded-xl border border-slate-200 bg-white px-3.5 shadow-sm shadow-slate-900/[0.03] focus-within:border-[#07518a] focus-within:ring-4 focus-within:ring-sky-100">
                <Mail size={18} className="shrink-0 text-slate-400" />
                <input
                  type="email"
                  autoComplete="username"
                  required
                  placeholder="name@company.com"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  className="w-full border-0 bg-transparent px-0 text-sm text-slate-950 outline-none placeholder:text-slate-400"
                />
              </span>
            </label>
            <label className="block text-sm font-semibold text-slate-700">
              Password
              <span className="mt-2 flex h-12 items-center gap-3 rounded-xl border border-slate-200 bg-white px-3.5 shadow-sm shadow-slate-900/[0.03] focus-within:border-[#07518a] focus-within:ring-4 focus-within:ring-sky-100">
                <LockKeyhole size={18} className="shrink-0 text-slate-400" />
                <input
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  placeholder="Enter your password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className="w-full border-0 bg-transparent px-0 text-sm text-slate-950 outline-none placeholder:text-slate-400"
                />
                <button
                  type="button"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  title={showPassword ? "Hide password" : "Show password"}
                  onClick={() => setShowPassword((visible) => !visible)}
                  className="-mr-1 shrink-0 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </span>
            </label>
            <button
              type="submit"
              disabled={loading}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#07518a] px-4 text-sm font-semibold text-white shadow-lg shadow-[#07518a]/20 hover:bg-[#092f60] disabled:cursor-not-allowed disabled:opacity-70"
            >
              {loading ? <><LoaderCircle size={17} className="animate-spin" />Signing in</> : "Sign in"}
            </button>
          </form>

          <div className="mt-7 flex items-center justify-center gap-2 text-xs text-slate-400">
            <ShieldCheck size={14} />
            <span>Protected by secure workspace authentication</span>
          </div>
        </div>
      </section>
    </main>
  );
}
