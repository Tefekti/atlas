// Tefekti Atlas website: guide search and the "on this page" highlight.
// No dependencies, no tracking; the search index is a static JSON file.
(() => {
  const fold = (text) =>
    text
      .toLocaleLowerCase(document.documentElement.lang || 'tr')
      .replace(/ı/g, 'i')
      .normalize('NFKD')
      .replace(/[̀-ͯ]/g, '');

  function score(entry, terms) {
    const title = fold(entry.t);
    const page = fold(entry.p);
    const text = fold(entry.x);
    let total = 0;
    for (const term of terms) {
      if (title.startsWith(term)) total += 12;
      else if (title.includes(term)) total += 8;
      else if (page.includes(term)) total += 4;
      else if (text.includes(term)) total += 1;
      else return 0;
    }
    return total + (entry.h ? 0 : 2);
  }

  function setupSearch(box) {
    const input = box.querySelector('input');
    const list = box.querySelector('.search-results');
    const labels = { empty: box.dataset.empty || '' };
    let index = null;
    let active = -1;

    async function load() {
      if (index) return index;
      const response = await fetch(box.dataset.index);
      index = await response.json();
      return index;
    }

    function select(position) {
      const links = list.querySelectorAll('a');
      links.forEach((link, i) => link.setAttribute('aria-selected', i === position ? 'true' : 'false'));
      active = position;
      if (links[position]) links[position].scrollIntoView({ block: 'nearest' });
    }

    async function render() {
      const query = fold(input.value.trim());
      if (!query) {
        list.hidden = true;
        input.setAttribute('aria-expanded', 'false');
        return;
      }
      const terms = query.split(/\s+/);
      const entries = await load();
      const results = entries
        .map((entry) => ({ entry, value: score(entry, terms) }))
        .filter((result) => result.value > 0)
        .sort((a, b) => b.value - a.value)
        .slice(0, 12);
      list.replaceChildren();
      if (results.length === 0) {
        const empty = document.createElement('li');
        empty.className = 'empty';
        empty.textContent = labels.empty;
        list.append(empty);
      }
      for (const [i, { entry }] of results.entries()) {
        const item = document.createElement('li');
        const link = document.createElement('a');
        link.href = entry.u;
        link.id = `${list.id}-${i}`;
        link.setAttribute('role', 'option');
        const title = document.createElement('strong');
        title.textContent = entry.t;
        const where = document.createElement('span');
        where.textContent = entry.h ? `${entry.p} · ${entry.x}` : entry.x;
        link.append(title, where);
        item.append(link);
        list.append(item);
      }
      list.hidden = false;
      input.setAttribute('aria-expanded', 'true');
      select(results.length > 0 ? 0 : -1);
    }

    input.addEventListener('input', render);
    input.addEventListener('focus', () => {
      void load();
      if (input.value.trim()) render();
    });
    input.addEventListener('keydown', (event) => {
      const links = list.querySelectorAll('a');
      if (event.key === 'ArrowDown' && links.length) {
        event.preventDefault();
        select(Math.min(active + 1, links.length - 1));
      } else if (event.key === 'ArrowUp' && links.length) {
        event.preventDefault();
        select(Math.max(active - 1, 0));
      } else if (event.key === 'Enter' && links[active]) {
        event.preventDefault();
        window.location.href = links[active].href;
      } else if (event.key === 'Escape') {
        input.value = '';
        list.hidden = true;
        input.blur();
      }
    });
    document.addEventListener('click', (event) => {
      if (!box.contains(event.target)) list.hidden = true;
    });
  }

  const boxes = document.querySelectorAll('.search[data-index]');
  boxes.forEach(setupSearch);

  document.addEventListener('keydown', (event) => {
    const target = event.target;
    const typing = target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
    if (event.key === '/' && !typing && boxes.length) {
      event.preventDefault();
      boxes[0].querySelector('input').focus();
    }
  });

  // "Copy" buttons next to a read-only address, such as the RSS feed's.
  document.querySelectorAll('button[data-copy]').forEach((button) => {
    const field = button.parentElement.querySelector('input');
    const label = button.textContent;
    field.addEventListener('focus', () => field.select());
    button.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(field.value);
      } catch {
        field.select();
        document.execCommand('copy');
      }
      button.textContent = button.dataset.copied || label;
      setTimeout(() => (button.textContent = label), 2000);
    });
  });

  // On narrow screens the guide menu starts folded above the page.
  const side = document.querySelector('.docs-side details');
  if (side && window.matchMedia('(max-width: 960px)').matches) side.open = false;

  // Highlights the section being read in the "on this page" list.
  const toc = document.querySelector('.toc');
  if (toc && 'IntersectionObserver' in window) {
    const links = new Map([...toc.querySelectorAll('a')].map((link) => [link.hash.slice(1), link]));
    const headings = [...links.keys()].map((id) => document.getElementById(id)).filter(Boolean);
    let current = null;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            current?.classList.remove('active');
            current = links.get(entry.target.id) ?? null;
            current?.classList.add('active');
          }
        }
      },
      { rootMargin: '-80px 0px -70% 0px' },
    );
    headings.forEach((heading) => observer.observe(heading));
  }
})();
