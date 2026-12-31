import { useEvent, warning } from '@rc-component/util';
import * as React from 'react';
import { INTERNAL_HOOKS } from '../constant';
import type {
  ExpandableConfig,
  ExpandableType,
  GetRowKey,
  Key,
  RenderExpandIcon,
  TriggerEventHandler,
} from '../interface';
import type { TableProps } from '../Table';
import {
  DefaultExpandIcon,
  findAllChildrenKeys,
  renderExpandIcon,
  renderRowExpandIcon,
} from '../utils/expandUtil';
import { getExpandableProps } from '../utils/legacyUtil';

export default function useExpand<RecordType>(
  props: TableProps<RecordType>,
  mergedData: readonly RecordType[],
  getRowKey: GetRowKey<RecordType>,
): [
  expandableConfig: ExpandableConfig<RecordType>,
  expandableType: ExpandableType,
  expandedKeys: Set<Key>,
  expandIcon: RenderExpandIcon<RecordType>,
  childrenColumnName: string,
  onTriggerExpand: TriggerEventHandler<RecordType>,
  renderExpandAll: (() => React.ReactNode) | undefined,
] {
  const expandableConfig = getExpandableProps(props);

  const {
    expandIcon,
    expandedRowKeys,
    defaultExpandedRowKeys,
    defaultExpandAllRows,
    expandedRowRender,
    onExpand,
    onExpandAll,
    onExpandedRowsChange,
    childrenColumnName,
    rowExpandable,
    showExpandAll,
  } = expandableConfig;

  const customizeExpandIcon = props.components?.ExpandIcon;
  const componentExpandIcon = React.useMemo<RenderExpandIcon<RecordType> | undefined>(
    () =>
      customizeExpandIcon
        ? iconProps => renderRowExpandIcon(customizeExpandIcon, iconProps)
        : undefined,
    [customizeExpandIcon],
  );
  const mergedExpandIcon = componentExpandIcon || expandIcon || renderExpandIcon;
  const mergedChildrenColumnName = childrenColumnName || 'children';
  const expandableType = React.useMemo<ExpandableType>(() => {
    if (expandedRowRender) {
      return 'row';
    }
    /* eslint-disable no-underscore-dangle */
    /**
     * Fix https://github.com/ant-design/ant-design/issues/21154
     * This is a workaround to not to break current behavior.
     * We can remove follow code after final release.
     *
     * To other developer:
     *  Do not use `__PARENT_RENDER_ICON__` in prod since we will remove this when refactor
     */
    if (
      (props.expandable &&
        props.internalHooks === INTERNAL_HOOKS &&
        (props.expandable as any).__PARENT_RENDER_ICON__) ||
      mergedData.some(
        record => record && typeof record === 'object' && record[mergedChildrenColumnName],
      )
    ) {
      return 'nest';
    }
    /* eslint-enable */
    return false;
  }, [!!expandedRowRender, mergedData, mergedChildrenColumnName]);

  const nestRowExpandable = expandableType === 'nest' ? rowExpandable : undefined;
  const expandableKeys = React.useMemo<Key[]>(() => {
    if (!showExpandAll || !expandableType) {
      return [];
    }

    // Nested rows are expandable at every level, like `defaultExpandAllRows`
    if (expandableType === 'nest') {
      return findAllChildrenKeys(
        mergedData,
        getRowKey,
        mergedChildrenColumnName,
        true,
        nestRowExpandable,
      );
    }

    return mergedData.reduce<Key[]>((keys, record, index) => {
      if (!rowExpandable || rowExpandable(record)) {
        keys.push(getRowKey(record, index));
      }
      return keys;
    }, []);
    // Keep the row mode cache for unstable inline callbacks. Tree predicates can prune whole branches.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    expandableType,
    getRowKey,
    mergedChildrenColumnName,
    mergedData,
    showExpandAll,
    nestRowExpandable,
  ]);

  const [innerExpandedKeys, setInnerExpandedKeys] = React.useState(() => {
    if (defaultExpandedRowKeys) {
      return defaultExpandedRowKeys;
    }
    if (defaultExpandAllRows) {
      if (expandableType === 'nest' && showExpandAll) {
        return expandableKeys;
      }
      return findAllChildrenKeys(
        mergedData,
        getRowKey,
        mergedChildrenColumnName,
        expandableType === 'nest',
        nestRowExpandable,
      );
    }
    return [];
  });
  const mergedExpandedKeys = React.useMemo(
    () => new Set(expandedRowKeys || innerExpandedKeys || []),
    [expandedRowKeys, innerExpandedKeys],
  );

  const allExpanded = React.useMemo(
    () => expandableKeys.length > 0 && expandableKeys.every(key => mergedExpandedKeys.has(key)),
    [expandableKeys, mergedExpandedKeys],
  );

  const onTriggerExpand: TriggerEventHandler<RecordType> = React.useCallback(
    (record: RecordType) => {
      const key = getRowKey(record, mergedData.indexOf(record));

      let newExpandedKeys: Key[];
      const hasKey = mergedExpandedKeys.has(key);
      if (hasKey) {
        mergedExpandedKeys.delete(key);
        newExpandedKeys = [...mergedExpandedKeys];
      } else {
        newExpandedKeys = [...mergedExpandedKeys, key];
      }

      setInnerExpandedKeys(newExpandedKeys);
      if (onExpand) {
        onExpand(!hasKey, record);
      }
      if (onExpandedRowsChange) {
        onExpandedRowsChange(newExpandedKeys);
      }
    },
    [getRowKey, mergedExpandedKeys, mergedData, onExpand, onExpandedRowsChange],
  );

  const onTriggerExpandAll: React.MouseEventHandler<HTMLElement> = useEvent(event => {
    event.stopPropagation();
    if (!expandableKeys.length) {
      return;
    }

    const nextExpanded = !allExpanded;
    const nextExpandedKeys = new Set(mergedExpandedKeys);

    expandableKeys.forEach(key => {
      if (nextExpanded) {
        nextExpandedKeys.add(key);
      } else {
        nextExpandedKeys.delete(key);
      }
    });

    const keys = [...nextExpandedKeys];
    setInnerExpandedKeys(keys);
    onExpandAll?.(nextExpanded);
    onExpandedRowsChange?.(keys);
  });

  // For compatibility with antd, create a fresh element when the header renders.
  // Its useEvent wrapper keeps ExpandIcon stable across locale and icon changes.
  const renderExpandAll = React.useCallback(() => {
    const MergedExpandIcon = customizeExpandIcon || DefaultExpandIcon;

    return (
      <MergedExpandIcon
        type="all"
        prefixCls={props.prefixCls}
        expanded={allExpanded}
        expandable={expandableKeys.length > 0}
        onClick={onTriggerExpandAll}
      />
    );
  }, [
    allExpanded,
    customizeExpandIcon,
    expandableKeys.length,
    onTriggerExpandAll,
    props.prefixCls,
  ]);

  // Warning if use `expandedRowRender` and nest children in the same time
  if (
    process.env.NODE_ENV !== 'production' &&
    expandedRowRender &&
    mergedData.some((record: RecordType) => {
      return Array.isArray(record?.[mergedChildrenColumnName]);
    })
  ) {
    warning(false, '`expandedRowRender` should not use with nested Table');
  }

  return [
    expandableConfig,
    expandableType,
    mergedExpandedKeys,
    mergedExpandIcon,
    mergedChildrenColumnName,
    onTriggerExpand,
    showExpandAll && expandableType ? renderExpandAll : undefined,
  ];
}
