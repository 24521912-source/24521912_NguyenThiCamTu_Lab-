document.querySelector('#task-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const item = document.createElement('li');
  item.textContent = new FormData(event.target).get('title');
  document.querySelector('#tasks').append(item);
});
