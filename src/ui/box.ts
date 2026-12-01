import type * as React from "react";

export interface Box {
  x: number;
  y: number;
  w?: number | string;
  h?: number | string;
  hidden?: boolean;
  /** Контрол стоит в потоке flex/grid: без абсолютных координат, размер задаёт обёртка. */
  flow?: boolean;
  className?: string;
}
export const at = ({ x, y, w, h, flow }: Box): React.CSSProperties => flow ? {
  position: "relative",
  width: w,
  height: h,
} : ({
  position: "absolute",
  left: x,
  top: y,
  width: w,
  height: h,
});
