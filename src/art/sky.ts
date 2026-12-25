/** Farby oblohy od jasného leta (0) po začiatok polárnej noci (1). */
export function sky(dusk: number): [string, string, string] {
  const steps: [string, string, string][] = [
    ['#2f8fe0', '#7cc8f4', '#d9f1fb'],
    ['#3f78d2', '#9ab8f0', '#ffe3c2'],
    ['#4a4fb0', '#c07ac0', '#ffb27a'],
    ['#1f2766', '#51409a', '#e0708a'],
  ];
  const at = Math.min(2.999, Math.max(0, dusk) * 3);
  const i = Math.floor(at);
  const mix = (a: string, b: string) =>
    `#${[1, 3, 5]
      .map((k) => {
        const from = parseInt(a.slice(k, k + 2), 16);
        const to = parseInt(b.slice(k, k + 2), 16);
        return Math.round(from + (to - from) * (at - i))
          .toString(16)
          .padStart(2, '0');
      })
      .join('')}`;
  return [0, 1, 2].map((k) => mix(steps[i]![k]!, steps[i + 1]![k]!)) as [string, string, string];
}
