import BlinkSignin from "@/components/BlinkSignin";
import { session } from "@/lib/blink/client";
import { personalAllowed } from "@/lib/access";
import { supabaseConfigured } from "@/lib/supabase";

export const dynamic = "force-dynamic";
export const metadata = { title: "Connect Blink" };

export default async function BlinkPage() {
  const ready = personalAllowed && supabaseConfigured;
  const signedIn = ready ? Boolean(await session().catch(() => null)) : false;
  return (
    <main className="page-narrow">
      <div className="card">
        <header><h2>Connect Blink</h2></header>
        {ready ? <BlinkSignin signedIn={signedIn} /> : <p>Add DASH_ACCESS_KEY and the Supabase settings in Vercel, and run supabase/setup.sql, before connecting Blink.</p>}
      </div>
    </main>
  );
}
