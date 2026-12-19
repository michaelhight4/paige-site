import { mountSpaceBackground } from './space-bg.js';

const cards = [
  { src: 'assets/card_1_roofs.png', alt: 'Why Water Works roof cleaning info card' },
  { src: 'assets/card_2_slabs.png', alt: 'Slabs, driveways, and walkways info card' },
  { src: 'assets/card_3_buildings.png', alt: 'Homes and exterior buildings info card' },
  { src: 'assets/card_4_business_cta.png', alt: 'Commercial storefront cleaning info card' },
  { src: 'assets/card_5_pricing_comparison.png', alt: 'Whole-home package pricing comparison info card' },
];

const previews = {
  roofs: { title: 'Roof Soft Wash', copy: 'Algae, insurance risk, and heat-soaking shingles. Soft wash chemistry, never 2900 PSI on the roof.', jump: '#roofs' },
  slabs: { title: 'Slabs & Driveways', copy: 'Slick wet concrete, rust, oil, and weeds in the joints. Cleaning is built for greasy, slippery pads.', jump: '#slabs' },
  buildings: { title: 'Homes & Buildings', copy: 'Services Starting At: $125 – $250. Starting range per service. Upper end covers chemical soft-soak cleaning + follow-up pressure wash.', jump: '#buildings' },
  business: { title: 'Commercial Storefronts', copy: 'A clean slab and storefront helps people notice the building again. Call or text 228-383-7645.', jump: '#business' },
};

mountSpaceBackground(document.getElementById('space-bg'));

const track = document.getElementById('card-track');
const lightbox = document.getElementById('card-lightbox');
const lightboxImg = document.getElementById('lightbox-img');
let cardIndex = 0;

function showCard(i) {
  cardIndex = (i + cards.length) % cards.length;
  if (track) track.style.transform = `translateX(-${cardIndex * 100}%)`;
  document.querySelectorAll('[data-card-dot]').forEach((d, n) => d.setAttribute('aria-current', String(n === cardIndex)));
}

document.getElementById('card-prev')?.addEventListener('click', () => showCard(cardIndex - 1));
document.getElementById('card-next')?.addEventListener('click', () => showCard(cardIndex + 1));
document.querySelectorAll('[data-card-dot]').forEach((d) => d.addEventListener('click', () => showCard(Number(d.dataset.cardDot))));
document.querySelectorAll('[data-zoom]').forEach((img) => {
  img.addEventListener('click', () => {
    lightboxImg.src = img.src;
    lightboxImg.alt = img.alt;
    lightbox.showModal();
  });
});
document.getElementById('lightbox-close')?.addEventListener('click', () => lightbox.close());

let startX = 0;
track?.addEventListener('pointerdown', (e) => { startX = e.clientX; });
track?.addEventListener('pointerup', (e) => {
  const dx = e.clientX - startX;
  if (dx > 40) showCard(cardIndex - 1);
  if (dx < -40) showCard(cardIndex + 1);
});

const preview = document.getElementById('service-preview');
document.querySelectorAll('[data-service]').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('[data-service]').forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
    const info = previews[btn.dataset.service];
    if (preview && info) preview.innerHTML = `<b>${info.title}</b><p>${info.copy}</p><a href="${info.jump}">Jump to this service</a>`;
    document.getElementById(btn.dataset.service)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
});

const gamePanel = document.getElementById('game-panel');
const gameCanvas = document.getElementById('game-canvas');
const gameHud = document.getElementById('game-hud');
let game = null;
document.getElementById('game-toggle')?.addEventListener('click', async () => {
  const open = gamePanel.hidden;
  gamePanel.hidden = !open;
  document.getElementById('game-toggle').setAttribute('aria-expanded', String(open));
  if (open && !game) {
    const mod = await import('./game/asteroidCanvasRenderer.js');
    game = await mod.mountAsteroidGame(gameCanvas, gameHud);
  }
});
document.getElementById('game-restart')?.addEventListener('click', () => game?.restart());
showCard(0);
