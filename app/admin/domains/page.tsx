import { redirect } from "next/navigation";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Domæner" };

export const dynamic = "force-dynamic";

export default async function DomainsPage() {
  redirect("/admin/projects");
}
