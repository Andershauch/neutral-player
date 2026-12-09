"use client";

import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { MIN_PASSWORD_LENGTH } from "@/lib/setup-validation";
import MailSettingsFields, { EMPTY_MAIL_FORM, type MailFormValues } from "@/components/admin/MailSettingsFields";

export default function SetupForm() {
  const router = useRouter();
  const [form, setForm] = useState({
    organizationName: "",
    email: "",
    password: "",
    muxTokenId: "",
    muxTokenSecret: "",
    muxWebhookSecret: "",
  });
  const [mail, setMail] = useState<MailFormValues>(EMPTY_MAIL_FORM);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/setup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, mail }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setError(data.error || "Setup kunne ikke gennemføres.");
        setIsLoading(false);
        return;
      }

      const login = await signIn("credentials", {
        redirect: false,
        email: form.email,
        password: form.password,
      });
      if (login?.ok) {
        router.push("/admin/dashboard");
        router.refresh();
        return;
      }
      router.push("/login");
    } catch {
      setError("Setup kunne ikke gennemføres. Prøv igen.");
      setIsLoading(false);
    }
  };

  return (
    <div className="np-form-card space-y-8">
      <div className="text-center">
        <h2 className="text-3xl font-black uppercase tracking-tighter text-gray-900">
          Setup<span className="text-blue-600">.</span>
        </h2>
      </div>

      {error && <div className="np-status-banner np-status-banner-error">{error}</div>}

      <form className="space-y-4" onSubmit={handleSubmit}>
        <div>
          <label htmlFor="organizationName" className="mb-1 ml-1 block text-[10px] font-black uppercase text-gray-400">
            Organisationens navn
          </label>
          <input
            id="organizationName"
            name="organizationName"
            type="text"
            required
            minLength={2}
            className="np-field"
            placeholder="Eksempel Kommune"
            value={form.organizationName}
            onChange={handleChange}
            disabled={isLoading}
          />
        </div>
        <div>
          <label htmlFor="email" className="mb-1 ml-1 block text-[10px] font-black uppercase text-gray-400">
            Administratorens email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            className="np-field"
            placeholder="mail@eksempel.dk"
            value={form.email}
            onChange={handleChange}
            disabled={isLoading}
          />
        </div>
        <div>
          <label htmlFor="password" className="mb-1 ml-1 block text-[10px] font-black uppercase text-gray-400">
            Adgangskode
          </label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="new-password"
            required
            minLength={MIN_PASSWORD_LENGTH}
            className="np-field"
            placeholder={`Mindst ${MIN_PASSWORD_LENGTH} tegn`}
            value={form.password}
            onChange={handleChange}
            disabled={isLoading}
          />
        </div>
        <details className="np-section-card-muted">
          <summary className="cursor-pointer text-[10px] font-black uppercase tracking-[0.2em] text-gray-500">
            Videoudbyder (valgfrit)
          </summary>
          <p className="mt-3 text-xs text-gray-500">
            Mux-nøgler bruges til upload og afspilning. Du kan også angive dem senere under Indstillinger. De gemmes
            krypteret.
          </p>
          <div className="mt-3 space-y-3">
            <div>
              <label htmlFor="muxTokenId" className="mb-1 ml-1 block text-[10px] font-black uppercase text-gray-400">
                Mux token ID
              </label>
              <input
                id="muxTokenId"
                name="muxTokenId"
                type="text"
                autoComplete="off"
                className="np-field"
                value={form.muxTokenId}
                onChange={handleChange}
                disabled={isLoading}
              />
            </div>
            <div>
              <label htmlFor="muxTokenSecret" className="mb-1 ml-1 block text-[10px] font-black uppercase text-gray-400">
                Mux token secret
              </label>
              <input
                id="muxTokenSecret"
                name="muxTokenSecret"
                type="password"
                autoComplete="off"
                className="np-field"
                value={form.muxTokenSecret}
                onChange={handleChange}
                disabled={isLoading}
              />
            </div>
            <div>
              <label htmlFor="muxWebhookSecret" className="mb-1 ml-1 block text-[10px] font-black uppercase text-gray-400">
                Mux webhook signing secret (valgfri)
              </label>
              <input
                id="muxWebhookSecret"
                name="muxWebhookSecret"
                type="password"
                autoComplete="off"
                className="np-field"
                value={form.muxWebhookSecret}
                onChange={handleChange}
                disabled={isLoading}
              />
            </div>
          </div>
        </details>
        <details className="np-section-card-muted">
          <summary className="cursor-pointer text-[10px] font-black uppercase tracking-[0.2em] text-gray-500">
            Mail (valgfrit)
          </summary>
          <p className="mt-3 text-xs text-gray-500">
            Bruges til at sende invitationer. Uden mail kopierer du selv invitationslinket. Kan også sættes op senere
            under Indstillinger.
          </p>
          <div className="mt-3">
            <MailSettingsFields values={mail} onChange={setMail} disabled={isLoading} />
          </div>
        </details>
        <button
          type="submit"
          disabled={isLoading}
          className="np-btn-primary flex w-full justify-center px-4 py-4 disabled:opacity-50"
        >
          {isLoading ? "Opretter..." : "Opret organisation"}
        </button>
      </form>
    </div>
  );
}
