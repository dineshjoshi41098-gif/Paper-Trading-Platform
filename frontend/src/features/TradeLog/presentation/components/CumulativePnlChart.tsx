import React from "react";

import { BRAND } from "@/shared/constants/brand";
import { CUMULATIVE_CHART_DIMENSIONS } from "@/shared/constants/dimensions";
import { INFO_MESSAGES } from "@/shared/constants/messages";
import { formatCompactINR } from "@/shared/utils/formatters";

import type { CumulativePnlPoint } from "../../domain/types";

export interface CumulativePnlChartProps {
  points: CumulativePnlPoint[];
}

export function CumulativePnlChart({
  points,
}: CumulativePnlChartProps): React.ReactElement {
  if (points.length === 0) {
    return (
      <div className="py-8 text-center text-sm text-muted">
        {INFO_MESSAGES.noClosedTrades}
      </div>
    );
  }

  const { svgWidth, svgHeight, padLeft, padRight, padTop, padBottom } =
    CUMULATIVE_CHART_DIMENSIONS;
  const vals = [0, ...points.map((p) => p.cumulative_pnl)];
  let minY = Math.min(...vals);
  let maxY = Math.max(...vals);
  if (Math.abs(maxY - minY) < 50) {
    maxY += 500;
    minY -= 500;
  }

  const xOf = (i: number): number =>
    padLeft + (i / Math.max(points.length - 1, 1)) * (svgWidth - padLeft - padRight);
  const yOf = (v: number): number =>
    padTop + ((maxY - v) / Math.max(maxY - minY, 1)) * (svgHeight - padTop - padBottom);

  const zeroY = yOf(0);
  const linePath = points
    .map((p, i) => `${i === 0 ? "M" : "L"}${xOf(i).toFixed(1)},${yOf(p.cumulative_pnl).toFixed(1)}`)
    .join(" ");
  const areaPath = `${linePath} L${xOf(points.length - 1).toFixed(1)},${zeroY.toFixed(1)} L${xOf(0).toFixed(1)},${zeroY.toFixed(1)} Z`;

  const lastVal = points[points.length - 1].cumulative_pnl;
  const strokeColor = lastVal >= 0 ? BRAND.profit : BRAND.destructive;
  const fillColor = lastVal >= 0 ? BRAND.profitSoft : BRAND.destructiveSoft;

  return (
    <svg
      viewBox={`0 0 ${svgWidth} ${svgHeight}`}
      className="w-full h-auto block bg-input rounded-sm border border-border"
    >
      <line
        x1={padLeft}
        y1={zeroY}
        x2={svgWidth - padRight}
        y2={zeroY}
        stroke={BRAND.borderStrong}
        strokeDasharray="4,4"
      />
      <text
        x={padLeft - 8}
        y={zeroY + 4}
        textAnchor="end"
        fill={BRAND.dim}
        fontSize="10.5"
      >
        ₹0
      </text>
      <text
        x={padLeft - 8}
        y={padTop + 10}
        textAnchor="end"
        fill={BRAND.dim}
        fontSize="10.5"
      >
        {formatCompactINR(maxY)}
      </text>
      <path d={areaPath} fill={fillColor} fillOpacity={0.55} />
      <path d={linePath} fill="none" stroke={strokeColor} strokeWidth="2.2" />
      {points.map((p, i) => (
        <circle
          key={p.day}
          cx={xOf(i)}
          cy={yOf(p.cumulative_pnl)}
          r="3.5"
          fill={strokeColor}
        />
      ))}
    </svg>
  );
}

