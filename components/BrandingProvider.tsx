"use client";

import { createContext, useContext, type ReactNode } from "react";

/// Client side of lib/branding.ts: the root layout reads the branding once and
/// hands it down, so client components can show the organisation's name.

export interface ClientBranding {
  name: string;
  showProductName: boolean;
}

const BrandingContext = createContext<ClientBranding>({ name: "Video", showProductName: false });

export function BrandingProvider({ value, children }: { value: ClientBranding; children: ReactNode }) {
  return <BrandingContext.Provider value={value}>{children}</BrandingContext.Provider>;
}

export function useBranding(): ClientBranding {
  return useContext(BrandingContext);
}

/// The organisation's name as a wordmark, styled by the caller.
export function BrandName() {
  return <>{useBranding().name}</>;
}

/// "Drevet af Neutralplayer", only when the admin has chosen to show it.
export function PoweredBy({ className = "" }: { className?: string }) {
  const { showProductName } = useBranding();
  if (!showProductName) return null;
  return <p className={`text-center text-[11px] text-gray-400 ${className}`.trim()}>Drevet af Neutralplayer</p>;
}
