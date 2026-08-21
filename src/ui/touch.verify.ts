/**
 * Headless check of pinch / twist stepping. Run with:
 *   npx --yes tsx src/ui/touch.verify.ts
 */
import { angle, centroid, dist, pinchSteps, twistSteps } from './touch';

function fail(msg: string): never {
  throw new Error(msg);
}

if (dist({ x: 0, y: 0 }, { x: 3, y: 4 }) !== 5) fail('dist should be 3-4-5');

const mid = centroid({ x: 0, y: 0 }, { x: 10, y: 6 });
if (mid.x !== 5 || mid.y !== 3) fail('centroid should be the midpoint');

if (Math.abs(angle({ x: 0, y: 0 }, { x: 1, y: 0 })) > 1e-9) fail('angle along +x is 0');

if (pinchSteps(100, 100, 0) !== 0) fail('a still pinch is no zoom');
if (pinchSteps(100, 122, 0) !== 1) fail('1.22× is one zoom step out');
if (pinchSteps(100, 122, 1) !== 0) fail('an already-applied step must not fire again');
if (pinchSteps(100, 100 / 1.22, 0) !== -1) fail('1/1.22× is one zoom step in');
if (pinchSteps(4, 40, 0) !== 0) fail('a tiny start length is noise, not a pinch');

const step = Math.PI / 5;
if (twistSteps(0, step, 0) !== 1) fail('a fifth-turn is one rotate');
if (twistSteps(0, step, 1) !== 0) fail('an already-applied twist must not fire again');
if (twistSteps(0, -step, 0) !== -1) fail('the other way is one rotate back');
if (twistSteps(0, 0.2, 0) !== 0) fail('a small twist is still a pinch, not a rotate');

console.log('touch math ok');
