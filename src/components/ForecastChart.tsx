import { useState } from 'react';
import type { ForecastPoint } from '../data/nhsDemo';

interface Props {
  points: ForecastPoint[];
  metric: 'temperature' | 'humidity';
  uncertaintyC: number;
}

export default function ForecastChart({ points, metric, uncertaintyC }: Props) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 380;
  const H = 188;
  const left = 34;
  const right = 14;
  const top = 16;
  const bottom = 28;
  const plotW = W - left - right;
  const plotH = H - top - bottom;
  const min = metric === 'temperature' ? 15 : 30;
  const max = metric === 'temperature' ? 42 : 100;
  const x = (i: number) => left + (i / Math.max(1, points.length - 1)) * plotW;
  const y = (v: number) => top + (1 - (v - min) / (max - min)) * plotH;
  const indoor = metric === 'temperature' ? points.map((p) => p.indoorTemp) : points.map((p) => p.indoorRh);
  const outdoor = metric === 'temperature' ? points.map((p) => p.outdoorTemp) : points.map((p) => p.outdoorRh);
  const threshold = metric === 'temperature' ? points[0]?.tempThreshold ?? 28 : points[0]?.rhThreshold ?? 65;
  const poly = (arr: number[]) => arr.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const bandTop = indoor.map((v, i) => `${x(i).toFixed(1)},${y(Math.min(max, v + uncertaintyC)).toFixed(1)}`).join(' ');
  const bandBottom = [...indoor].reverse().map((v, revI) => {
    const i = indoor.length - 1 - revI;
    return `${x(i).toFixed(1)},${y(Math.max(min, v - uncertaintyC)).toFixed(1)}`;
  }).join(' ');
  const idx = hover === null ? points.length - 1 : Math.min(points.length - 1, hover);
  const point = points[idx];

  return (
    <div className="forecast-chart">
      <div className="forecast-chart__meta">
        <span><i className="legend-line legend-line--indoor" /> Indoor model</span>
        <span><i className="legend-line legend-line--outdoor" /> Outdoor weather</span>
        <span><i className="legend-line legend-line--threshold" /> Trigger {threshold}{metric === 'temperature' ? '°C' : '% RH'}</span>
      </div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={metric === 'temperature' ? 'Modelled indoor and outdoor temperature forecast' : 'Modelled indoor and outdoor relative humidity forecast'}
        onMouseLeave={() => setHover(null)}
        onMouseMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const rel = ((e.clientX - rect.left) / rect.width) * W;
          const i = Math.round(((rel - left) / plotW) * (points.length - 1));
          setHover(Math.max(0, Math.min(points.length - 1, i)));
        }}
      >
        {[min, (min + max) / 2, max].map((tick) => (
          <g key={tick}>
            <line x1={left} x2={W - right} y1={y(tick)} y2={y(tick)} stroke="#294042" strokeWidth="1" />
            <text x={left - 6} y={y(tick) + 4} textAnchor="end" fontSize="10" fill="#91aba6">{tick}</text>
          </g>
        ))}
        {metric === 'temperature' && (
          <polygon points={`${bandTop} ${bandBottom}`} fill="#58c9b9" opacity="0.12" />
        )}
        <line x1={left} x2={W - right} y1={y(threshold)} y2={y(threshold)} stroke="#f4a340" strokeDasharray="5 4" strokeWidth="1.4" />
        <polyline points={poly(outdoor)} fill="none" stroke="#7c9692" strokeWidth="1.4" strokeDasharray="3 3" />
        <polyline points={poly(indoor)} fill="none" stroke="#ff846d" strokeWidth="2.4" />
        {[0, Math.round((points.length - 1) / 3), Math.round(((points.length - 1) * 2) / 3), points.length - 1].map((i) => (
          <text key={i} x={x(i)} y={H - 8} textAnchor="middle" fontSize="10" fill="#91aba6">+{points[i].hour}h</text>
        ))}
        {hover !== null && point && (
          <g>
            <line x1={x(idx)} x2={x(idx)} y1={top} y2={H - bottom} stroke="#d7e8e3" strokeOpacity="0.45" />
            <circle cx={x(idx)} cy={y(indoor[idx])} r="4" fill="#ff846d" stroke="#0d191b" strokeWidth="2" />
          </g>
        )}
      </svg>
      {point && (
        <div className="forecast-chart__readout" aria-live="polite">
          <strong>+{point.hour}h</strong>
          <span>Indoor {point.indoorTemp.toFixed(1)}°C · {point.indoorRh.toFixed(0)}% RH</span>
          <span>Outdoor {point.outdoorTemp.toFixed(1)}°C · {point.outdoorRh.toFixed(0)}% RH</span>
        </div>
      )}
      <div className="forecast-chart__caption">Shaded band = illustrative {metric === 'temperature' ? `±${uncertaintyC.toFixed(1)}°C` : 'temperature-linked'} predictive interval; hover or tap along the trace to inspect.</div>
    </div>
  );
}
