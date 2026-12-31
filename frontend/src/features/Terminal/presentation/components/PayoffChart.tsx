import React from "react";

import { BRAND } from "@/shared/constants/brand";
import { PAYOFF_CHART_DIMENSIONS } from "@/shared/constants/dimensions";
import { INFO_MESSAGES } from "@/shared/constants/messages";
import { formatCompactINR } from "@/shared/utils/formatters";

import type { PayoffAnalysis } from "../../domain/types";

export interface PayoffChartProps {
  data: PayoffAnalysis | undefined;
}

export function PayoffChart({ data }: PayoffChartProps): React.ReactElement {
  const points = data?.points ?? [];
  const { svgWidth, svgHeight, padLeft, padRight, padTop, padBottom, emptyStateHeight } =
    PAYOFF_CHART_DIMENSIONS;

  if (!data || points.length === 0) {
    return (
      <div
        style={{ height: emptyStateHeight }}
        className="flex items-center justify-center text-center p-6 bg-input border border-border rounded-sm"
      >
        <div className="max-w-md space-y-1.5">
          <div className="text-sm font-bold text-foreground">No active legs to plot</div>
          <p className="text-xs text-muted leading-relaxed">
            {INFO_MESSAGES.noActiveLegsPayoff}
          </p>
        </div>
      </div>
    );
  }

  const plotW = svgWidth - padLeft - padRight;
  const plotH = svgHeight - padTop - padBottom;
  const minSpot = points[0].spot;
  const maxSpot = points[points.length - 1].spot;

  const allVals = [0];
  for (const p of points) {
    allVals.push(p.expiry_pnl, p.t0_pnl, p.t1_pnl);
  }
  let minY = Math.min(...allVals);
  let maxY = Math.max(...allVals);
  if (Math.abs(maxY - minY) < 100) {
    maxY += 500;
    minY -= 500;
  }
  const padY = (maxY - minY) * 0.14;
  minY -= padY;
  maxY += padY;

  const xOf = (s: number): number =>
    padLeft + ((s - minSpot) / Math.max(maxSpot - minSpot, 1)) * plotW;
  const yOf = (v: number): number =>
    padTop + ((maxY - v) / Math.max(maxY - minY, 1)) * plotH;
  const zeroY = yOf(0);

  const buildPath = (key: "expiry_pnl" | "t0_pnl" | "t1_pnl"): string =>
    points
      .map((p, i) => `${i === 0 ? "M" : "L"}${xOf(p.spot).toFixed(1)},${yOf(p[key]).toFixed(1)}`)
      .join(" ");

  const expPath = buildPath("expiry_pnl");
  const t0Path = buildPath("t0_pnl");
  const t1Path = buildPath("t1_pnl");
  const firstX = xOf(points[0].spot).toFixed(1);
  const lastX = xOf(points[points.length - 1].spot).toFixed(1);
  const areaPath = `${expPath} L${lastX},${zeroY.toFixed(1)} L${firstX},${zeroY.toFixed(1)} Z`;

  const curSpotX = xOf(data.current_spot);
  const tgtSpotX = xOf(data.target_spot);
  const showTargetLine = Math.abs(data.target_spot - data.current_spot) >= 1;
  const daysLabel =
    Number(data.days_forward || 1) === 1
      ? "T+1"
      : `T+${Number(data.days_forward).toFixed(0)}`;

  return (
    <div className="bg-input border border-border rounded-sm p-2">
      <svg viewBox={`0 0 ${svgWidth} ${svgHeight}`} className="w-full h-auto block">
        <defs>
          <linearGradient id="td-grad-profit" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={BRAND.profit} stopOpacity={0.34} />
            <stop offset="100%" stopColor={BRAND.profit} stopOpacity={0.02} />
          </linearGradient>
          <linearGradient id="td-grad-loss" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={BRAND.destructive} stopOpacity={0.03} />
            <stop offset="100%" stopColor={BRAND.destructive} stopOpacity={0.34} />
          </linearGradient>
          <clipPath id="td-clip-profit">
            <rect x={padLeft} y={padTop} width={plotW} height={Math.max(0, zeroY - padTop)} />
          </clipPath>
          <clipPath id="td-clip-loss">
            <rect
              x={padLeft}
              y={zeroY}
              width={plotW}
              height={Math.max(0, padTop + plotH - zeroY)}
            />
          </clipPath>
        </defs>

        {[0, 1, 2, 3, 4].map((i) => {
          const val = minY + ((maxY - minY) * i) / 4;
          const y = yOf(val);
          return (
            <g key={`y-${i}`}>
              <line
                x1={padLeft}
                y1={y}
                x2={svgWidth - padRight}
                y2={y}
                stroke={BRAND.border}
                strokeOpacity={0.45}
              />
              <text
                x={padLeft - 8}
                y={y + 4}
                textAnchor="end"
                fill={BRAND.dim}
                fontSize="10.5"
              >
                {formatCompactINR(val, true)}
              </text>
            </g>
          );
        })}

        {[0, 1, 2, 3, 4, 5].map((i) => {
          const s = minSpot + ((maxSpot - minSpot) * i) / 5;
          return (
            <text
              key={`x-${i}`}
              x={xOf(s)}
              y={svgHeight - 10}
              textAnchor="middle"
              fill={BRAND.dim}
              fontSize="10.5"
            >
              {Math.round(s).toLocaleString("en-IN")}
            </text>
          );
        })}

        <line
          x1={padLeft}
          y1={zeroY}
          x2={svgWidth - padRight}
          y2={zeroY}
          stroke={BRAND.borderStrong}
          strokeWidth={1}
        />

        <path d={areaPath} fill="url(#td-grad-profit)" clipPath="url(#td-clip-profit)" />
        <path d={areaPath} fill="url(#td-grad-loss)" clipPath="url(#td-clip-loss)" />

        <path
          d={expPath}
          fill="none"
          stroke={BRAND.profit}
          strokeWidth={2.4}
          clipPath="url(#td-clip-profit)"
        />
        <path
          d={expPath}
          fill="none"
          stroke={BRAND.destructive}
          strokeWidth={2.4}
          clipPath="url(#td-clip-loss)"
        />
        <path
          d={t0Path}
          fill="none"
          stroke={BRAND.cyan}
          strokeWidth={1.8}
          strokeDasharray="5,4"
        />
        <path
          d={t1Path}
          fill="none"
          stroke={BRAND.amber}
          strokeWidth={1.8}
          strokeDasharray="2,3"
        />

        <line
          x1={curSpotX}
          y1={padTop}
          x2={curSpotX}
          y2={padTop + plotH}
          stroke={BRAND.muted}
          strokeDasharray="4,4"
        />
        <text x={curSpotX} y={padTop - 6} textAnchor="middle" fill={BRAND.muted} fontSize="10">
          Spot {Math.round(data.current_spot)}
        </text>

        {showTargetLine ? (
          <g>
            <line
              x1={tgtSpotX}
              y1={padTop}
              x2={tgtSpotX}
              y2={padTop + plotH}
              stroke={BRAND.amber}
              strokeWidth={1.5}
              strokeDasharray="3,3"
            />
            <text
              x={tgtSpotX}
              y={padTop + 12}
              textAnchor="middle"
              fill={BRAND.amber}
              fontSize="10"
            >
              Target {Math.round(data.target_spot)}
            </text>
          </g>
        ) : null}

        {(data.breakevens ?? []).map((be) => {
          const bx = xOf(be);
          return (
            <g key={`be-${be}`}>
              <circle
                cx={bx}
                cy={zeroY}
                r={4.5}
                fill={BRAND.background}
                stroke={BRAND.primary}
                strokeWidth={2.2}
              />
              <text
                x={bx}
                y={zeroY - 10}
                textAnchor="middle"
                fill={BRAND.foreground}
                fontSize="10"
              >
                BE {Math.round(be)}
              </text>
            </g>
          );
        })}
      </svg>

      <div className="flex flex-wrap items-center gap-4 px-2 pt-2 text-xs text-muted">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-0.5 bg-profit inline-block" /> Expiry
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-0.5 bg-cyan inline-block" /> T+0 Today
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-0.5 bg-amber inline-block" /> {daysLabel} Projected
        </span>
      </div>
    </div>
  );
}

