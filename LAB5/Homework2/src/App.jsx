function App() {
  return (
    <main className="app-shell">
      <section
        className="welcome-panel"
        aria-labelledby="app-title"
      >
        <p className="eyebrow">
          Lab 5 · Homework 2
        </p>

        <h1 id="app-title">
          Evidence & Chat Copilot
        </h1>

        <p className="description">
          Review evidence, compare telemetry and timelines,
          and prepare community appeal drafts with explicit
          human consent.
        </p>

        <div className="status-panel" role="status">
          Application scaffold is ready.
        </div>

        <p className="notice">
          Evidence review and WebMCP tools will be
          introduced in the following development tasks.
        </p>
      </section>
    </main>
  );
}

export default App;