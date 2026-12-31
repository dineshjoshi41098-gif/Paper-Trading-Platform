import type { CSSProperties } from "react";

import { BRAND } from "../shared/constants/brand";

export const cardShadowStyle: CSSProperties = {
  boxShadow: `0 10px 30px ${BRAND.shadow}44`,
};

export const formShadowStyle: CSSProperties = {
  boxShadow: `0 14px 36px ${BRAND.shadow}55`,
};

export function createShadow(opacityHex: string = "40", blurPx: number = 24): CSSProperties {
  return {
    boxShadow: `0 8px ${blurPx}px ${BRAND.shadow}${opacityHex}`,
  };
}

