import { Shell } from "@/components/shell";
import { getCurrentUser } from "@/lib/auth";
import { redirect } from "next/navigation";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return (
    <Shell user={{ name: user.name, email: user.email, accent: user.accent }}>
      {children}
    </Shell>
  );
}
