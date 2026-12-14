// SEEDED TEST FIXTURE: deliberate console error and failing request for DevTools diagnostics.
console.error('Seeded fixture error: feed widget failed to load');
fetch('/api/missing-feed').catch(() => {});
document.getElementById('like-button')?.addEventListener('click', (event) => {
  event.currentTarget.classList.toggle('liked');
});
