import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getProjects, getTags } from "@/lib/actions/actions";
import { Sidebar } from "@/components/layout/Sidebar";
import { ClientShell } from "@/components/layout/ClientShell";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const [projects, tags] = await Promise.all([getProjects(), getTags()]);

  return (
    <div className="flex h-screen overflow-hidden bg-[#020617]">
      <Sidebar projects={projects} tags={tags} />
      <ClientShell projects={projects} tags={tags}>
        <main className="flex-1 overflow-y-auto">{children}</main>
      </ClientShell>
    </div>
  );
}
