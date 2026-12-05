import * as React from 'react';
import { clsx } from 'clsx';
import type {
  ExpandIconComponent,
  ExpandIconProps,
  RenderExpandIconProps,
  Key,
  GetRowKey,
  ExpandableConfig,
} from '../interface';

export function DefaultExpandIcon<RecordType>({
  prefixCls,
  type,
  onClick,
  expanded,
  expandable,
}: ExpandIconProps<RecordType>) {
  const expandClassName = `${prefixCls}-row-expand-icon`;

  if (!expandable) {
    return <span className={clsx(expandClassName, `${prefixCls}-row-spaced`)} />;
  }

  const className = clsx(expandClassName, {
    [`${prefixCls}-row-expanded`]: expanded,
    [`${prefixCls}-row-collapsed`]: !expanded,
  });

  if (type === 'all') {
    return (
      <button
        type="button"
        aria-expanded={expanded}
        aria-label={expanded ? 'Collapse all rows' : 'Expand all rows'}
        className={className}
        onClick={onClick}
      />
    );
  }

  return <span className={className} onClick={onClick} />;
}

export function renderExpandIcon<RecordType>({
  prefixCls,
  record,
  onExpand,
  expanded,
  expandable,
}: RenderExpandIconProps<RecordType>) {
  const onClick: React.MouseEventHandler<HTMLElement> = event => {
    onExpand(record, event);
    event.stopPropagation();
  };

  return (
    <DefaultExpandIcon
      type="row"
      prefixCls={prefixCls}
      record={record}
      expanded={expanded}
      expandable={!!expandable}
      onClick={onClick}
    />
  );
}

export function renderRowExpandIcon<RecordType>(
  ExpandIcon: ExpandIconComponent<RecordType>,
  props: RenderExpandIconProps<RecordType>,
) {
  const { prefixCls, record, onExpand, expanded, expandable } = props;
  const onClick: React.MouseEventHandler<HTMLElement> = event => {
    onExpand(record, event);
    event.stopPropagation();
  };

  return (
    <ExpandIcon
      type="row"
      prefixCls={prefixCls}
      record={record}
      expanded={expanded}
      expandable={!!expandable}
      onClick={onClick}
    />
  );
}

export function findAllChildrenKeys<RecordType>(
  data: readonly RecordType[],
  getRowKey: GetRowKey<RecordType>,
  childrenColumnName: string,
): Key[] {
  const keys: Key[] = [];

  function dig(list: readonly RecordType[]) {
    (list || []).forEach((item, index) => {
      keys.push(getRowKey(item, index));

      dig((item as any)[childrenColumnName]);
    });
  }

  dig(data);

  return keys;
}

/**
 * Whether a nested row shows an expandable icon.
 * Shared by the row icons and the expand all control so they always cover the same rows.
 */
export function isNestRowExpandable<RecordType>(
  record: RecordType,
  childrenColumnName: string,
): boolean {
  return !!(childrenColumnName && record && (record as any)[childrenColumnName]);
}

/**
 * Collect the keys of all the expandable nested rows, whatever their level.
 * Unlike `findAllChildrenKeys`, rows without children are skipped.
 */
export function findNestExpandableKeys<RecordType>(
  data: readonly RecordType[],
  getRowKey: GetRowKey<RecordType>,
  childrenColumnName: string,
): Key[] {
  const keys: Key[] = [];

  function dig(list: readonly RecordType[]) {
    list.forEach((item, index) => {
      if (isNestRowExpandable(item, childrenColumnName)) {
        keys.push(getRowKey(item, index));

        const children = (item as any)[childrenColumnName];
        if (Array.isArray(children)) {
          dig(children);
        }
      }
    });
  }

  dig(data);

  return keys;
}

export function computedExpandedClassName<RecordType>(
  cls: ExpandableConfig<RecordType>['expandedRowClassName'],
  record: RecordType,
  index: number,
  indent: number,
) {
  if (typeof cls === 'string') {
    return cls;
  }
  if (typeof cls === 'function') {
    return cls(record, index, indent);
  }
  return '';
}
