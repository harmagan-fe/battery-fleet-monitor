import { useEffect, useRef, useState } from 'react';
import type { PointerEvent } from 'react';
import { evenTicks, linearScale, linePath, nearestPoint } from '../lib/chart';
import type { ChartPoint } from '../lib/chart';

const HEIGHT = 190;
const MARGIN = { top: 12, right: 12, bottom: 24, left: 40 };

interface LineChartProps {
  points: ChartPoint[];
  label: string;
  valueRange: [number, number];
  limits: { value: number; label: string }[];
  maxGapMs: number;
  formatValue: (value: number) => string;
  formatTime: (time: number) => string;
}

function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(480);

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setWidth(entry.contentRect.width);
    });
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, []);

  return { ref, width };
}

/** One series over time with dashed limit lines. Every value is also in the table below it. */
export function LineChart(props: LineChartProps) {
  const { points, valueRange, limits, formatValue, formatTime } = props;
  const { ref, width } = useWidth();
  const [hovered, setHovered] = useState<ChartPoint | null>(null);

  const first = points[0];
  const last = points.at(-1);
  if (!first || !last) return null;

  const plotRight = width - MARGIN.right;
  const plotBottom = HEIGHT - MARGIN.bottom;
  const timeRange: [number, number] = [first.time, Math.max(last.time, first.time + 1)];
  const x = linearScale(timeRange, [MARGIN.left, plotRight]);
  const y = linearScale(valueRange, [plotBottom, MARGIN.top]);
  const timeAt = linearScale([MARGIN.left, plotRight], timeRange);

  function handlePointerMove(event: PointerEvent<SVGSVGElement>) {
    const { left } = event.currentTarget.getBoundingClientRect();
    setHovered(nearestPoint(points, timeAt(event.clientX - left)) ?? null);
  }

  return (
    <div className="chart" ref={ref}>
      <svg
        role="img"
        aria-label={props.label}
        width={width}
        height={HEIGHT}
        onPointerMove={handlePointerMove}
        onPointerLeave={() => setHovered(null)}
      >
        {evenTicks(valueRange, 5).map((tick) => (
          <g key={tick}>
            <line
              className="chart__grid"
              x1={MARGIN.left}
              x2={plotRight}
              y1={y(tick)}
              y2={y(tick)}
            />
            <text
              className="chart__tick"
              x={MARGIN.left - 8}
              y={y(tick)}
              dy="0.32em"
              textAnchor="end"
            >
              {Number(tick.toFixed(1))}
            </text>
          </g>
        ))}
        {evenTicks(timeRange, width < 420 ? 3 : 5).map((tick, index, ticks) => (
          <text
            key={index}
            className="chart__tick"
            x={x(tick)}
            y={HEIGHT - 6}
            textAnchor={index === 0 ? 'start' : index === ticks.length - 1 ? 'end' : 'middle'}
          >
            {formatTime(tick)}
          </text>
        ))}
        {limits.map(({ label, value }) => (
          <line
            key={label}
            className="chart__limit"
            x1={MARGIN.left}
            x2={plotRight}
            y1={y(value)}
            y2={y(value)}
          />
        ))}
        <path className="chart__line" d={linePath(points, x, y, props.maxGapMs)} />
        {/* After the line, so their outline keeps them readable where the line passes. */}
        {limits.map(({ label, value }) => (
          <text key={label} className="chart__limit-label" x={MARGIN.left + 6} y={y(value) - 4}>
            {label}
          </text>
        ))}
        <circle className="chart__dot" cx={x(last.time)} cy={y(last.value)} r={4} />
        {hovered && (
          <>
            <line
              className="chart__crosshair"
              x1={x(hovered.time)}
              x2={x(hovered.time)}
              y1={MARGIN.top}
              y2={plotBottom}
            />
            <circle className="chart__dot" cx={x(hovered.time)} cy={y(hovered.value)} r={4} />
          </>
        )}
      </svg>
      {hovered && (
        <div
          className="chart__tooltip"
          style={{ left: Math.min(Math.max(x(hovered.time), 60), width - 60) }}
        >
          <strong>{formatValue(hovered.value)}</strong> {formatTime(hovered.time)}
        </div>
      )}
    </div>
  );
}
