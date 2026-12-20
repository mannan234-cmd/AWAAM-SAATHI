import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import Dashboard from "../Dashboard";

export default async function HomePage() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (error || typeof claims?.sub !== "string") redirect("/login");

  // User metadata is display-only. RLS, not metadata, controls data ownership.
  const metadata = claims.user_metadata && typeof claims.user_metadata === "object"
    ? claims.user_metadata as Record<string, unknown>
    : {};
  const displayName = typeof metadata.full_name === "string" ? metadata.full_name : null;
  await supabase.from("profiles").upsert(
    { id: claims.sub, display_name: displayName },
    { onConflict: "id", ignoreDuplicates: true },
  );

  return <Dashboard userEmail={typeof claims.email === "string" ? claims.email : "Saathi"} />;
}
