const cutaway = document.getElementById('cutaway');
document.getElementById('explain').addEventListener('click', () => {
  cutaway.showModal();
  cutaway.scrollTop = 0;
});
cutaway.addEventListener('click', e => {
  if (e.target !== cutaway) return;
  const r = cutaway.getBoundingClientRect();
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) cutaway.close();
});
cutaway.querySelector('button[aria-label="Close"]').addEventListener('click', () => cutaway.close());
