import { SYNTH, LOOPS, render } from './synth.js';
// Short sounds first: pats and presses matter before the birdsong does.
for (const k of Object.keys(SYNTH).sort((a, b) => LOOPS.has(a) - LOOPS.has(b))) { const d = render(k); postMessage({ k, d }, [d.buffer]); }
postMessage({ done: 1 });
