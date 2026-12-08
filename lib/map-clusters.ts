export type ScreenPoint = {
  key: string;
  x: number;
  y: number;
};

export type ScreenCluster = {
  keys: string[];
  x: number;
  y: number;
};

// Groups map pins that would overlap on screen. Greedy and order-stable:
// each ungrouped pin starts a group and pulls in every ungrouped pin within
// `radius` pixels of it. `keepKey` (the selected pin) always stays alone so
// it is never hidden inside a group. Returns every pin, single pins included.
export function clusterScreenPoints(
  points: ScreenPoint[],
  radius: number,
  keepKey: string | null = null
): ScreenCluster[] {
  const used = new Set<string>();
  const clusters: ScreenCluster[] = [];
  const radiusSquared = radius * radius;

  for (const seed of points) {
    if (used.has(seed.key)) {
      continue;
    }

    used.add(seed.key);
    const members = [seed];

    if (seed.key !== keepKey && radius > 0) {
      for (const other of points) {
        if (used.has(other.key) || other.key === keepKey) {
          continue;
        }

        const dx = other.x - seed.x;
        const dy = other.y - seed.y;

        if (dx * dx + dy * dy <= radiusSquared) {
          used.add(other.key);
          members.push(other);
        }
      }
    }

    clusters.push({
      keys: members.map((member) => member.key),
      x: members.reduce((sum, member) => sum + member.x, 0) / members.length,
      y: members.reduce((sum, member) => sum + member.y, 0) / members.length
    });
  }

  return clusters;
}
