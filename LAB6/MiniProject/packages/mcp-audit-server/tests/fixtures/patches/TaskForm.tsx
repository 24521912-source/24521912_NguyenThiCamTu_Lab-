export function TaskForm({ onSave, label, ...rest }: { onSave: () => void; label: string }) {
  return (
    <form>
      <input id="task-title" type="text" />
      <button id="save-task" type="button" onClick={onSave}>
        <svg aria-hidden="true" />
      </button>
      <button id="named" type="button">Named</button>
      <button id="dynamic" type="button">{label}</button>
      <button id="spread" {...rest} />
      <div id="clickable" onClick={onSave} />
    </form>
  );
}
