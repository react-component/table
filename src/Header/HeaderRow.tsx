import * as React from 'react';
import Cell from '../Cell';
import TableContext from '../context/TableContext';
import { useContext } from '@rc-component/context';
import type {
  CellType,
  ColumnType,
  CustomizeComponent,
  GetComponentProps,
  StickyOffsets,
} from '../interface';
import { getCellFixedInfo } from '../utils/fixUtil';
import { getColumnsKey } from '../utils/valueUtil';
import type { TableProps } from '..';

export interface RowProps<RecordType> {
  cells: readonly CellType<RecordType>[];
  stickyOffsets: StickyOffsets;
  flattenColumns: readonly ColumnType<RecordType>[];
  rowComponent: CustomizeComponent;
  cellComponent: CustomizeComponent;
  onHeaderRow: GetComponentProps<readonly ColumnType<RecordType>[]>;
  index: number;
  classNames: TableProps['classNames']['header'];
  styles: TableProps['styles']['header'];
}

const HeaderRow = <RecordType extends any>(props: RowProps<RecordType>) => {
  const {
    cells,
    stickyOffsets,
    flattenColumns,
    rowComponent: RowComponent,
    cellComponent: CellComponent,
    onHeaderRow,
    index,
    classNames,
    styles,
  } = props;
  const { prefixCls, expandIconColumnIndex, nestExpandAllNode } = useContext(TableContext, [
    'prefixCls',
    'expandIconColumnIndex',
    'nestExpandAllNode',
  ]);
  const expandColumnIndex = expandIconColumnIndex || 0;
  let rowProps: React.HTMLAttributes<HTMLElement>;
  if (onHeaderRow) {
    rowProps = onHeaderRow(
      cells.map(cell => cell.column),
      index,
    );
  }

  const columnsKey = getColumnsKey(cells.map(cell => cell.column));

  // `onHeaderCell` can change the span of a cell, which moves the cells after it
  let colOffset = 0;

  return (
    <RowComponent {...rowProps} className={classNames.row} style={styles.row}>
      {cells.map((cell: CellType<RecordType>, cellIndex) => {
        const { column, colStart, colEnd, colSpan, hasSubColumns } = cell;
        const fixedInfo = getCellFixedInfo(colStart, colEnd, flattenColumns, stickyOffsets);

        const additionalProps: React.ThHTMLAttributes<HTMLElement> =
          column?.onHeaderCell?.(column) || {};

        // Same column as the icons of nested rows, see `getCellProps` in `BodyRow`.
        // It is the header cell which covers that column once the header spans are applied.
        const mergedColSpan = additionalProps.colSpan ?? colSpan ?? 1;
        const mergedColStart = colStart + colOffset;
        colOffset += mergedColSpan - (colSpan ?? 1);

        const appendNode =
          !hasSubColumns &&
          mergedColStart <= expandColumnIndex &&
          expandColumnIndex < mergedColStart + mergedColSpan
            ? nestExpandAllNode
            : null;

        return (
          <Cell
            {...cell}
            scope={column.title ? (colSpan > 1 ? 'colgroup' : 'col') : null}
            ellipsis={column.ellipsis}
            align={column.align}
            component={CellComponent}
            prefixCls={prefixCls}
            key={columnsKey[cellIndex]}
            {...fixedInfo}
            additionalProps={additionalProps}
            appendNode={appendNode}
            rowType="header"
          />
        );
      })}
    </RowComponent>
  );
};

if (process.env.NODE_ENV !== 'production') {
  HeaderRow.displayName = 'HeaderRow';
}

export default HeaderRow;
