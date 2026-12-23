// Serves the soundboard so a person can hear every V2 sound. Run: node tools/v2_audio_fx/listen.mjs, open the printed address, Ctrl+C to stop.
import { serve } from './browser.mjs';
console.log('Soundboard: ' + (await serve()).url + '/kilumen-v2/tools/v2_audio_fx/soundboard.html');
