import type { ReactNode } from 'react';

export const formatBytes = (value: number | null | undefined, decimals = 1) => {
  if (value == null || !Number.isFinite(value)) return 'No disponible';
  const units = ['B', 'KB', 'MB', 'GB', 'TB']; let i = 0; let n = Math.max(0, value);
  while (n >= 1024 && i < units.length - 1) { n /= 1024; i++; }
  return `${n.toFixed(i === 0 ? 0 : decimals)} ${units[i]}`;
};
export const formatRate = (value: number | null | undefined) => value == null ? 'No disponible' : `${formatBytes(value)}/s`;
export function Card({ title, value, detail, percent, children }: { title: string; value: string; detail?: string; percent?: number | null; children?: ReactNode }) {
  return <section className="card"><div className="card-top"><span>{title}</span>{percent != null && <b>{percent.toFixed(0)}%</b>}</div><strong className="metric">{value}</strong>{detail && <p>{detail}</p>}{percent != null && <div className="bar"><i style={{ width: `${Math.min(Math.max(percent, 0), 100)}%` }} /></div>}{children}</section>;
}
export function Chart({ values, color = '#65d6b4', maxValue }: { values: number[]; color?: string; maxValue?: number }) {
  const max = maxValue ?? Math.max(...values, 1); const points = values.map((v, i) => `${(i / Math.max(values.length - 1, 1)) * 100},${100 - (Math.min(v, max) / max) * 92}`).join(' ');
  return <div className="chart"><svg viewBox="0 0 100 100" preserveAspectRatio="none"><polyline points={points} fill="none" stroke={color} strokeWidth="2" vectorEffect="non-scaling-stroke" /></svg><span>60 s</span></div>;
}
