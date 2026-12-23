// Kilumen V2 audio render worker: keeps all synthesis off the main thread, so 60 fps never drops while sounds are made.
import { renderJob } from './render.js?v=v0.2.115-alpha';
self.onmessage = ({ data }) => {
  let stems = null, error = null;
  try { stems = renderJob(data.job); } catch (e) { error = String(e?.message || e); }
  self.postMessage({ n: data.n, stems, error }, stems ? Object.values(stems).flatMap((s) => [s.L.buffer, s.R.buffer]) : []);
};
