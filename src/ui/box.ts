import type * as React from "react";

export interface Box {
  x: number;
  y: number;
  w?: number;
  h?: number;
  hidden?: boolean;
  className?: string;
}
export const at = ({ x, y, w, h }: Box): React.CSSProperties => ({
  position: "absolute",
  left: x,
  top: y,
  width: w,
  height: h,
});
