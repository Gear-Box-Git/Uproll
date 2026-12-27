// Flat two-tone cel shading: a lit tone and one shade tone, never anything between.
import * as THREE from 'three';

const ramp = new Uint8Array(32 * 4); for (let i = 0; i < 32; i++) { const v = i < 20 ? 0 : 255; ramp.set([v, v, v, 255], i * 4); }
export const gradientMap = new THREE.DataTexture(ramp, 32, 1); gradientMap.minFilter = gradientMap.magFilter = THREE.NearestFilter; gradientMap.needsUpdate = true;

// Cast shadows use the same two tones, so squeeze their soft edge down to a clean line.
THREE.ShaderChunk.lights_fragment_begin = THREE.ShaderChunk.lights_fragment_begin.replace(/getShadow\( directionalShadowMap.*(?= : 1\.0;)/, (m) => `smoothstep( 0.35, 0.65, ${m} )`);
// The filtered lookup gives smooth curves instead of a comb of little steps.
THREE.ShaderChunk.shadowmap_pars_fragment = THREE.ShaderChunk.shadowmap_pars_fragment.replace('#if defined( SHADOWMAP_TYPE_PCF )', '#if defined( SHADOWMAP_TYPE_NONE )').replace('#elif defined( SHADOWMAP_TYPE_PCF_SOFT )', '#elif defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_PCF_SOFT )');
export const toon = (o = {}) => new THREE.MeshToonMaterial({ gradientMap, vertexColors: true, ...o });
/** Everything built with vertex colours can share this one material. */
export const shared = toon();
export const sharedDouble = toon({ side: THREE.DoubleSide });
export const flat = (color, o = {}) => new THREE.MeshBasicMaterial({ color, ...o });

export const C = {
  navy: '#1f1e48', navyL: '#312f63', brown: '#7a4430', brownD: '#5e3329', deck: '#dba163', deckD: '#c98f55', cream: '#f7ead0', teal: '#3b8d86', red: '#b5402f', redL: '#d5503a', orange: '#e99f38', sand: '#efd7a2', saffron: '#fab22e', yellow: '#ffd74e',
  purple: '#6a3fd0', purpleL: '#8f66f0', purpleD: '#4b2b9e', lilac: '#e6defa', white: '#f6f4ff', mast: '#36306b', iron: '#5b6592', ironD: '#4a527c', kettle: '#fb7638', kettleD: '#e0602a',
  pink: '#f2789c', mint: '#8fe0c4', mintD: '#4cb596', rose: '#d44f7a', fog: '#c3ccdc', fogL: '#dbe2ee', fogD: '#8d98b3', crust: '#d58a3c', crustD: '#a9622b', dough: '#f6dca8', gold: '#e8b441', black: '#221d3f', ivory: '#ffffff', bone: '#d3cba9', wine: '#a22f35', skin1: '#a86a4c', skin2: '#e8b28a', skin3: '#744433', green: '#5cb948', greenD: '#4a9c42', rock: '#c09560', sandy: '#e3cb94', stone: '#f2dcb8',
};
/** Plank colours by where they came from. "own" is her neat first coat, one colour to a row. "odd" is harbour timber, used for repairs. */
export const PLANKS = {
  own: ['#a83a2b', '#b5402f', '#a83a2b', '#b5402f', '#a83a2b', '#b5402f', '#e99f38', '#b5402f'], odd: ['#efd7a2', '#3b8d86', '#e99f38', '#8a4b35', '#d9b27a', '#4f7fa8'],
  snipe: ['#f6f4ff', '#e2daf8', '#a58cf0'], kettle: ['#5b6592', '#6f7aa8', '#4a527c'], comb: ['#f2789c', '#8fe0c4', '#f7a3bb'],
  hush: ['#c3ccdc', '#dbe2ee', '#a7b2c9'], bakery: ['#f6dca8', '#d58a3c', '#ffe9c2'], nocturne: ['#221d3f', '#eceae6', '#37315f'],
};
