import { describe, expect, it } from 'vitest';
import { evenTicks, linearScale, linePath, nearestPoint } from '../src/lib/chart';

const identity = (value: number) => value;

describe('chart helpers', () => {
  it('scales values and holds outliers at the edge', () => {
    const scale = linearScale([0, 100], [200, 0]);
    expect([0, 50, 100, 120].map(scale)).toEqual([200, 100, 0, 0]);
  });

  it('breaks the line where data is missing', () => {
    const points = [
      { time: 0, value: 1 },
      { time: 10, value: 2 },
      { time: 100, value: 3 },
    ];
    expect(linePath(points, identity, identity, 30)).toBe('M0.0 1.0L10.0 2.0M100.0 3.0');
  });

  it('finds the point closest to the pointer', () => {
    const points = [
      { time: 0, value: 1 },
      { time: 10, value: 2 },
    ];
    expect(nearestPoint(points, 6)?.value).toBe(2);
    expect(nearestPoint([], 6)).toBeUndefined();
  });

  it('spreads ticks evenly, including both ends', () => {
    expect(evenTicks([0, 100], 5)).toEqual([0, 25, 50, 75, 100]);
  });
});
