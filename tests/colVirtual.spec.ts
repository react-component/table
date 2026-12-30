import {
  COL_VIRTUAL_BUFFER,
  findColumnIndexByOffset,
  getColumnStartOffset,
  getColumnWidthByIndex,
  getVisibleColumnRange,
  isFixedColumn,
} from '../src/VirtualTable/colVirtual';

describe('colVirtual', () => {
  // widths: 100, 100, 100, 100, 100 -> prefix 100,200,300,400,500
  const columnsOffset = [100, 200, 300, 400, 500];

  it('findColumnIndexByOffset returns first column past offset', () => {
    expect(findColumnIndexByOffset(columnsOffset, 0)).toBe(0);
    expect(findColumnIndexByOffset(columnsOffset, 100)).toBe(1);
    expect(findColumnIndexByOffset(columnsOffset, 250)).toBe(2);
    expect(findColumnIndexByOffset([], 10)).toBe(0);
  });

  it('getColumnStartOffset / getColumnWidthByIndex', () => {
    expect(getColumnStartOffset(columnsOffset, 0)).toBe(0);
    expect(getColumnStartOffset(columnsOffset, 2)).toBe(200);
    expect(getColumnWidthByIndex(columnsOffset, 0)).toBe(100);
    expect(getColumnWidthByIndex(columnsOffset, 3)).toBe(100);
  });

  it('getVisibleColumnRange includes buffer and falls back when viewport is 0', () => {
    expect(getVisibleColumnRange(columnsOffset, 0, 0)).toEqual({
      startCol: 0,
      endCol: 4,
    });

    const range = getVisibleColumnRange(columnsOffset, 150, 100, 0);
    expect(range.startCol).toBe(1);
    expect(range.endCol).toBe(2);

    const buffered = getVisibleColumnRange(columnsOffset, 150, 100, COL_VIRTUAL_BUFFER);
    expect(buffered.startCol).toBeLessThanOrEqual(range.startCol);
    expect(buffered.endCol).toBeGreaterThanOrEqual(range.endCol);
  });

  it('isFixedColumn', () => {
    expect(isFixedColumn({ fixed: 'left' })).toBe(true);
    expect(isFixedColumn({ fixed: 'right' })).toBe(true);
    expect(isFixedColumn({ fixed: true })).toBe(true);
    expect(isFixedColumn({ fixed: 'start' })).toBe(true);
    expect(isFixedColumn({})).toBe(false);
    expect(isFixedColumn(null)).toBe(false);
  });
});
