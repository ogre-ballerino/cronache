// ?arte: the frontispiece for the adventure page, a wider crop of the same picture.
if (new URLSearchParams(location.search).has('arte')) {
  document.documentElement.classList.add('arte');
  for (const svg of document.querySelectorAll('svg[data-arte]')) svg.setAttribute('viewBox', svg.dataset.arte);
}

// Long titles shrink until the notice holds the number, the title and the places, clear of the pin.
for (const box of document.querySelectorAll('.cartouche')) {
  const title = box.querySelector('.title');
  const room = box.clientHeight - 2 * 56;
  const height = () => box.lastElementChild.getBoundingClientRect().bottom - box.firstElementChild.getBoundingClientRect().top;
  for (let size = 68; size > 40 && height() > room; size -= 4) title.style.fontSize = `${size}px`;
}
