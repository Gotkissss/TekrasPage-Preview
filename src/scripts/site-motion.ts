const root = document.documentElement;
const toggle = document.querySelector<HTMLButtonElement>('[data-motion-toggle]');
const systemPreference = matchMedia('(prefers-reduced-motion: reduce)');
let paused = false;

try {
  paused = sessionStorage.getItem('tekras-motion') === 'paused';
} catch {
  // The control also works when browser storage is unavailable.
}

const signal = document.querySelector<HTMLElement>('[data-signal]');
const art = signal?.querySelector<HTMLElement>('[data-signal-art]');
const stage = signal?.querySelector<HTMLElement>('.signal-stage');
const canvas = art?.querySelector<HTMLCanvasElement>('[data-particles]');
const ctx = canvas?.getContext('2d') ?? null;
const windows = document.querySelectorAll<HTMLElement>('[data-signal], [data-technology]');
let scrollStart = 0;
let scrollDistance = 1;
let size = 0;
let visible = false;
let frame = 0;
let elapsed = 0;
let lastFrame = 0;
let lastPaint = 0;

const particles = Array.from({ length: 128 }, (_, index) => ({
  angle: index * 2.39996,
  radius: 0.23 + ((index * 53) % 97) / 490,
  speed: 0.12 + ((index * 23) % 29) / 100,
  size: 0.65 + ((index * 13) % 11) / 7,
}));

function draw() {
  if (!ctx || size === 0) return;
  ctx.clearRect(0, 0, size, size);
  const center = size / 2;
  for (const particle of particles) {
    const angle = particle.angle + elapsed * particle.speed;
    const radius = particle.radius * size;
    const x = center + Math.cos(angle) * radius;
    const y = center + Math.sin(angle) * radius;
    const glow = 0.25 + 0.62 * Math.pow(Math.sin(angle * 1.7), 4);
    ctx.globalAlpha = glow;
    ctx.fillStyle = particle.size > 1.7 ? '#ffd6a8' : '#ff7c51';
    ctx.beginPath();
    ctx.arc(x, y, particle.size * Math.min(size / 560, 1.4), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function render(time: number) {
  frame = 0;
  if (!visible || paused || systemPreference.matches || document.hidden || !signal) return;

  if (lastFrame) elapsed += Math.min(time - lastFrame, 40) / 1000;
  lastFrame = time;
  if (time - lastPaint >= 29) {
    const progress = Math.min(1, Math.max(0, (scrollY - scrollStart) / scrollDistance));
    signal.style.setProperty('--signal-progress', progress.toFixed(3));
    draw();
    lastPaint = time;
  }
  frame = requestAnimationFrame(render);
}

function schedule() {
  if (!visible || paused || systemPreference.matches || document.hidden) {
    cancelAnimationFrame(frame);
    frame = 0;
    lastFrame = 0;
    return;
  }
  if (!frame) frame = requestAnimationFrame(render);
}

function measure() {
  if (!signal || !stage) return;
  const header = document.querySelector('[data-header]');
  scrollStart = signal.getBoundingClientRect().top + scrollY - (header?.clientHeight ?? 0);
  scrollDistance = Math.max(1, signal.clientHeight - stage.clientHeight, stage.clientHeight * 0.52);
  if (ctx && canvas && art) {
    size = Math.max(1, Math.min(900, art.clientWidth));
    const ratio = Math.min(devicePixelRatio, 1.6);
    canvas.width = canvas.height = Math.round(size * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    if (!systemPreference.matches) draw();
  }
}

function setPreference() {
  const reduced = systemPreference.matches;
  root.classList.toggle('motion-ready', !reduced);
  root.classList.toggle('motion-paused', paused || reduced);
  if (toggle) {
    toggle.hidden = reduced;
    toggle.setAttribute('aria-pressed', String(paused));
  }
  if (paused || reduced) {
    signal?.style.setProperty('--look-x', '0px');
    signal?.style.setProperty('--look-y', '0px');
  }
  if (reduced) signal?.style.setProperty('--signal-progress', '0');
  measure();
  schedule();
}

if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      entry.target.classList.toggle('motion-in-view', entry.isIntersecting);
      if (entry.target === signal) {
        visible = entry.isIntersecting;
        schedule();
      }
    }
  });
  windows.forEach((element) => observer.observe(element));
}
if (stage && signal) {
  stage.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse' || paused || systemPreference.matches) return;
    signal.style.setProperty('--look-x', `${(event.clientX / innerWidth - 0.5) * 48}px`);
    signal.style.setProperty('--look-y', `${(event.clientY / innerHeight - 0.5) * 46}px`);
  }, { passive: true });
  stage.addEventListener('pointerleave', () => {
    signal.style.setProperty('--look-x', '0px');
    signal.style.setProperty('--look-y', '0px');
  });
  if ('ResizeObserver' in window) {
    const resize = new ResizeObserver(measure);
    resize.observe(signal);
    resize.observe(stage);
  }
  window.addEventListener('resize', measure, { passive: true });
  document.addEventListener('visibilitychange', schedule);
}

toggle?.addEventListener('click', () => {
  paused = !paused;
  try {
    sessionStorage.setItem('tekras-motion', paused ? 'paused' : 'playing');
  } catch {
    // The in-page state is still applied.
  }
  setPreference();
});
systemPreference.addEventListener('change', setPreference);
setPreference();
