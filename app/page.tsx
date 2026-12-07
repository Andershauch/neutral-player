import { redirect } from "next/navigation";
import { isSetupComplete } from "@/lib/setup";

export const dynamic = "force-dynamic";

export default async function Home() {
  if (!(await isSetupComplete())) {
    redirect("/setup");
  }
  redirect("/admin/dashboard");
}
