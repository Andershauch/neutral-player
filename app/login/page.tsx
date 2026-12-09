"use client";

import Link from "next/link";
import { signIn } from "next-auth/react";
import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import GoogleSignInButton from "@/components/auth/GoogleSignInButton";
import PublicSiteHeader from "@/components/public/PublicSiteHeader";
import PublicPageShell from "@/components/public/PublicPageShell";
import { getMessages } from "@/lib/i18n/messages";
import { BrandName } from "@/components/BrandingProvider";

function LoginContent() {
  const t = getMessages("da");
  const router = useRouter();
  const [loadingProvider, setLoadingProvider] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const searchParams = useSearchParams();
  const error = searchParams.get("error");
  const success = searchParams.get("success");
  const invite = searchParams.get("invite");
  const callbackUrl = invite ? `/invite/${encodeURIComponent(invite)}` : "/admin/dashboard";
  const googleEnabled = process.env.NEXT_PUBLIC_GOOGLE_AUTH_ENABLED !== "false";

  const handleOAuthLogin = async (provider: string) => {
    setLoadingProvider(provider);
    await signIn(provider, { callbackUrl });
  };

  const handleCredentialsLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoadingProvider("credentials");

    const result = await signIn("credentials", {
      redirect: false,
      email,
      password,
      callbackUrl,
    });

    if (result?.error) {
      alert(t.login.wrongCredentials);
      setLoadingProvider(null);
      return;
    }

    router.push(callbackUrl);
  };

  return (
    <div className="np-page-stack">
      <PublicSiteHeader />
      <div className="np-form-shell">
        <div className="np-form-layout">
          <aside className="np-form-aside">
            <div className="space-y-4">
              <p className="np-form-kicker">Log ind</p>
              <h1 className="np-form-title">Vend tilbage til dashboard, embeds og næste skridt.</h1>
              <p className="np-form-copy">
                Log ind med den konto, en administrator har oprettet til dig, eller med den email, du er inviteret med.
              </p>
            </div>
          </aside>

          <div className="np-form-card space-y-8 ring-1 ring-blue-50">
            <div className="text-center">
              <h2 className="text-3xl font-black uppercase tracking-tighter text-gray-900">
                <BrandName />
              </h2>
              <p className="mt-2 text-xs font-black uppercase tracking-[0.2em] text-gray-600">{t.login.heading}</p>
            </div>

            {success === "account-created" && (
              <div className="np-status-banner np-status-banner-success">{t.login.accountCreated}</div>
            )}

            {invite && <div className="np-status-banner np-status-banner-info">{t.login.invited}</div>}

            {error && <div className="np-status-banner np-status-banner-error">{t.login.loginFailed}</div>}

            <form onSubmit={handleCredentialsLogin} className="space-y-4">
              <div>
                <label htmlFor="login-email" className="mb-1 ml-1 block text-[10px] font-black uppercase text-gray-600">{t.login.email}</label>
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="np-field"
                  placeholder="mail@eksempel.dk"
                />
              </div>
              <div>
                <label htmlFor="login-password" className="mb-1 ml-1 block text-[10px] font-black uppercase text-gray-600">{t.login.password}</label>
                <input
                  id="login-password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="np-field"
                  placeholder="********"
                />
              </div>
              <button
                type="submit"
                disabled={!!loadingProvider}
                className="np-btn-primary flex w-full justify-center px-4 py-4 disabled:opacity-50"
              >
                {loadingProvider === "credentials" ? t.login.loginLoading : t.login.loginButton}
              </button>
            </form>

            <div className="relative my-8">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-gray-100" />
              </div>
              <div className="relative flex justify-center text-[10px] font-black uppercase tracking-widest">
                <span className="bg-white px-4 text-gray-600">{t.login.or}</span>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3">
              <div className="flex w-full items-center justify-center gap-3 rounded-2xl border border-gray-200 bg-white px-4 py-3 text-xs font-bold text-gray-700">
                <GoogleSignInButton
                  onClick={() => handleOAuthLogin("google")}
                  disabled={!!loadingProvider || !googleEnabled}
                />
                <span>{loadingProvider === "google" ? "Forbinder..." : "Google"}</span>
              </div>
            </div>

            {!googleEnabled && (
              <p className="text-center text-[10px] font-bold uppercase tracking-widest text-amber-600">
                Google login er midlertidigt deaktiveret i denne miljøopsætning.
              </p>
            )}

            <div className="border-t border-gray-50 pt-6 text-center">
              <p className="text-[11px] font-bold uppercase tracking-tight text-gray-600">{t.login.missingAccount}</p>
              {invite ? (
                <Link
                  href={`/invite/${encodeURIComponent(invite)}`}
                  className="mt-2 inline-block text-xs font-black uppercase tracking-widest text-blue-600 hover:text-blue-700"
                >
                  {t.login.buyOrCreate}
                </Link>
              ) : (
                <p className="mt-2 text-xs font-semibold text-gray-500">Bed en administrator om en invitation.</p>
              )}
              <div className="mt-3">
                <Link href="/" className="text-[10px] font-black uppercase tracking-widest text-gray-600 hover:text-gray-600">
                  {t.login.backToFrontpage}
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  const t = getMessages("da");
  return (
    <Suspense
      fallback={
        <PublicPageShell>
          <PublicSiteHeader />
          <div className="flex min-h-[60vh] items-center justify-center text-xs font-black uppercase tracking-[0.3em] text-gray-500 animate-pulse">
            {t.login.loading}
          </div>
        </PublicPageShell>
      }
    >
      <PublicPageShell>
        <LoginContent />
      </PublicPageShell>
    </Suspense>
  );
}
