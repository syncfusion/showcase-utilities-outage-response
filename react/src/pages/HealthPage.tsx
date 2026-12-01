// Public status page (direct URL /healthz), outside the shell. Unauthenticated; JSON
// semantics only — no dependency checks for a JSON app.
export default function HealthPage() {
  return (
    <main className="health-page">
      <h1>Utilities Outage Response — status</h1>
      <p>The application is running. All data in this showcase is synthetic sample data generated in your browser.</p>
    </main>
  );
}
