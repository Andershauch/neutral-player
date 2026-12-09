import Link from "next/link";
import { Providers } from "@/components/Providers";
import PublicSiteHeaderActions from "@/components/public/PublicSiteHeaderActions";
import { BrandName } from "@/components/BrandingProvider";

export default function PublicSiteHeader() {
  return (
    <header className="np-public-header">
      <Link href="/" className="np-brand shrink-0">
        <BrandName />
      </Link>

      <Providers>
        <PublicSiteHeaderActions />
      </Providers>
    </header>
  );
}
