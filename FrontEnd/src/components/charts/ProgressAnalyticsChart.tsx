'use client';

import React, { useState } from 'react';
import { TrendingUp, Award, BarChart3 } from 'lucide-react';

export interface ScoreTrendPoint {
  id: string;
  label: string;
  score: number;
  dateLabel: string;
}

export interface SubjectBreakdownItem {
  subject: string;
  avgScore: number;
  count: number;
}

interface ProgressAnalyticsChartProps {
  title?: string;
  subtitle?: string;
  scorePoints: ScoreTrendPoint[];
  subjectBreakdown?: SubjectBreakdownItem[];
  emptyMessage?: string;
}

export const ProgressAnalyticsChart: React.FC<ProgressAnalyticsChartProps> = ({
  title = 'Biểu đồ xu hướng điểm số',
  subtitle = 'Theo dõi tiến bộ qua các bài kiểm tra & thi thử gần nhất',
  scorePoints,
  subjectBreakdown = [],
  emptyMessage = 'Chưa có đủ dữ liệu điểm số để vẽ biểu đồ xu hướng.',
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const recent = scorePoints.slice(-10);
  const avgScore =
    recent.length > 0
      ? Number((recent.reduce((sum, p) => sum + p.score, 0) / recent.length).toFixed(2))
      : null;
  const maxScore =
    recent.length > 0 ? Math.max(...recent.map((p) => p.score)) : null;

  const trendDelta =
    recent.length >= 2
      ? Number((recent[recent.length - 1].score - recent[0].score).toFixed(2))
      : 0;

  // SVG chart dimensions
  const width = 560;
  const height = 210;
  const padLeft = 36;
  const padRight = 24;
  const padTop = 22;
  const padBottom = 34;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const coords = recent.map((pt, idx) => {
    const x =
      recent.length === 1
        ? padLeft + plotW / 2
        : padLeft + (idx / (recent.length - 1)) * plotW;
    const clampedScore = Math.max(0, Math.min(10, pt.score));
    const y = padTop + plotH - (clampedScore / 10) * plotH;
    return { ...pt, x, y };
  });

  const linePoints = coords.map((c) => `${c.x},${c.y}`).join(' ');
  const areaPoints =
    coords.length > 0
      ? `${coords[0].x},${padTop + plotH} ${linePoints} ${coords[coords.length - 1].x},${
          padTop + plotH
        }`
      : '';

  const activePoint = hoveredIdx !== null ? coords[hoveredIdx] : coords[coords.length - 1];

  return (
    <section className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
        <div>
          <h3 className="font-bold text-base sm:text-lg text-slate-900 flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-emerald-600" />
            <span>{title}</span>
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>
        </div>

        {recent.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="px-3 py-1 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 font-bold">
              TB: {avgScore}/10
            </span>
            <span className="px-3 py-1 rounded-xl bg-blue-50 border border-blue-200 text-blue-700 font-bold flex items-center gap-1">
              <Award className="w-3.5 h-3.5" />
              <span>Cao nhất: {maxScore}/10</span>
            </span>
            {recent.length >= 2 && (
              <span
                className={`px-3 py-1 rounded-xl border font-bold ${
                  trendDelta >= 0
                    ? 'bg-teal-50 border-teal-200 text-teal-700'
                    : 'bg-rose-50 border-rose-200 text-rose-700'
                }`}
              >
                {trendDelta >= 0 ? `+${trendDelta}` : trendDelta} điểm xu hướng
              </span>
            )}
          </div>
        )}
      </div>

      {recent.length === 0 ? (
        <div className="py-10 text-center text-xs text-slate-400 space-y-2">
          <BarChart3 className="w-10 h-10 mx-auto text-slate-300" />
          <p>{emptyMessage}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* SVG Line & Area Chart */}
          <div className={subjectBreakdown.length > 0 ? 'lg:col-span-8 space-y-3' : 'lg:col-span-12 space-y-3'}>
            <div className="w-full overflow-x-auto">
              <svg
                viewBox={`0 0 ${width} ${height}`}
                className="w-full h-auto min-w-[360px] select-none"
                role="img"
                aria-label={title}
              >
                <defs>
                  <linearGradient id="scoreAreaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#10b981" stopOpacity="0.28" />
                    <stop offset="100%" stopColor="#10b981" stopOpacity="0.02" />
                  </linearGradient>
                </defs>

                {/* Horizontal Y Gridlines (0, 2.5, 5, 7.5, 10) */}
                {[0, 2.5, 5, 7.5, 10].map((val) => {
                  const y = padTop + plotH - (val / 10) * plotH;
                  return (
                    <g key={val}>
                      <line
                        x1={padLeft}
                        y1={y}
                        x2={width - padRight}
                        y2={y}
                        stroke={val === 5 ? '#cbd5e1' : '#f1f5f9'}
                        strokeDasharray={val === 5 ? '4 4' : undefined}
                        strokeWidth="1"
                      />
                      <text
                        x={padLeft - 8}
                        y={y + 3.5}
                        textAnchor="end"
                        className="fill-slate-400 text-[10px] font-medium"
                      >
                        {val}
                      </text>
                    </g>
                  );
                })}

                {/* Area under line */}
                {coords.length > 1 && (
                  <polygon points={areaPoints} fill="url(#scoreAreaGrad)" />
                )}

                {/* Trend line */}
                {coords.length > 1 && (
                  <polyline
                    fill="none"
                    stroke="#059669"
                    strokeWidth="2.75"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    points={linePoints}
                  />
                )}

                {/* Data points */}
                {coords.map((pt, idx) => {
                  const isActive =
                    hoveredIdx !== null ? hoveredIdx === idx : idx === coords.length - 1;
                  const fillColor =
                    pt.score >= 8 ? '#059669' : pt.score >= 5 ? '#2563eb' : '#e11d48';

                  return (
                    <g
                      key={pt.id}
                      className="cursor-pointer"
                      onMouseEnter={() => setHoveredIdx(idx)}
                      onMouseLeave={() => setHoveredIdx(null)}
                      onClick={() => setHoveredIdx(idx)}
                    >
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={isActive ? 7 : 5}
                        fill="#ffffff"
                        stroke={fillColor}
                        strokeWidth={isActive ? 3 : 2.5}
                      />
                      <text
                        x={pt.x}
                        y={pt.y - 10}
                        textAnchor="middle"
                        className="fill-slate-700 text-[10px] font-bold"
                      >
                        {pt.score}
                      </text>
                      <text
                        x={pt.x}
                        y={height - 10}
                        textAnchor="middle"
                        className="fill-slate-400 text-[9.5px]"
                      >
                        {pt.dateLabel}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>

            {activePoint && (
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-3 text-xs">
                <span className="font-semibold text-slate-700 truncate">
                  {activePoint.label}
                </span>
                <span className="font-black text-emerald-700 whitespace-nowrap">
                  {activePoint.score}/10 điểm ({activePoint.dateLabel})
                </span>
              </div>
            )}
          </div>

          {/* Subject Breakdown Horizontal Bars */}
          {subjectBreakdown.length > 0 && (
            <div className="lg:col-span-4 space-y-3 bg-slate-50/70 rounded-2xl p-4 border border-slate-200/70">
              <h4 className="font-bold text-xs uppercase tracking-wider text-slate-500">
                Điểm trung bình theo môn
              </h4>
              <div className="space-y-3">
                {subjectBreakdown.map((sb) => {
                  const pct = Math.max(0, Math.min(100, (sb.avgScore / 10) * 100));
                  return (
                    <div key={sb.subject} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-slate-800">
                          {sb.subject} ({sb.count})
                        </span>
                        <span className="font-black text-indigo-700">{sb.avgScore}/10</span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-slate-200 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${
                            sb.avgScore >= 8
                              ? 'bg-emerald-500'
                              : sb.avgScore >= 5
                              ? 'bg-blue-500'
                              : 'bg-rose-500'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
