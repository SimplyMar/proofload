import type { AllowedComponent, Challenge } from '@proofload/challenge-schema';
import type { Architecture, Component } from '@proofload/domain';

/** Complexity points for one component. Points are a teaching device, not money. */
export function addCost(component: Component, allowed: AllowedComponent | undefined): number {
  if (!allowed) return 0;
  return Object.entries(allowed.cost.per).reduce((total, [param, points]) => {
    const value = component.params?.[param];
    return total + (typeof value === 'number' ? value * points : 0);
  }, allowed.cost.base);
}

export const designCost = (challenge: Challenge, design: Architecture): number =>
  design.nodes.reduce(
    (total, node) =>
      total +
      addCost(
        node,
        challenge.components.find((c) => c.kind === node.kind),
      ),
    0,
  );
