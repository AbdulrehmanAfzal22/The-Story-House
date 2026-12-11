const themeToggle = document.querySelector('.theme-toggle');
const themeColor = document.querySelector('meta[name="theme-color"]');
const themePreference = window.matchMedia('(prefers-color-scheme: dark)');
let manuallySelected = false;
try { manuallySelected = ['dark', 'light'].includes(localStorage.getItem('story-house-theme')); } catch {}

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  themeToggle.setAttribute('aria-pressed', String(theme === 'dark'));
  themeColor.content = theme === 'dark' ? '#171513' : '#f6f0e5';
}

applyTheme(document.documentElement.dataset.theme);
themeToggle.addEventListener('click', () => {
  const theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  manuallySelected = true;
  try { localStorage.setItem('story-house-theme', theme); } catch {}
  applyTheme(theme);
});
themePreference.addEventListener('change', event => {
  if (!manuallySelected) applyTheme(event.matches ? 'dark' : 'light');
});

const menuToggle = document.querySelector('.menu-toggle');
const navigation = document.querySelector('.nav');
const desktop = window.matchMedia('(min-width: 761px)');

function showMenu(open) {
  menuToggle.setAttribute('aria-expanded', String(open));
  menuToggle.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
  navigation.classList.toggle('is-open', open);
}

menuToggle.addEventListener('click', () => showMenu(menuToggle.getAttribute('aria-expanded') !== 'true'));
navigation.addEventListener('click', event => {
  if (!event.target.closest('a') || desktop.matches) return;
  showMenu(false);
  const target = event.target.closest('a').getAttribute('href');
  if (target.startsWith('#')) {
    const heading = document.querySelector(target)?.querySelector('h2');
    heading?.setAttribute('tabindex', '-1');
    heading?.focus({preventScroll: true});
  }
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && navigation.classList.contains('is-open')) {
    showMenu(false);
    menuToggle.focus();
  }
});
desktop.addEventListener('change', () => showMenu(false));

const floatingMascot = document.querySelector('.floating-mascot');
const homeHeader = document.querySelector('#top');
new IntersectionObserver(([header]) => {
  floatingMascot.hidden = header.isIntersecting;
}).observe(homeHeader);

floatingMascot.addEventListener('click', event => {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  homeHeader.querySelector('.brand').focus({preventScroll: true});
  homeHeader.scrollIntoView();
});

if (window.matchMedia('(prefers-reduced-motion: no-preference)').matches) {
  const entrances = document.querySelectorAll(
    '.section-heading, .featured-grid, .category-grid, .discovery-filters, .arrivals-rail, .social-rail, .newsletter-inner > div, .footer-main > *, .section-wave',
  );
  const entranceObserver = new IntersectionObserver((entries, observer) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('has-entered');
      observer.unobserve(entry.target);
    }
  }, {rootMargin: '0px 0px -24px', threshold: 0.04});
  entrances.forEach(entrance => entranceObserver.observe(entrance));
}

const viewer = document.querySelector('.item-dialog');
const viewerTitle = document.querySelector('#viewer-title');
const viewerBody = document.querySelector('.dialog-body');
let opener;

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function productPhoto(id, alt, alternate = false) {
  const image = element('img');
  image.src = fragranceImage(id, alternate);
  image.alt = alt;
  image.loading = 'lazy';
  image.decoding = 'async';
  return image;
}

function openViewer(title, content, trigger) {
  opener = trigger;
  viewerTitle.textContent = title;
  viewerBody.replaceChildren(content);
  if (!viewer.open) viewer.showModal();
  viewer.querySelector('button').focus();
}

viewer.addEventListener('close', () => {
  viewerBody.replaceChildren();
  opener?.focus({ preventScroll: true });
});

const priceLabel = 'Price on request';
const bag = new Map();
try {
  for (const [id, quantity] of JSON.parse(localStorage.getItem('story-house-bag') || '[]')) {
    if (products.some(product => product.id === id) && Number.isInteger(quantity) && quantity > 0 && quantity <= 99) {
      bag.set(id, quantity);
    }
  }
} catch {}

function changeBag(product, quantity) {
  if (quantity > 0) bag.set(product.id, Math.min(99, quantity));
  else bag.delete(product.id);
  try { localStorage.setItem('story-house-bag', JSON.stringify([...bag])); } catch {}
}

function action(label, className, onClick) {
  const button = element('button', className, label);
  button.type = 'button';
  button.addEventListener('click', onClick);
  return button;
}

