/**
 * Headless check of the castle verbs. Run with:
 *   npx --yes tsx src/game/castle.verify.ts
 */
import { verifyCastleRules } from './castle';

const err = verifyCastleRules();
if (err.length) {
  console.error('castle rules failed:');
  for (const e of err) console.error(' -', e);
  throw new Error('castle rules failed');
}
console.log('castle rules ok');
