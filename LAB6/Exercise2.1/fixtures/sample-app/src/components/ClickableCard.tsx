// SYNTHETIC FIXTURE: clickable non-semantic elements.
export function ClickableCard({ onOpen }: { onOpen: () => void }) {
  return (
    <div className="card" onClick={onOpen}>
      <span onClick={onOpen}>Open post</span>
    </div>
  );
}