function showBag(trigger) {
  const panel = element('div', 'bag-panel');
  if (!bag.size) {
    panel.append(element('p', '', 'Your bag is empty.'), action('Continue shopping', 'button button-primary', () => {
      viewer.close();
      document.querySelector('#shop').scrollIntoView();
    }));
  } else {
    for (const [id, quantity] of bag) {
      const product = products.find(item => item.id === id);
      const row = element('div', 'bag-row');
      const copy = element('div');
      copy.append(element('strong', '', product.name), element('p', 'product-note', priceLabel));
      const controls = element('div', 'bag-controls');
      const decrease = action('−', 'icon-button', () => adjust(-1));
      const increase = action('+', 'icon-button', () => adjust(1));
      decrease.setAttribute('aria-label', `Decrease ${product.name} quantity`);
      increase.setAttribute('aria-label', `Increase ${product.name} quantity`);
      increase.disabled = quantity === 99;
      const count = element('span', '', quantity);
      controls.append(decrease, count, increase);
      row.append(productPhoto(id, ''), copy, controls);
      panel.append(row);
      function adjust(delta) {
        changeBag(product, quantity + delta);
        showBag(trigger);
        const rows = [...viewerBody.querySelectorAll('.bag-row')];
        rows.find(item => item.querySelector('strong').textContent === product.name)
          ?.querySelector(delta < 0 ? 'button:first-child' : 'button:last-child')?.focus();
      }
    }
    panel.append(element('p', '', 'Save this list for a price enquiry. Payments and order submission are unavailable here.'));
    panel.append(action('Download enquiry', 'button button-primary', downloadEnquiry));
  }
  openViewer('Your bag', panel, trigger);
}

