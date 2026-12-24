export function CrashMessage() {
  return (
    <main className="shell" role="alert">
      <div className="page-head">
        <h1>This page stopped working</h1>
        <p>Something went wrong. Reloading the page usually fixes it. Published posts and signatures are safe.</p>
      </div>
      <button type="button" onClick={() => window.location.reload()}>
        Reload the page
      </button>
    </main>
  );
}
