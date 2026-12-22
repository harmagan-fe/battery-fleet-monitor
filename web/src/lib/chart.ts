export interface ChartPoint {
  time: number;
  value: number;
}

export type Scale = (value: number) => number;

/** Maps a data range to a pixel range. Values outside the data range stick to the edge. */
export function linearScale([min, max]: [number, number], [start, end]: [number, number]): Scale {
  return (value) => {
    const share = (Math.min(max, Math.max(min, value)) - min) / (max - min);
    return start + share * (end - start);
  };
}

/** Builds an SVG path and leaves a gap where data is missing, instead of inventing a line. */
export function linePath(points: ChartPoint[], x: Scale, y: Scale, maxGapMs: number): string {
  return points
    .map((point, index) => {
      const previous = points[index - 1];
      const startsSegment = !previous || point.time - previous.time > maxGapMs;
      return `${startsSegment ? 'M' : 'L'}${x(point.time).toFixed(1)} ${y(point.value).toFixed(1)}`;
    })
    .join('');
}

export function nearestPoint(points: ChartPoint[], time: number): ChartPoint | undefined {
  let nearest = points[0];
  for (const point of points) {
    if (nearest && Math.abs(point.time - time) < Math.abs(nearest.time - time)) nearest = point;
  }
  return nearest;
}

export function evenTicks([min, max]: [number, number], count: number): number[] {
  return Array.from({ length: count }, (_, index) => min + ((max - min) * index) / (count - 1));
}
