import { useContext } from '@rc-component/context';
import { clsx } from 'clsx';
import * as React from 'react';
import Cell from '../Cell';
import TableContext, { responseImmutable } from '../context/TableContext';
import type { FlattenData } from '../hooks/useFlattenRecords';
import useRowInfo from '../hooks/useRowInfo';
import { getColumnWidthByIndex, isFixedColumn } from './colVirtual';
import VirtualCell from './VirtualCell';
import { GridContext, StaticContext } from './context';
import { computedExpandedClassName } from '../utils/expandUtil';

/** Merged placeholder for horizontally culled columns */
const HorzSpacerCell = React.memo(
  ({
    width,
    prefixCls,
    component: Component = 'div',
  }: {
    width: number;
    prefixCls: string;
    component?: React.ElementType;
  }) => (
    <Component
      aria-hidden
      className={`${prefixCls}-cell`}
      style={{
        flex: `0 0 ${width}px`,
        width,
        marginRight: 0,
        pointerEvents: 'none',
      }}
    />
  ),
);

HorzSpacerCell.displayName = 'HorzSpacerCell';

export interface BodyLineProps<RecordType = any> {
  data: FlattenData<RecordType>;
  index: number;
  className?: string;
  style?: React.CSSProperties;
  rowKey: React.Key;

  /** Render cell only when it has `rowSpan > 1` */
  extra?: boolean;
  getHeight?: (rowSpan: number) => number;
}

