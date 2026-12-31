export const metadata = { title: "Locked" };

// Shown when this copy has a password (DASH_ACCESS_KEY) and this screen hasn't typed it yet.
export default async function Locked({ searchParams }: { searchParams: Promise<{ wrong?: string }> }) {
  const { wrong } = await searchParams;
  return (
    <main className="page-narrow">
      <form className="card setupcard" method="post" action="/api/unlock">
        <header><h2><span className="ic">✦</span>Welcome back</h2></header>
        <p className="muted">Type the password you made when you set up this dashboard. This screen remembers it for a year.</p>
        <div className="setup">
          <input name="password" type="password" placeholder="Dashboard password" autoComplete="current-password" required autoFocus />
          {wrong ? <small className="chk-err">That isn't the password. Try again.</small> : null}
          <div className="row end"><button className="btn" type="submit">Open my dashboard</button></div>
        </div>
      </form>
    </main>
  );
}
