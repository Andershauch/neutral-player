"use client";

import Link from "next/link";
import { useSession } from "next-auth/react";

/// The right side of the header knows the session, so signed-in users go straight to the dashboard.
export default function PublicSiteHeaderActions() {
  const { status } = useSession();

  if (status === "authenticated") {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <Link href="/admin/dashboard" className="np-header-cta">
          Til dashboard
        </Link>
      </div>
    );
  }

  if (status === "loading") {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <span className="np-header-cta opacity-50 select-none" aria-hidden>
          &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;
        </span>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Link href="/login" className="np-header-cta">
        Log ind
      </Link>
    </div>
  );
}
