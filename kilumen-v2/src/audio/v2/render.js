// Kilumen V2 audio: one render job -> stems. Shared by the worker and the main-thread fallback.
import { renderCue, renderBed } from './sfx_bank.js?v=v0.2.115-alpha';
import { renderBacking, renderSong } from './songs.js?v=v0.2.115-alpha';
/** job: { kind: 'cue' | 'bed' | 'song' | 'backing', id, v?, rate, seconds? } -> { [stem]: { L, R } } | null */
export function renderJob(j) {
  if (j.kind === 'cue') { const o = renderCue(j.id, j.v || 0, j.rate); return o && { main: o }; }
  if (j.kind === 'bed') { const o = renderBed(j.id, j.rate); return o && { main: o }; }
  if (j.kind === 'song') return renderSong(j.id, j.rate);
  if (j.kind === 'backing') return renderBacking(j.id, Math.round(j.seconds * j.rate), j.rate);
  return null;
}