function downloadEnquiry() {
  const lines = [...bag].map(([id, quantity]) => {
    const product = products.find(item => item.id === id);
    return `${quantity} × ${product.name}`;
  });
  const url = URL.createObjectURL(new Blob(
    [`The Story House — Fragrance Enquiry\n\n${lines.join('\n')}\n`],
    {type: 'text/plain;charset=utf-8'},
  ));
  const link = element('a');
  link.href = url;
  link.download = 'The-Story-House-Enquiry.txt';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function showProduct(product, trigger) {
  const panel = element('div', 'product-detail');
  const gallery = element('div', 'product-gallery');
  const main = productPhoto(product.id, product.name);
  const views = element('div', 'product-views');
  [false, true].forEach(alternate => {
    const thumbnail = action('', 'product-view', () => {
      main.src = fragranceImage(product.id, alternate);
      views.querySelectorAll('button').forEach(button => button.setAttribute('aria-pressed', String(button === thumbnail)));
    });
    thumbnail.setAttribute('aria-label', alternate ? 'Show campaign photo' : 'Show product photo');
    thumbnail.setAttribute('aria-pressed', String(!alternate));
    thumbnail.append(productPhoto(product.id, '', alternate));
    views.append(thumbnail);
  });
  gallery.append(main, views);
  const info = element('div', 'product-information');
  info.append(element('p', 'eyebrow', product.category), element('p', '', product.description), element('p', 'product-note', priceLabel));
  const form = element('form', 'purchase-form');
  const label = element('label', '', 'Quantity');
  const quantity = element('input');
  label.htmlFor = quantity.id = 'product-quantity';
  quantity.type = 'number';
  quantity.min = quantity.value = 1;
  quantity.max = 99;
  quantity.required = true;
  const add = element('button', 'button button-primary', 'Add to bag');
  const confirmation = element('p', 'product-note');
  confirmation.setAttribute('role', 'status');
  form.append(label, quantity, add);
  form.addEventListener('submit', event => {
    event.preventDefault();
    changeBag(product, (bag.get(product.id) || 0) + quantity.valueAsNumber);
    confirmation.textContent = `${product.name} · ${bag.get(product.id)} in your bag.`;
  });
  info.append(form, confirmation, action('View bag', 'button button-outline', () => showBag(trigger)));
  const related = element('div', 'related-products');
  related.append(element('h3', '', 'You may also like'));
  const recommendations = products.filter(item => item.id !== product.id);
  recommendations.sort((a, b) => Number(b.category === product.category) - Number(a.category === product.category));
  for (const recommendation of recommendations.slice(0, 3)) {
    related.append(action(recommendation.name, 'button button-outline', () => showProduct(recommendation, trigger)));
  }
  panel.append(gallery, info, related);
  openViewer(product.name, panel, trigger);
}

document.querySelector('#hero-product').addEventListener('click', event => showProduct(products.find(product => product.id === 'midnight'), event.currentTarget));

document.querySelector('[data-view-fragrance]').addEventListener('click', event => {
  const trigger = event.currentTarget;
  const product = products.find(item => item.id === trigger.dataset.viewFragrance);
  if (product) showProduct(product, trigger);
});

function productCard(product, originalTrigger = null) {
  const card = element('article', 'product-card');
  const trigger = element('button', 'product-trigger');
  trigger.type = 'button';
  if (originalTrigger) {
    trigger.tabIndex = -1;
    trigger.addEventListener('mousedown', event => event.preventDefault());
  }
  const photo = element('span', 'product-photo');
  const alternate = productPhoto(product.id, '', true);
  alternate.className = 'photo-alternate';
  photo.append(productPhoto(product.id, ''), alternate, element('span', 'product-badge', product.category));
  const label = element('span', 'product-label');
  label.append(element('strong', '', product.name), element('span', 'product-note', 'Price on request'));
  trigger.append(photo, label);
  trigger.addEventListener('click', () => showProduct(product, originalTrigger ?? trigger));
  card.append(trigger);
  return card;
}

function animatedRows(products, columns, rowsPerPage) {
  const rows = [];
  const rowCount = Math.min(rowsPerPage, Math.ceil(products.length / columns));
  for (let index = 0; index < rowCount; index += 1) {
    const start = Math.ceil(index * products.length / rowCount);
    const end = Math.ceil((index + 1) * products.length / rowCount);
    const items = products.slice(start, end);
    const row = element('div', 'catalogue-row');
    row.style.setProperty('--items', items.length);
    const track = element('div', 'catalogue-track');
    const group = element('div', 'catalogue-group');
    const cards = items.map(product => productCard(product));
    group.append(...cards);
    track.append(group);
    if (items.length > 1 && products.length >= columns) {
      row.classList.add('is-looping');
      const copies = Math.ceil(columns / items.length);
      for (let copyIndex = 0; copyIndex < copies; copyIndex += 1) {
        const copy = element('div', 'catalogue-group catalogue-copy');
        copy.setAttribute('aria-hidden', 'true');
        copy.append(...items.map((product, cardIndex) => productCard(product, cards[cardIndex].firstElementChild)));
        track.append(copy);
      }
    }
    row.append(track);
    rows.push(row);
  }
  return rows;
}

function paginatedGrid(grid, pager, status, motionToggle) {
  const rowsPerPage = motionToggle ? 3 : 2;
  let items = [];
  let page = 0;
  let pageSize = 0;
  const previous = element('button', 'button button-outline', 'Previous');
  const more = element('button', 'button button-primary', 'See more');
  previous.type = more.type = 'button';
  previous.setAttribute('aria-controls', grid.id);
  more.setAttribute('aria-controls', grid.id);
  pager.append(previous, more);
  motionToggle?.addEventListener('click', () => {
    const paused = grid.classList.toggle('motion-paused');
    motionToggle.textContent = paused ? 'Play animation' : 'Pause animation';
  });

  function layoutSize() {
    return Number(getComputedStyle(grid).getPropertyValue('--columns')) * rowsPerPage;
  }

  function render(moveFocus = false) {
    const start = page * pageSize;
    const shown = items.slice(start, start + pageSize);
    const columns = pageSize / rowsPerPage;
    const cards = motionToggle
      ? animatedRows(shown, columns, rowsPerPage)
      : shown.map(product => productCard(product));
    grid.replaceChildren(...(cards.length ? cards : [
      element('p', 'catalogue-empty', 'No fragrances in this collection.'),
    ]));
    if (motionToggle) motionToggle.hidden = !cards.some(row => row.classList.contains('is-looping'));
    previous.hidden = page === 0;
    more.hidden = start + shown.length >= items.length;
    pager.hidden = previous.hidden && more.hidden;
    if (status) status.textContent = items.length ? `${start + 1}–${start + shown.length} of ${items.length} fragrances` : 'No products available yet.';
    if (moveFocus) grid.querySelector('button')?.focus();
  }

  previous.addEventListener('click', () => {
    page -= 1;
    render(true);
  });
  more.addEventListener('click', () => {
    page += 1;
    render(true);
  });

  new ResizeObserver(() => {
    const nextSize = layoutSize();
    if (nextSize === pageSize) return;
    page = Math.floor(page * pageSize / nextSize);
    pageSize = nextSize;
    render();
  }).observe(grid);

  return selection => {
    items = selection;
    page = 0;
    pageSize = layoutSize();
    render();
  };
}

const showFeatured = paginatedGrid(
  document.querySelector('#featured-grid'), document.querySelector('#featured-pager'),
);
showFeatured(products.filter(product => product.featured));

const showCatalogue = paginatedGrid(
  document.querySelector('#product-grid'), document.querySelector('#product-pager'),
  document.querySelector('#product-count'), document.querySelector('#catalogue-motion'),
);
const filters = document.querySelector('#category-filters');
const categoryTiles = document.querySelector('#category-tiles');
const categoryNames = fragranceFamilies;
const categories = categoryNames.map(name => [name, products.find(product => product.category === name)?.id]);

function showCategory(category = '') {
  for (const button of [...filters.children, ...categoryTiles.children]) {
    button.setAttribute('aria-pressed', String(button.dataset.category === category));
  }
  showCatalogue(category ? products.filter(product => product.category === category) : products);
}

for (const category of ['', ...categories.map(([name]) => name)]) {
  const button = element('button', 'filter', category || 'All');
  button.type = 'button';
  button.dataset.category = category;
  button.addEventListener('click', () => showCategory(category));
  filters.append(button);
}

for (const [category, cover] of categories) {
  const button = element('button', 'category-tile');
  const frame = element('span', 'category-frame');
  button.type = 'button';
  button.dataset.category = category;
  if (cover) frame.append(productPhoto(cover, '', true));
  else frame.classList.add('category-frame--swatch');
  button.append(frame, element('span', 'category-name', category));
  button.addEventListener('click', () => {
    showCategory(category);
    [...filters.children].find(filter => filter.dataset.category === category)?.focus();
  });
  categoryTiles.append(button);
}

for (const link of document.querySelectorAll('[data-show-all]')) {
  link.addEventListener('click', () => showCategory());
}
showCategory();

const arrivalsRail = document.querySelector('#arrivals-rail');
arrivalsRail.append(...(products.length ? products.map(product => productCard(product)) : [
  element('p', 'catalogue-empty', 'New arrivals are coming soon.'),
]));
const rail = document.querySelector('#social-rail');
const instagramPosts = [
  ['p', 'Dgw_2LFCdRd', 'Midnight'],
  ['p', 'Dgr2Ls2CdQ2', 'Fleur'],
  ['p', 'DgmsoZ2CQYz', 'Vanilla Twilight'],
  ['p', 'DghjFknCQxF', 'Layali'],
  ['p', 'DgcZaURiap8', 'Legacy'],
  ['p', 'DgalCaMsYKk', 'UAE National Day'],
  ['p', 'DgZ7gebiY3o', 'Majlis'],
  ['reel', 'DgFCaAIocvw', 'Fragrance reel by lipsnackings'],
];
for (const [kind, id, title] of instagramPosts) {
  const card = element('article', 'social-card');
  const link = element('a', 'social-post');
  link.href = `https://www.instagram.com/${kind}/${id}/`;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  const visual = element('span', 'social-cover');
  const cover = element('img');
  cover.src = `assets/instagram/${id}.webp`;
  cover.alt = '';
  cover.loading = 'lazy';
  cover.decoding = 'async';
  visual.append(cover);
  if (kind === 'reel') {
    const play = element('span', 'play-icon', '▶');
    play.setAttribute('aria-hidden', 'true');
    visual.append(play);
  }
  const caption = element('span', 'social-caption');
  caption.append(element('strong', '', title), element('span', 'social-platform', 'Open on Instagram'));
  link.append(visual, caption);
  card.append(link);
  rail.append(card);
}

function connectCarousel(track, previous, next) {
  function updateControls() {
    previous.disabled = track.scrollLeft < 2;
    next.disabled = track.scrollWidth - track.clientWidth - track.scrollLeft < 2;
  }
  function scroll(direction) {
    const first = track.firstElementChild;
    if (!first?.nextElementSibling) return;
    const step = first.nextElementSibling.offsetLeft - first.offsetLeft;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    track.scrollBy({ left: direction * step, behavior: reducedMotion ? 'instant' : 'smooth' });
  }
  previous.addEventListener('click', () => scroll(-1));
  next.addEventListener('click', () => scroll(1));
  track.addEventListener('scroll', updateControls, { passive: true });
  new ResizeObserver(updateControls).observe(track);
  updateControls();
}

connectCarousel(
  rail,
  document.querySelector('[aria-label="Previous Instagram post"]'),
  document.querySelector('[aria-label="Next Instagram post"]'),
);
connectCarousel(
  arrivalsRail,
  document.querySelector('[aria-label="Previous new arrivals"]'),
  document.querySelector('[aria-label="Next new arrivals"]'),
);