const BodyLine = React.forwardRef<HTMLDivElement, BodyLineProps>((props, ref) => {
  const { data, index, className, rowKey, style, extra, getHeight, ...restProps } = props;
  const { record, indent, index: renderIndex } = data;

  const { scrollX, flattenColumns, prefixCls, fixColumn, componentWidth, classNames, styles } =
    useContext(TableContext, [
      'prefixCls',
      'flattenColumns',
      'fixColumn',
      'componentWidth',
      'scrollX',
      'classNames',
      'styles',
    ]);
  const { getComponent } = useContext(StaticContext, ['getComponent']);
  const {
    columnsOffset = [],
    colStart = 0,
    colEnd = Number.MAX_SAFE_INTEGER,
  } = useContext(GridContext, ['columnsOffset', 'colStart', 'colEnd']) || {};

  const rowInfo = useRowInfo(record, rowKey, index, indent);

  const RowComponent = getComponent(['body', 'row'], 'div');
  const cellComponent = getComponent(['body', 'cell'], 'div');

  // ========================== Expand ==========================
  const {
    rowSupportExpand,
    expanded,
    rowProps,
    expandedRowRender,
    expandedRowClassName,
    forceRender,
  } = rowInfo;

  const expandedClsName = computedExpandedClassName(expandedRowClassName, record, index, indent);

  let expandRowNode: React.ReactElement<any>;
  if (!extra && rowSupportExpand && (forceRender || expanded)) {
    const expandContent = expandedRowRender(record, index, indent + 1, expanded);

    let additionalProps: React.TdHTMLAttributes<HTMLElement> = {};
    if (fixColumn) {
      additionalProps = {
        style: {
          ['--virtual-width' as any]: `${componentWidth}px`,
        },
      };
    }

    const rowCellCls = `${prefixCls}-expanded-row-cell`;

    expandRowNode = (
      <RowComponent
        className={clsx(
          `${prefixCls}-expanded-row`,
          `${prefixCls}-expanded-row-level-${indent + 1}`,
          expandedClsName,
        )}
        style={{ display: expanded ? undefined : 'none' }}
      >
        <Cell
          component={cellComponent}
          prefixCls={prefixCls}
          className={clsx(rowCellCls, { [`${rowCellCls}-fixed`]: fixColumn })}
          additionalProps={additionalProps}
        >
          {expandContent}
        </Cell>
      </RowComponent>
    );
  }

  // ========================== Render ==========================
  const rowStyle: React.CSSProperties = {
    ...style,
    width: scrollX as number,
  };

  if (extra) {
    rowStyle.position = 'absolute';
    rowStyle.pointerEvents = 'none';
  }

  const cells: React.ReactNode[] = [];
  let leftSpacerWidth = 0;
  let rightSpacerWidth = 0;

  const flushLeftSpacer = () => {
    if (leftSpacerWidth <= 0) {
      return;
    }
    cells.push(
      <HorzSpacerCell
        key="horizontal-left-spacer"
        width={leftSpacerWidth}
        prefixCls={prefixCls}
        component={cellComponent}
      />,
    );
    leftSpacerWidth = 0;
  };

  const flushRightSpacer = () => {
    if (rightSpacerWidth <= 0) {
      return;
    }
    cells.push(
      <HorzSpacerCell
        key="horizontal-right-spacer"
        width={rightSpacerWidth}
        prefixCls={prefixCls}
        component={cellComponent}
      />,
    );
    rightSpacerWidth = 0;
  };

  // Match VirtualCell / getCellProps: onCell(record, index) uses row index, not renderIndex
  const getColSpan = (column: (typeof flattenColumns)[number]) => {
    const { onCell } = column;
    if (onCell) {
      const cellProps = onCell(record, index) as React.TdHTMLAttributes<HTMLElement>;
      if (typeof cellProps?.colSpan === 'number') {
        return cellProps.colSpan;
      }
    }
    return 1;
  };

  const pushVirtualCell = (column: (typeof flattenColumns)[number], colIndex: number) => {
    cells.push(
      <VirtualCell
        key={colIndex}
        className={classNames?.body?.cell}
        style={styles?.body?.cell}
        component={cellComponent}
        rowInfo={rowInfo}
        column={column}
        colIndex={colIndex}
        indent={indent}
        index={index}
        renderIndex={renderIndex}
        record={record}
        inverse={extra}
        getHeight={getHeight}
      />,
    );
  };

  for (let colIndex = 0; colIndex < flattenColumns.length;) {
    const column = flattenColumns[colIndex];
    const colSpan = getColSpan(column);

    // colSpan===0 still visited here means coverage from another row (e.g. rowSpan),
    // not a same-row span we already jumped via spanEnd. Keep a hidden placeholder width.
    if (colSpan === 0) {
      const width = getColumnWidthByIndex(columnsOffset, colIndex);
      if (isFixedColumn(column)) {
        flushLeftSpacer();
        flushRightSpacer();
        pushVirtualCell(column, colIndex);
      } else if (colIndex < colStart) {
        leftSpacerWidth += width;
      } else if (colIndex <= colEnd) {
        flushLeftSpacer();
        pushVirtualCell(column, colIndex);
      } else {
        rightSpacerWidth += width;
      }
      colIndex += 1;
      continue;
    }

    const spanEnd = colIndex + Math.max(colSpan, 1) - 1;
    const spanWidth = (() => {
      let w = 0;
      for (let i = colIndex; i <= spanEnd && i < flattenColumns.length; i += 1) {
        w += getColumnWidthByIndex(columnsOffset, i);
      }
      return w;
    })();

    if (isFixedColumn(column)) {
      flushLeftSpacer();
      flushRightSpacer();
      pushVirtualCell(column, colIndex);
      colIndex = spanEnd + 1;
      continue;
    }

    const intersectsVisible = spanEnd >= colStart && colIndex <= colEnd;

    if (colIndex < colStart && !intersectsVisible) {
      leftSpacerWidth += spanWidth;
      colIndex = spanEnd + 1;
      continue;
    }

    if (intersectsVisible) {
      flushLeftSpacer();
      pushVirtualCell(column, colIndex);
      colIndex = spanEnd + 1;
      continue;
    }

    rightSpacerWidth += spanWidth;
    colIndex = spanEnd + 1;
  }

  flushLeftSpacer();
  flushRightSpacer();

  const rowNode = (
    <RowComponent
      {...rowProps}
      {...restProps}
      data-row-key={rowKey}
      ref={rowSupportExpand ? null : ref}
      className={clsx(className, `${prefixCls}-row`, rowProps?.className, classNames?.body?.row, {
        [expandedClsName]: indent >= 1,
        [`${prefixCls}-row-extra`]: extra,
      })}
      style={{ ...rowStyle, ...rowProps?.style, ...styles?.body?.row }}
    >
      {cells}
    </RowComponent>
  );

  if (rowSupportExpand) {
    return (
      <div ref={ref}>
        {rowNode}
        {expandRowNode}
      </div>
    );
  }

  return rowNode;
});

const ResponseBodyLine = responseImmutable(BodyLine);

if (process.env.NODE_ENV !== 'production') {
  ResponseBodyLine.displayName = 'BodyLine';
}

export default ResponseBodyLine;
