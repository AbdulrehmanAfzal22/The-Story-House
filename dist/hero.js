import {gsap} from './assets/hero-3d/gsap.js';
import {ScrollTrigger} from './assets/hero-3d/ScrollTrigger.js';
import {loadRecordedHero} from './assets/hero-3d/recorded.js';

const hero = document.querySelector('.hero');
const stage = hero.querySelector('.hero-stage');
const canvas = hero.querySelector('.hero-film');
const artwork = hero.querySelector('.hero-product');
const words = hero.querySelector('.hero-words');
const title = words.querySelector('h1 span');
const emphasis = hero.querySelector('h1 em');
const description = hero.querySelector('.hero-description');
const chapters = [
  [0, 'Meet', 'Midnight.', 'An evening fragrance for the hours after dark.'],
  [0.25, 'Under the', 'gold cap.', 'Gently lift the ribbed cap to reveal the atomizer.'],
  [0.45, 'A veil of', 'fragrance.', 'One press sends a fine veil of Midnight into the air.'],
  [0.68, 'Until next', 'time.', 'The cap settles back into place, ready for another evening.'],
  [0.85, 'Find your', 'fragrance.', 'Explore six perfumes, from bright citrus to warm woods.'],
];

function showChapter(index) {
  const [, heading, highlight, copy] = chapters[index];
  title.textContent = heading;
  emphasis.textContent = highlight;
  description.textContent = copy;
  hero.dataset.chapter = index;
}

function revealHomepage() {
  window.dispatchEvent(new Event('midnight-ready'));
}

gsap.registerPlugin(ScrollTrigger);
gsap.matchMedia().add('(prefers-reduced-motion: no-preference)', () => {
  let disposed = false;
  let stop;

  let repaint = () => {};
  loadRecordedHero(canvas, () => repaint()).then(film => {
    if (disposed || document.documentElement.hasAttribute('data-intro-expired')) {
      film.dispose();
      return;
    }
    let frameRequest = 0;
    let timeline;
    let previousPhase = -1;
    let copyMotion;

    function paint() {
      frameRequest = 0;
      const progress = timeline?.progress() ?? 0;
      film.draw(progress, canvas.width, canvas.height);
      const chapter = chapters.findLastIndex(([start]) => progress >= start);
      if (chapter !== previousPhase) {
        showChapter(chapter);
        if (previousPhase !== -1 && typeof words.animate === 'function') {
          copyMotion?.cancel();
          copyMotion = words.animate(
            [{ opacity: 0.45, transform: 'translateY(9px)' }, { opacity: 1, transform: 'translateY(0)' }],
            { duration: 290, easing: 'cubic-bezier(.2,.72,.25,1)' },
          );
        }
        previousPhase = chapter;
      }
    }

    function queuePaint() {
      if (!frameRequest) frameRequest = requestAnimationFrame(paint);
    }

    repaint = queuePaint;

    function resize() {
      const {clientWidth, clientHeight} = artwork;
      const height = Math.min(clientHeight, clientWidth * 1.25);
      if (!height) return;
      const width = height * 0.8;
      const ratio = Math.min(devicePixelRatio, film.frameHeight / height);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      const pixelWidth = Math.round(width * ratio);
      const pixelHeight = Math.round(height * ratio);
      if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
        canvas.width = pixelWidth;
        canvas.height = pixelHeight;
      }
      queuePaint();
    }

    canvas.hidden = false;
    hero.classList.add('hero-is-3d');
    timeline = gsap.timeline({
      scrollTrigger: {
        trigger: hero,
        pin: stage,
        start: 'top top',
        end: () => '+=' + Math.round(stage.clientHeight * 3.7),
        scrub: 0.16,
        anticipatePin: 1,
        refreshPriority: 1,
        invalidateOnRefresh: true,
      },
      onUpdate: queuePaint,
    });
    timeline.to({progress: 0}, {progress: 1, duration: 1, ease: 'none'});

    const observer = new ResizeObserver(resize);
    observer.observe(artwork);
    resize();
    ScrollTrigger.sort();
    ScrollTrigger.refresh();
    cancelAnimationFrame(frameRequest);
    paint();
    revealHomepage();

    stop = () => {
      repaint = () => {};
      film.dispose();
      timeline.scrollTrigger.kill();
      timeline.kill();
      observer.disconnect();
      cancelAnimationFrame(frameRequest);
      copyMotion?.cancel();
      canvas.hidden = true;
      hero.classList.remove('hero-is-3d');
      showChapter(0);
    };
  }).catch(error => {
    revealHomepage();
    console.warn('Midnight film could not load:', error);
  });

  return () => {
    disposed = true;
    stop?.();
    revealHomepage();
  };
});
