const video = document.querySelector('#film');
const chapters = document.querySelector('#chapters');
const errorHint = document.querySelector('#play-error');

chapters.hidden = false;
chapters.addEventListener('click', event => {
  const button = event.target.closest('button[data-start]');
  if (!button) return;
  video.currentTime = Number(button.dataset.start);
  video.play().catch(() => video.focus());
});
video.addEventListener('error', () => { errorHint.hidden = false; });
video.querySelector('source').addEventListener('error', () => { errorHint.hidden = false; });
