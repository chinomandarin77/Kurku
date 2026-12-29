import { requireUser, staffOnly } from "@/lib/auth";
import StaffPanel from "./StaffPanel";

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ welcome?: string }> }) {
  const { supabase, user, profile } = await requireUser();
  staffOnly(profile);
  const { welcome } = await searchParams;
  return <StaffPanel supabase={supabase} user={user} profile={profile!} welcome={welcome === "1"} />;
}
