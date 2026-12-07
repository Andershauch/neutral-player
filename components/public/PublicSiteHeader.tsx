import Link from "next/link";
import { Providers } from "@/components/Providers";
import PublicSiteHeaderActions from "@/components/public/PublicSiteHeaderActions";

export default function PublicSiteHeader() {
  return (
    <header className="np-public-header">
      <Link href="/" className="np-brand shrink-0">
        Neutral<span className="np-brand-dot">.</span>
      </Link>

      <Providers>
        <PublicSiteHeaderActions />
      </Providers>
    </header>
  );
}
