import {gsap} from './assets/hero-3d/gsap.js';
import {ScrollTrigger} from './assets/hero-3d/ScrollTrigger.js';

const showcase = document.querySelector('.fragrance-showcase');
const stage = showcase.querySelector('.showcase-stage');
const wheel = showcase.querySelector('.showcase-wheel');
const family = showcase.querySelector('.showcase-family');
const name = showcase.querySelector('.showcase-name');
const description = showcase.querySelector('.showcase-description');
const view = showcase.querySelector('.showcase-view');
const previous = showcase.querySelector('[data-wheel-step="-1"]');
const next = showcase.querySelector('[data-wheel-step="1"]');

const profiles = [
  ['midnight', 'An evening fragrance with a quiet presence. Choose Midnight when the occasion calls for something understated.'],
  ['sunlit-memories', 'A bright citrus fragrance for slow mornings, open windows and sunny afternoons.'],
  ['secret-garden', 'A floral fragrance with the feel of a garden in spring. An easy choice for daytime wear.'],
  ['legacy', 'Warm woods and spice give Legacy its character. Reach for it on cooler days or for dinner out.'],
  ['vanilla-twilight', 'A soft gourmand for anyone drawn to the warmth and sweetness of vanilla.'],
  ['velvet-nights', 'An evening fragrance for dinner, celebrations and nights you want to remember.'],
].map(([id, copy]) => ({...products.find(product => product.id === id), copy}));

const cards = profiles.map(profile => {
  const card = document.createElement('div');
  card.className = 'showcase-card';
  const image = document.createElement('img');
  image.src = fragranceImage(profile.id, true);
  image.alt = '';
  image.width = 800;
  image.height = 1000;
  image.decoding = 'async';
  card.append(image);
  wheel.append(card);
  return card;
});

const last = profiles.length - 1;
const angleStep = 2 * Math.PI / profiles.length;
let active = -1;
let scrollTrigger;
let position = 0;
let size = 0;

function render(value) {
  position = value;
  const width = size || wheel.clientWidth;
  const radius = Math.min(width * 0.39, 320);
  cards.forEach((card, index) => {
    const angle = (index - value) * angleStep;
    const depth = (1 + Math.cos(angle)) / 2;
    const offset = Math.sin(angle) * radius;
    card.style.transform = `translate3d(${offset}px, ${(1 - depth) * 14}px, 0) rotateY(${Math.sin(angle) * -28}deg) scale(${0.60 + depth * 0.40})`;
    card.style.opacity = 0.24 + depth * 0.76;
    card.style.zIndex = Math.round(depth * 100);
  });

  const index = Math.round(value);
  if (index === active) return;
  active = index;
  const profile = profiles[index];
  family.textContent = profile.category;
  name.textContent = profile.name;
  description.textContent = profile.copy;
  view.dataset.viewFragrance = profile.id;
  view.setAttribute('aria-label', `View ${profile.name}`);
  previous.setAttribute('aria-disabled', String(index === 0));
  next.setAttribute('aria-disabled', String(index === last));
}

function move(step) {
  const target = Math.max(0, Math.min(last, active + step));
  if (target === active) return;
  if (scrollTrigger) {
    scrollTrigger.scroll(scrollTrigger.start + (scrollTrigger.end - scrollTrigger.start) * target / last + (target === 0 ? 1 : 0));
    ScrollTrigger.update();
  } else {
    render(target);
  }
}

previous.addEventListener('click', () => move(-1));
next.addEventListener('click', () => move(1));
showcase.querySelector('.showcase-controls').hidden = false;
new ResizeObserver(() => {
  size = wheel.clientWidth;
  render(position);
}).observe(wheel);
render(0);

gsap.registerPlugin(ScrollTrigger);
gsap.matchMedia().add('(prefers-reduced-motion: no-preference) and (min-height: 34rem)', () => {
  const playhead = {value: 0};
  showcase.classList.add('showcase-scroll');
  const tween = gsap.to(playhead, {
    value: last,
    ease: 'none',
    onUpdate: () => render(playhead.value),
    scrollTrigger: {
      trigger: showcase,
      pin: stage,
      start: 'top top',
      end: () => '+=' + Math.round(stage.clientHeight * 2.65),
      scrub: 0.20,
      anticipatePin: 1,
      invalidateOnRefresh: true,
    },
  });
  scrollTrigger = tween.scrollTrigger;
  return () => {
    scrollTrigger = undefined;
    showcase.classList.remove('showcase-scroll');
    render(0);
  };
});
