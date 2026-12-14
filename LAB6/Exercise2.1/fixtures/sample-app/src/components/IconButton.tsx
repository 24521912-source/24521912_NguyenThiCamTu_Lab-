// SYNTHETIC FIXTURE: buttons without an accessible name.
export function IconButtons({ onLike }: { onLike: () => void }) {
  return (
    <>
      <button type="button" onClick={onLike}>
        <svg aria-hidden="true" />
      </button>
      <button type="button" aria-label="" />
    </>
  );
}
