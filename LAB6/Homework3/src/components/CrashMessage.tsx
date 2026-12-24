export function CrashMessage() {
  return (
    <main className="panel" role="alert">
      <h1>The dashboard stopped working</h1>
      <p>Something went wrong while showing the match data. Reloading the page usually fixes it.</p>
      <p>
        <button type="button" onClick={() => window.location.reload()}>
          Reload the page
        </button>
      </p>
    </main>
  );
}
