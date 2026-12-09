import TeamManagementPage from "@/components/admin/TeamManagementPage";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Team" };

export const dynamic = "force-dynamic";

export default async function TeamPage() {
  return <TeamManagementPage />;
}
