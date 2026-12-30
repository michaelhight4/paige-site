import { mountSpaceBackground } from './space-bg.js';

const previews = {
  roofs: { title: 'Roof Soft Wash', copy: 'Algae, insurance risk, and heat-soaking shingles. Soft wash chemistry, never 2900 PSI on the roof.', jump: '#roofs' },
  slabs: { title: 'Slabs & Driveways', copy: 'Slick wet concrete, rust, oil, and weeds in the joints. Cleaning is built for greasy, slippery pads.', jump: '#slabs' },
  buildings: { title: 'Homes & Buildings', copy: 'Services Starting At: $125 – $250. Starting range per service. Each service covers a different part of your home — we offer Slab Service, Roof Service, and Home Service for your exterior walls, and each one gets its own quote.', jump: '#buildings' },
  'trash-cans': { title: 'Trash Can Cleanouts', copy: 'We wash out the residue behind nasty odors, summer flies, and visits from raccoons. Starting at $30 plus travel. Call or text 228-383-7645 to book.', jump: '#trash-cans' },
  gutters: { title: 'Gutter Cleaning', copy: 'We clear clogs and buildup so water drains where it should go. Ask for a quote: call or text 228-383-7645.', jump: '#gutters' },
  business: { title: 'Commercial Storefronts', copy: 'A clean slab and storefront helps people notice the building again. Call or text 228-383-7645.', jump: '#business' },
};

mountSpaceBackground(document.getElementById('space-bg'));

document.getElementById('press-here')?.addEventListener('click', (ev) => {
  const target = document.getElementById('water-works-start') || document.getElementById('hero');
  if (!target) return;
  ev.preventDefault();
  target.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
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
