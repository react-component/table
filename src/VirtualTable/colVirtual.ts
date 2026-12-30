/** Horizontal column virtualization helpers from scrollLeft / viewport width. */

export const COL_VIRTUAL_BUFFER = 300;

/**
 * columnsOffset[i] is the prefix sum of widths for columns 0..i (right edge of column i).
 * Returns the first column whose right edge is greater than offset.
 */
export function findColumnIndexByOffset(columnsOffset: number[], offset: number): number {
  if (!columnsOffset.length) {
    return 0;
  }

  const target = Math.max(0, offset);
  let low = 0;
  let high = columnsOffset.length - 1;
  let result = columnsOffset.length - 1;

  while (low <= high) {
    const mid = (low + high) >> 1;
    if (columnsOffset[mid] > target) {
      result = mid;
      high = mid - 1;
    } else {
      low = mid + 1;
    }
  }

  return result;
}

export function getColumnStartOffset(columnsOffset: number[], colIndex: number): number {
  if (colIndex <= 0) {
    return 0;
  }
  return columnsOffset[colIndex - 1] || 0;
}

export function getColumnWidthByIndex(columnsOffset: number[], colIndex: number): number {
  return (columnsOffset[colIndex] || 0) - getColumnStartOffset(columnsOffset, colIndex);
}

export type ColVisibleRange = {
  startCol: number;
  endCol: number;
};

/**
 * Compute the scrollable column range that should render for the current scrollLeft.
 * Fixed columns are always kept by the row renderer.
 */
export function getVisibleColumnRange(
  columnsOffset: number[],
  scrollLeft: number,
  viewportWidth: number,
  buffer: number = COL_VIRTUAL_BUFFER,
): ColVisibleRange {
  const len = columnsOffset.length;
  if (!len || viewportWidth <= 0) {
    return { startCol: 0, endCol: Math.max(0, len - 1) };
  }

  const totalWidth = columnsOffset[len - 1] || 0;
  const visibleStart = Math.max(0, scrollLeft - buffer);
  const visibleEnd = Math.min(totalWidth, scrollLeft + viewportWidth + buffer);

  return {
    startCol: findColumnIndexByOffset(columnsOffset, visibleStart),
    endCol: findColumnIndexByOffset(columnsOffset, Math.max(visibleStart, visibleEnd)),
  };
}

export function isFixedColumn(column: { fixed?: unknown } | null | undefined): boolean {
  const fixed = column?.fixed;
  return (
    fixed === true || fixed === 'left' || fixed === 'right' || fixed === 'start' || fixed === 'end'
  );
}
