// Clean file: semantic buttons that all expose an accessible name.
export function AccessibleButtons({ label, onLike }: { label: string; onLike: () => void }) {
  return (
    <>
      <button type="button" onClick={onLike}>Like</button>
      <button type="button" aria-label="Like post" onClick={onLike}>
        <span aria-hidden="true">♥</span>
      </button>
      <button type="button" aria-labelledby="like-label" />
      <button type="button" title="Share" />
      <button type="button">
        <img src="/share.svg" alt="Share" />
      </button>
      <button type="button">{label}</button>
      <a href="/feed" onClick={onLike}>Back to feed</a>
    </>
  );
}
