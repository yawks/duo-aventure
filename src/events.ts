import type { AttackRequest } from './motion';
export type { AttackDirection, AttackMotion, AttackRequest } from './motion';
export type AttackResult = { accepted: boolean; reason: 'accepted' | 'cooldown' | 'finished' | 'not-ready' };
export const controls = new EventTarget();
export function attack(motion?: AttackRequest) {
  let result: AttackResult | undefined;
  const receive = (event: Event) => { result = (event as CustomEvent<AttackResult>).detail; };
  controls.addEventListener('attack-result', receive);
  controls.dispatchEvent(new CustomEvent('attack', { detail: motion }));
  controls.removeEventListener('attack-result', receive);
  return result;
}
