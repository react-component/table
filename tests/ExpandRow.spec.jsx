import React from 'react';
import { render, fireEvent, act } from '@testing-library/react';
import { resetWarned, spyElementPrototype } from '@rc-component/util';
import Table from '../src';
import { INTERNAL_HOOKS } from '../src/constant';

describe('Table.Expand', () => {
  const expandedRowRender = () => <p>extra data</p>;

  const sampleColumns = [
    { title: 'Name', dataIndex: 'name', key: 'name' },
    { title: 'Age', dataIndex: 'age', key: 'age' },
  ];

  const sampleData = [
    { key: 0, name: 'Lucy', age: 27 },
    { key: 1, name: 'Jack', age: 28 },
  ];

  const createTable = props => <Table columns={sampleColumns} data={sampleData} {...props} />;

  it('renders expand row correctly', () => {
    resetWarned();
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { container } = render(createTable({ expandedRowRender }));
    expect(container.querySelectorAll('tbody tr')).toHaveLength(2);
    expect(errorSpy).toHaveBeenCalledWith(
      'Warning: expanded related props have been moved into `expandable`.',
    );
    errorSpy.mockRestore();
  });

  it('pass proper parameters to expandedRowRender', () => {
    const rowRender = vi.fn(() => <div>expanded row</div>);
    const expandableProps = props => ({ expandable: { expandedRowRender: rowRender, ...props } });
    const { rerender } = render(createTable(expandableProps()));
    rerender(createTable(expandableProps({ expandedRowKeys: [0] })));
    expect(rowRender).toHaveBeenLastCalledWith(sampleData[0], 0, 1, true);
    rerender(createTable(expandableProps({ expandedRowKeys: [] })));
    expect(rowRender).toHaveBeenLastCalledWith(sampleData[0], 0, 1, false);
  });

  it('force renders expanded rows before expansion', () => {
    const rowRender = vi.fn(record => <div>{record.name} expanded row</div>);
    const { container } = render(
      createTable({
        expandable: {
          expandedRowRender: rowRender,
          forceRender: true,
        },
      }),
    );

    const expandedRows = container.querySelectorAll('.rc-table-expanded-row');

    expect(rowRender).toHaveBeenCalledTimes(2);
    expect(rowRender).toHaveBeenNthCalledWith(1, sampleData[0], 0, 1, false);
    expect(rowRender).toHaveBeenNthCalledWith(2, sampleData[1], 1, 1, false);
    expect(expandedRows).toHaveLength(2);
    expect(expandedRows[0]).toHaveStyle({ display: 'none' });
    expect(expandedRows[1]).toHaveStyle({ display: 'none' });

    fireEvent.click(container.querySelector('.rc-table-row-expand-icon'));

    expect(expandedRows[0]).not.toHaveStyle({ display: 'none' });
    expect(expandedRows[1]).toHaveStyle({ display: 'none' });

    fireEvent.click(container.querySelector('.rc-table-row-expand-icon'));

    expect(expandedRows[0]).toHaveStyle({ display: 'none' });
    expect(expandedRows[1]).toHaveStyle({ display: 'none' });
  });

  it('keeps force-rendered expanded content mounted across expand and collapse', () => {
    const onMount = vi.fn();
    const onUnmount = vi.fn();

    class StatefulContent extends React.Component {
      state = { count: 0 };

      componentDidMount() {
        onMount();
      }

      componentWillUnmount() {
        onUnmount();
      }

      render() {
        return (
          <button
            type="button"
            className="stateful-expanded-content"
            onClick={() => this.setState(({ count }) => ({ count: count + 1 }))}
          >
            {this.state.count}
          </button>
        );
      }
    }

    const { container } = render(
      createTable({
        data: [sampleData[0]],
        expandable: {
          expandedRowRender: () => <StatefulContent />,
          forceRender: true,
        },
      }),
    );

    const expandIcon = container.querySelector('.rc-table-row-expand-icon');
    const content = container.querySelector('.stateful-expanded-content');

    expect(onMount).toHaveBeenCalledTimes(1);
    expect(onUnmount).not.toHaveBeenCalled();

    fireEvent.click(expandIcon);
    fireEvent.click(content);
    expect(content).toHaveTextContent('1');

    fireEvent.click(expandIcon);
    expect(container.querySelector('.stateful-expanded-content')).toBe(content);
    expect(onUnmount).not.toHaveBeenCalled();

    fireEvent.click(expandIcon);
    expect(container.querySelector('.stateful-expanded-content')).toBe(content);
    expect(content).toHaveTextContent('1');
    expect(onMount).toHaveBeenCalledTimes(1);
    expect(onUnmount).not.toHaveBeenCalled();
  });

  it('renders tree row correctly', () => {
    const data = [
      {
        key: 0,
        name: 'Lucy',
        age: 27,
        children: [{ key: 2, name: 'Jim', age: 1 }],
      },
      { key: 1, name: 'Jack', age: 28 },
    ];
    const { container } = render(createTable({ data, expandable: { defaultExpandAllRows: true } }));
    expect(container.querySelectorAll('tbody tr')).toHaveLength(3);
    expect(container.firstChild).toMatchSnapshot();
  });

  it('renders tree row correctly with different children', () => {
    const data = [
      {
        key: 0,
        name: 'Lucy',
        age: 27,
        children: [{ key: 2, name: 'Jim', age: 1 }],
      },
      { key: 1, name: 'Jack', age: 28 },
      { key: 2, name: 'Jack', age: 28, children: null },
      { key: 3, name: 'Jack', age: 28, children: [] },
      { key: 4, name: 'Jack', age: 28, children: undefined },
      { key: 5, name: 'Jack', age: 28, children: false },
    ];
    const { container } = render(createTable({ data }));
    expect(container.firstChild).toMatchSnapshot();
  });

  describe('tree rowExpandable', () => {
    const data = [
      { key: 'allowed', children: [{ key: 'allowed-child' }] },
      {
        key: 'blocked',
        children: [{ key: 'blocked-child', children: [{ key: 'hidden' }] }],
      },
      { key: 'empty', children: [] },
    ];
    const rowExpandable = record => record.key !== 'blocked';

    it('honors rowExpandable for tree data when the predicate changes', () => {
      const expandedRowKeys = ['allowed', 'blocked', 'blocked-child', 'empty'];
      const renderTable = predicate =>
        createTable({ data, expandable: { expandedRowKeys, rowExpandable: predicate } });
      const { container, rerender } = render(renderTable(rowExpandable));
      const row = key => container.querySelector(`[data-row-key="${key}"]`);

      expect(row('allowed-child')).toBeTruthy();
      expect(row('blocked-child')).toBeFalsy();
      expect(row('allowed').querySelector('.rc-table-row-expanded')).toBeTruthy();
      expect(row('blocked').querySelector('.rc-table-row-spaced')).toBeTruthy();
      expect(row('empty').querySelector('.rc-table-row-spaced')).toBeTruthy();

      rerender(renderTable(record => record.key !== 'allowed'));
      expect(row('allowed-child')).toBeFalsy();
      expect(row('hidden')).toBeTruthy();
    });

    it('ignores icon and row clicks for blocked and empty rows', () => {
      const onExpand = vi.fn();
      const onExpandedRowsChange = vi.fn();
      const { container } = render(
        createTable({
          data,
          expandable: { rowExpandable, expandRowByClick: true, onExpand, onExpandedRowsChange },
        }),
      );

      ['blocked', 'empty'].forEach(key => {
        const row = container.querySelector(`[data-row-key="${key}"]`);
        fireEvent.click(row.querySelector('.rc-table-row-expand-icon'));
        fireEvent.click(row);
      });
      expect(onExpand).not.toHaveBeenCalled();
      expect(onExpandedRowsChange).not.toHaveBeenCalled();

      fireEvent.click(container.querySelector('[data-row-key="allowed"]'));
      expect(onExpand).toHaveBeenCalledWith(true, data[0]);
      expect(onExpandedRowsChange).toHaveBeenCalledWith(['allowed']);
      expect(container.querySelector('[data-row-key="allowed-child"]')).toBeTruthy();
    });

    it('guards custom icons even if they always forward clicks', () => {
      const onExpand = vi.fn();
      const { container } = render(
        createTable({
          data,
          components: {
            ExpandIcon: ({ expanded, onClick }) => (
              <button type="button" aria-expanded={expanded} onClick={onClick} />
            ),
          },
          expandable: { expandedRowKeys: ['blocked', 'empty'], rowExpandable, onExpand },
        }),
      );

      const icon = key => container.querySelector(`[data-row-key="${key}"] button`);
      const blocked = icon('blocked');
      const empty = icon('empty');
      fireEvent.click(blocked);
      fireEvent.click(empty);
      expect(onExpand).not.toHaveBeenCalled();
      expect(blocked).toHaveAttribute('aria-expanded', 'false');
      expect(empty).toHaveAttribute('aria-expanded', 'false');
      fireEvent.click(icon('allowed'));
      expect(onExpand).toHaveBeenCalledWith(true, data[0]);
    });

    it('honors rowExpandable when expanding all tree rows by default', () => {
      const onExpandedRowsChange = vi.fn();
      const { container } = render(
        createTable({
          data,
          expandable: { defaultExpandAllRows: true, rowExpandable, onExpandedRowsChange },
        }),
      );

      expect(container.querySelector('[data-row-key="allowed-child"]')).toBeTruthy();
      expect(container.querySelector('[data-row-key="blocked-child"]')).toBeFalsy();
      fireEvent.click(container.querySelector('.rc-table-row-expanded'));
      expect(onExpandedRowsChange).toHaveBeenCalledWith([]);
    });

    it('updates showExpandAll for custom children and prunes blocked subtrees', () => {
      const tree = [
        {
          key: 'root',
          list: [
            { key: 'blocked', list: [{ key: 'child', list: [{ key: 'hidden' }] }] },
            { key: 'allowed', list: [{ key: 'visible' }] },
            { key: 'empty', list: [] },
          ],
        },
      ];
      const onExpandedRowsChange = vi.fn();
      const renderTable = predicate =>
        createTable({
          data: tree,
          expandable: {
            childrenColumnName: 'list',
            showExpandAll: true,
            rowExpandable: predicate,
            onExpandedRowsChange,
          },
        });
      const { container, rerender } = render(createTable({ data: tree }));
      rerender(renderTable(rowExpandable));
      const icon = container.querySelector('thead button');
      expect(icon).toBeTruthy();

      fireEvent.click(icon);
      expect(onExpandedRowsChange).toHaveBeenLastCalledWith(['root', 'allowed']);
      expect(container.querySelector('[data-row-key="visible"]')).toBeTruthy();
      expect(container.querySelector('[data-row-key="child"]')).toBeFalsy();
      expect(icon).toHaveAttribute('aria-expanded', 'true');

      fireEvent.click(icon);
      rerender(renderTable(record => record.key !== 'allowed'));
      fireEvent.click(icon);
      expect(onExpandedRowsChange).toHaveBeenLastCalledWith(['root', 'blocked', 'child']);
      expect(container.querySelector('[data-row-key="hidden"]')).toBeTruthy();
      expect(container.querySelector('[data-row-key="visible"]')).toBeFalsy();
    });
  });

  it('not use nest when children is invalidate', () => {
    const data = [
      { key: 2, name: 'Jack', age: 28, children: null },
      { key: 4, name: 'Jack', age: 28, children: undefined },
      { key: 5, name: 'Jack', age: 28, children: false },
    ];
    const { container } = render(createTable({ data }));
    expect(container.firstChild).toMatchSnapshot();
  });

  it('childrenColumnName', () => {
    const data = [
      {
        key: 0,
        name: 'Lucy',
        age: 27,
        list: [{ key: 2, name: 'Jim', age: 1 }],
      },
      { key: 1, name: 'Jack', age: 28 },
    ];
    const { container } = render(
      createTable({ data, expandable: { defaultExpandAllRows: true, childrenColumnName: 'list' } }),
    );
    expect(container.querySelectorAll('tbody tr')).toHaveLength(3);
    expect(container.firstChild).toMatchSnapshot();
  });

  describe('renders fixed column correctly', () => {
    let domSpy;

    beforeAll(() => {
      domSpy = spyElementPrototype(HTMLDivElement, 'offsetWidth', {
        get: () => 1128,
      });
    });

    afterAll(() => {
      domSpy.mockRestore();
    });

    it('work', () => {
      const columns = [
        { title: 'Name', dataIndex: 'name', key: 'name', fixed: true },
        { title: 'Age', dataIndex: 'age', key: 'age' },
        { title: 'Gender', dataIndex: 'gender', key: 'gender', fixed: 'right' },
      ];
      const data = [
        { key: 0, name: 'Lucy', age: 27, gender: 'F' },
        { key: 1, name: 'Jack', age: 28, gender: 'M' },
      ];
      const { container, rerender } = render(
        createTable({
          columns,
          data,
          scroll: { x: 903 },
          expandable: { expandedRowRender, defaultExpandAllRows: true },
        }),
      );
      act(() => {
        // 模拟 ResizeObserver onResize 回调
        const resizeObserver = container.querySelector('ResizeObserver');
        if (resizeObserver && resizeObserver.onResize) {
          resizeObserver.onResize({ width: 1128 });
        }
      });
      rerender(
        createTable({
          columns,
          data,
          scroll: { x: 903 },
          expandable: { expandedRowRender, defaultExpandAllRows: true },
        }),
      );
      expect(container.firstChild).toMatchSnapshot();
    });
  });

  it('work in expandable fix', () => {
    const columns = [
      { title: 'Name', dataIndex: 'name', key: 'name' },
      { title: 'Age', dataIndex: 'age', key: 'age' },
      { title: 'Gender', dataIndex: 'gender', key: 'gender' },
    ];
    const data = [
      { key: 0, name: 'Lucy', age: 27, gender: 'F' },
      { key: 1, name: 'Jack', age: 28, gender: 'M' },
    ];
    const { container, rerender } = render(
      createTable({
        columns,
        data,
        scroll: { x: 903 },
        expandable: { expandedRowRender, fixed: true },
      }),
    );
    const { container: container2, rerender: rerender2 } = render(
      createTable({
        columns,
        data,
        scroll: { x: 903 },
        expandable: { expandedRowRender, fixed: true, expandIconColumnIndex: 3 },
      }),
    );
    expect(container.firstChild).toMatchSnapshot();
    expect(container2.firstChild).toMatchSnapshot();
  });

  it('does not crash if scroll is not set', () => {
    const columns = [
      { title: 'Name', dataIndex: 'name', key: 'name' },
      { title: 'Age', dataIndex: 'age', key: 'age' },
      { title: 'Gender', dataIndex: 'gender', key: 'gender' },
    ];
    const data = [
      { key: 0, name: 'Lucy', age: 27, gender: 'F' },
      { key: 1, name: 'Jack', age: 28, gender: 'M' },
    ];
    const { container, rerender } = render(
      createTable({
        columns,
        data,
        scroll: {},
        expandable: { expandedRowRender, fixed: true },
      }),
    );
    const { container: container2, rerender: rerender2 } = render(
      createTable({
        columns,
        data,
        expandable: { expandedRowRender, fixed: true },
      }),
    );
    expect(container.firstChild).toMatchSnapshot();
    expect(container2.firstChild).toMatchSnapshot();
  });

  it('expandable fix not when expandIconColumnIndex', () => {
    const columns = [
      { title: 'Name', dataIndex: 'name', key: 'name' },
      { title: 'Age', dataIndex: 'age', key: 'age' },
      { title: 'Gender', dataIndex: 'gender', key: 'gender' },
    ];
    const data = [
      { key: 0, name: 'Lucy', age: 27, gender: 'F' },
      { key: 1, name: 'Jack', age: 28, gender: 'M' },
    ];
    const { container } = render(
      createTable({
        columns,
        data,
        scroll: { x: 903 },
        expandable: { expandedRowRender, fixed: 'left', expandIconColumnIndex: 1 },
      }),
    );
    const { container: container2 } = render(
      createTable({
        columns,
        data,
        scroll: { x: 903 },
        expandable: { expandedRowRender, fixed: true, expandIconColumnIndex: 1 },
      }),
    );
    const { container: container3 } = render(
      createTable({
        columns,
        data,
        scroll: { x: 903 },
        expandable: { expandedRowRender, fixed: 'right', expandIconColumnIndex: 2 },
      }),
    );
    expect(container.querySelectorAll('.rc-table-has-fix-start').length).toBe(0);
    expect(container2.querySelectorAll('.rc-table-has-fix-start').length).toBe(0);
    expect(container3.querySelectorAll('.rc-table-has-fix-end').length).toBe(0);
  });

  it('fixed in expandable', () => {
    const columns = [
      { title: 'Name', dataIndex: 'name', key: 'name' },
      { title: 'Age', dataIndex: 'age', key: 'age' },
      { title: 'Gender', dataIndex: 'gender', key: 'gender' },
    ];
    const data = [
      { key: 0, name: 'Lucy', age: 27, gender: 'F' },
      { key: 1, name: 'Jack', age: 28, gender: 'M' },
    ];
    const { container } = render(
      createTable({
        columns,
        data,
        scroll: { x: 903 },
        expandable: { expandedRowRender, fixed: 'left' },
      }),
    );
    const { container: container2 } = render(
      createTable({
        columns,
        data,
        scroll: { x: 903 },
        expandable: { expandedRowRender, fixed: true },
      }),
    );
    const { container: container3 } = render(
      createTable({
        columns,
        data,
        scroll: { x: 903 },
        expandable: { expandedRowRender, fixed: 'right' },
      }),
    );
    expect(container.querySelector('.rc-table-has-fix-start')).toBeTruthy();
    expect(container2.querySelector('.rc-table-has-fix-start')).toBeTruthy();
    expect(container3.querySelector('.rc-table-has-fix-end')).toBeTruthy();
  });

  describe('config expand column index', () => {
    it('not show EXPAND_COLUMN if expandable is false', () => {
      resetWarned();
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

      const { container } = render(
        createTable({
          columns: [...sampleColumns, Table.EXPAND_COLUMN],
        }),
      );

      expect(container.querySelectorAll('.rc-table-row-expand-icon-cell')).toHaveLength(0);

      expect(errorSpy).toHaveBeenCalledWith(
        'Warning: `expandable` is not config but there exist `EXPAND_COLUMN` in `columns`.',
      );
      errorSpy.mockRestore();
    });

    it('renders expand icon to the specify column', () => {
      resetWarned();
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

      const { container } = render(
        createTable({
          expandable: {
            expandedRowRender,
            expandIconColumnIndex: 1,
          },
        }),
      );
      expect(
        container
          .querySelectorAll('tbody tr td')[1]
          .classList.contains('rc-table-row-expand-icon-cell'),
      ).toBeTruthy();

      expect(errorSpy).toHaveBeenCalledWith(
        'Warning: `expandIconColumnIndex` is deprecated. Please use `Table.EXPAND_COLUMN` in `columns` instead.',
      );
      errorSpy.mockRestore();
    });

    it('order with EXPAND_COLUMN', () => {
      const { container } = render(
        createTable({
          columns: [...sampleColumns, Table.EXPAND_COLUMN],
          expandable: {
            expandedRowRender,
          },
        }),
      );

      expect(
        container
          .querySelectorAll('tbody tr td')[2]
          .classList.contains('rc-table-row-expand-icon-cell'),
      ).toBeTruthy();
    });

    it('de-duplicate of EXPAND_COLUMN', () => {
      resetWarned();
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

      const { container } = render(
        createTable({
          columns: [Table.EXPAND_COLUMN, ...sampleColumns, Table.EXPAND_COLUMN],
          expandable: {
            expandedRowRender,
          },
        }),
      );

      expect(
        container
          .querySelectorAll('tbody tr td')[0]
          .classList.contains('rc-table-row-expand-icon-cell'),
      ).toBeTruthy();
      expect(container.querySelectorAll('tbody tr')[0].querySelectorAll('td')).toHaveLength(3);

      expect(errorSpy).toHaveBeenCalledWith(
        'Warning: There exist more than one `EXPAND_COLUMN` in `columns`.',
      );

      errorSpy.mockRestore();
    });
  });

  describe('hide expandColumn', () => {
    // https://github.com/ant-design/ant-design/issues/24129
    it('should not render expand icon column when expandIconColumnIndex is negative', () => {
      const { container } = render(
        createTable({
          expandable: {
            expandedRowRender,
            expandIconColumnIndex: -1,
          },
        }),
      );
      expect(container.querySelectorAll('.rc-table-row-expand-icon-cell')).toHaveLength(0);
    });

    it('showExpandColumn = false', () => {
      const { container } = render(
        createTable({
          expandable: {
            expandedRowRender,
            showExpandColumn: false,
          },
        }),
      );
      expect(container.querySelectorAll('.rc-table-row-expand-icon-cell')).toHaveLength(0);
    });
  });

  it('supports deprecated expandable.expandIcon as a fallback', () => {
    function CustomExpandIcon(props) {
      return (
        <a className="expand-row-icon" onClick={e => props.onExpand(props.record, e)}>
          <i className="some-class" />
        </a>
      );
    }
    const { container } = render(
      createTable({
        expandable: {
          expandedRowRender,
          expandIcon: ({ onExpand, record }) => (
            <CustomExpandIcon onExpand={onExpand} record={record} />
          ),
        },
      }),
    );
    expect(container.querySelector('a.expand-row-icon')).toBeTruthy();
  });

  it('uses components.ExpandIcon for nested rows', () => {
    const data = [{ key: 0, name: 'Lucy', children: [{ key: 1, name: 'Jack' }] }];
    const { container } = render(
      createTable({
        data,
        components: {
          ExpandIcon: ({ type, record, onClick }) =>
            type === 'row' ? (
              <button
                type="button"
                className="expand-row-icon"
                data-record-key={record.key}
                onClick={onClick}
              />
            ) : null,
        },
      }),
    );

    const expandIcon = container.querySelector('.expand-row-icon');
    expect(expandIcon).toHaveAttribute('data-record-key', '0');

    fireEvent.click(expandIcon);
    expect(container.querySelectorAll('tbody tr')).toHaveLength(2);
  });

  it('expand all rows by default', () => {
    const { container } = render(
      createTable({
        expandedRowRender,
        defaultExpandAllRows: true,
      }),
    );
    expect(container.querySelectorAll('tbody tr')).toHaveLength(4);
  });

  it('expand rows by defaultExpandedRowKeys', () => {
    const { container } = render(
      createTable({
        expandable: {
          expandedRowRender,
          defaultExpandedRowKeys: [1],
        },
      }),
    );
    expect(container.querySelectorAll('tbody tr')).toHaveLength(3);
    expect(
      container.querySelectorAll('tbody tr')[2].classList.contains('rc-table-expanded-row'),
    ).toBeTruthy();
  });

  it('controlled by expandedRowKeys', () => {
    const { container, rerender } = render(
      createTable({
        expandedRowRender,
        expandedRowKeys: [0],
      }),
    );
    expect(container.querySelectorAll('tbody tr')).toHaveLength(3);
    expect(
      container.querySelectorAll('tbody tr')[1].classList.contains('rc-table-expanded-row'),
    ).toBeTruthy();

    rerender(createTable({ expandedRowRender, expandedRowKeys: [1] }));
    expect(container.querySelectorAll('tbody tr')).toHaveLength(4);
    expect(
      container.querySelectorAll('tbody tr')[1].classList.contains('rc-table-expanded-row'),
    ).toBeTruthy();
    expect(container.querySelectorAll('tbody tr')[1].style.display).toEqual('none');
    expect(
      container.querySelectorAll('tbody tr')[3].classList.contains('rc-table-expanded-row'),
    ).toBeTruthy();
  });

  it('renders expend row class correctly', () => {
    const expandedRowClassName = vi.fn().mockReturnValue('expand-row-test-class-name');
    const { container } = render(
      createTable({
        expandable: {
          expandedRowRender,
          expandedRowKeys: [0],
          expandedRowClassName,
        },
      }),
    );

    expect(
      container.querySelectorAll('tbody tr')[1].classList.contains('expand-row-test-class-name'),
    ).toBeTruthy();
  });

  it("renders expend row class correctly when it's string", () => {
    const expandedRowClassName = 'expand-row-test-str-class-name';
    const { container } = render(
      createTable({
        expandable: {
          expandedRowRender,
          expandedRowKeys: [0],
          expandedRowClassName,
        },
      }),
    );

    expect(
      container.querySelectorAll('tbody tr')[1].classList.contains(expandedRowClassName),
    ).toBeTruthy();
  });

  it('renders expend row class correctly using children without expandedRowRender', () => {
    const expandedRowClassName = vi.fn().mockReturnValue('expand-row-test-class-name');

    const _data = [{ ...sampleData[0], children: [sampleData[1]] }];

    const { container } = render(
      createTable({
        data: _data,
        expandable: {
          expandedRowKeys: [0],
          expandedRowClassName,
        },
      }),
    );

    expect(
      container.querySelectorAll('tbody tr')[1].classList.contains('expand-row-test-class-name'),
    ).toBeTruthy();
  });

  it('renders expend column title', () => {
    const { container } = render(
      createTable({
        expandable: {
          expandedRowRender,
          columnTitle: 'column title',
        },
      }),
    );

    expect(
      container
        .querySelectorAll('thead tr th')[0]
        .classList.contains('rc-table-row-expand-icon-cell'),
    ).toBeTruthy();
    expect(container.querySelectorAll('thead tr th')[0].innerHTML).toContain('column title');
  });

  describe('expand all', () => {
    const ExpandIcon = ({ type, record, expanded, expandable, onClick }) => (
      <button
        type="button"
        className={type === 'all' ? 'expand-all-icon' : 'expand-row-icon'}
        data-record-key={record?.key}
        data-expanded={expanded}
        disabled={!expandable}
        onClick={onClick}
      />
    );

    it('uses components.ExpandIcon for row and expand all controls', () => {
      const { container } = render(
        createTable({
          components: { ExpandIcon },
          expandable: {
            expandedRowRender,
            showExpandAll: true,
            expandIcon: () => <span className="legacy-expand-icon" />,
          },
        }),
      );

      const expandAllIcon = container.querySelector('.expand-all-icon');
      const rowIcons = container.querySelectorAll('.expand-row-icon');

      expect(container.querySelectorAll('thead .expand-all-icon')).toHaveLength(1);
      expect(expandAllIcon).not.toHaveAttribute('data-record-key');
      expect(rowIcons).toHaveLength(2);
      expect(rowIcons[0]).toHaveAttribute('data-record-key', '0');
      expect(rowIcons[1]).toHaveAttribute('data-record-key', '1');
      expect(container.querySelector('.legacy-expand-icon')).toBeFalsy();

      fireEvent.click(rowIcons[0]);
      expect(container.querySelectorAll('.rc-table-expanded-row')).toHaveLength(1);

      fireEvent.click(expandAllIcon);
      expect(container.querySelectorAll('.rc-table-expanded-row')).toHaveLength(2);
    });

    it('renders an accessible default expand all icon only when enabled', () => {
      const { container, rerender } = render(
        createTable({
          expandable: {
            expandedRowRender,
          },
        }),
      );

      expect(
        container.querySelector('thead .rc-table-row-expand-icon-cell .rc-table-row-expand-icon'),
      ).toBeFalsy();

      rerender(
        createTable({
          expandable: {
            expandedRowRender,
            showExpandAll: true,
          },
        }),
      );

      const icon = container.querySelector(
        'thead .rc-table-row-expand-icon-cell .rc-table-row-expand-icon',
      );
      expect(icon.tagName).toBe('BUTTON');
      expect(icon).toHaveAttribute('type', 'button');
      expect(icon).toHaveAttribute('aria-expanded', 'false');
      expect(icon).toHaveAccessibleName('Expand all rows');
      expect(icon.classList.contains('rc-table-row-collapsed')).toBeTruthy();

      icon.focus();
      expect(icon).toHaveFocus();

      fireEvent.keyDown(icon, { key: 'Enter', code: 'Enter' });
      fireEvent.click(icon, { detail: 0 });
      fireEvent.keyUp(icon, { key: 'Enter', code: 'Enter' });
      expect(icon).toHaveAttribute('aria-expanded', 'true');
      expect(icon).toHaveAccessibleName('Collapse all rows');
      expect(icon.classList.contains('rc-table-row-expanded')).toBeTruthy();
    });

    it('renders a spaced expand all icon when no rows are expandable', () => {
      const { container } = render(
        createTable({
          expandable: {
            expandedRowRender,
            showExpandAll: true,
            rowExpandable: () => false,
          },
        }),
      );

      expect(
        container.querySelector(
          'thead .rc-table-row-expand-icon-cell .rc-table-row-expand-icon.rc-table-row-spaced',
        ),
      ).toBeTruthy();
    });

    it('ignores custom expand all triggers when no rows are expandable', () => {
      const onExpandAll = vi.fn();
      const onExpandedRowsChange = vi.fn();
      const { container } = render(
        createTable({
          components: {
            ExpandIcon: ({ type, expandable, onClick }) =>
              type === 'all' ? (
                <button
                  type="button"
                  className="expand-all-icon"
                  data-expandable={expandable}
                  onClick={onClick}
                />
              ) : null,
          },
          expandable: {
            expandedRowRender,
            showExpandAll: true,
            rowExpandable: () => false,
            onExpandAll,
            onExpandedRowsChange,
          },
        }),
      );

      const icon = container.querySelector('.expand-all-icon');
      expect(icon.getAttribute('data-expandable')).toBe('false');

      fireEvent.click(icon);
      expect(onExpandAll).not.toHaveBeenCalled();
      expect(onExpandedRowsChange).not.toHaveBeenCalled();
    });

    it('expands and collapses all rows from the expand column header', () => {
      const onExpandAll = vi.fn();
      const onExpandedRowsChange = vi.fn();
      const { container } = render(
        createTable({
          components: { ExpandIcon },
          expandable: {
            expandedRowRender,
            showExpandAll: true,
            onExpandAll,
            onExpandedRowsChange,
          },
        }),
      );

      const icon = container.querySelector('.expand-all-icon');
      expect(icon.getAttribute('data-expanded')).toBe('false');

      fireEvent.click(icon);
      expect(icon.getAttribute('data-expanded')).toBe('true');
      expect(onExpandAll).toHaveBeenLastCalledWith(true);
      expect(onExpandedRowsChange).toHaveBeenLastCalledWith([0, 1]);
      expect(
        [...container.querySelectorAll('.rc-table-expanded-row')].every(
          row => row.style.display === '',
        ),
      ).toBeTruthy();

      fireEvent.click(icon);
      expect(icon.getAttribute('data-expanded')).toBe('false');
      expect(onExpandAll).toHaveBeenLastCalledWith(false);
      expect(onExpandedRowsChange).toHaveBeenLastCalledWith([]);
      expect(
        [...container.querySelectorAll('.rc-table-expanded-row')].every(
          row => row.style.display === 'none',
        ),
      ).toBeTruthy();
    });

    it('only expands rows allowed by rowExpandable', () => {
      const onExpandAll = vi.fn();
      const onExpandedRowsChange = vi.fn();
      const { container } = render(
        createTable({
          components: { ExpandIcon },
          expandable: {
            expandedRowRender,
            showExpandAll: true,
            onExpandAll,
            onExpandedRowsChange,
            rowExpandable: ({ key }) => key === 1,
          },
        }),
      );

      fireEvent.click(container.querySelector('.expand-all-icon'));

      expect(onExpandAll).toHaveBeenCalledWith(true);
      expect(onExpandedRowsChange).toHaveBeenCalledWith([1]);
    });

    it('does not rescan data for unstable rowExpandable callbacks', () => {
      const onExpandAll = vi.fn();
      const onExpandedRowsChange = vi.fn();
      const renderTable = (data, rowExpandable) =>
        createTable({
          data,
          components: { ExpandIcon },
          expandable: {
            expandedRowRender,
            showExpandAll: true,
            rowExpandable,
            onExpandAll,
            onExpandedRowsChange,
          },
        });

      const rowExpandable = vi.fn(({ key }) => key === 1);
      const { container, rerender } = render(renderTable(sampleData, rowExpandable));
      expect(rowExpandable).toHaveBeenCalled();

      const nextRowExpandable = vi.fn(({ key }) => key === 1);
      rerender(renderTable(sampleData, nextRowExpandable));
      // Rows still evaluate the latest predicate once each without an additional full-data scan.
      expect(nextRowExpandable).toHaveBeenCalledTimes(sampleData.length);

      const filteredData = sampleData.filter(({ key }) => key === 1);
      const filteredRowExpandable = vi.fn(() => true);
      rerender(renderTable(filteredData, filteredRowExpandable));
      expect(filteredRowExpandable).toHaveBeenCalledWith(sampleData[1]);

      fireEvent.click(container.querySelector('.expand-all-icon'));
      expect(onExpandAll).toHaveBeenLastCalledWith(true);
      expect(onExpandedRowsChange).toHaveBeenLastCalledWith([1]);
    });

    it('supports controlled expandedRowKeys and preserves unrelated keys', () => {
      const onExpandedRowsChange = vi.fn();
      const expandable = {
        expandedRowRender,
        showExpandAll: true,
        onExpandedRowsChange,
      };
      const { container, rerender } = render(
        createTable({
          components: { ExpandIcon },
          expandable: {
            ...expandable,
            expandedRowKeys: [10],
          },
        }),
      );

      const icon = container.querySelector('.expand-all-icon');
      fireEvent.click(icon);
      expect(onExpandedRowsChange).toHaveBeenLastCalledWith([10, 0, 1]);
      expect(icon.getAttribute('data-expanded')).toBe('false');

      rerender(
        createTable({
          components: { ExpandIcon },
          expandable: {
            ...expandable,
            expandedRowKeys: [10, 0, 1],
          },
        }),
      );
      expect(icon.getAttribute('data-expanded')).toBe('true');

      fireEvent.click(icon);
      expect(onExpandedRowsChange).toHaveBeenLastCalledWith([10]);
    });

    it('provides the expand all icon to columnTitle render props', () => {
      const columnTitle = vi.fn(({ expandIcon }) => (
        <div className="custom-expand-title">
          {expandIcon}
          <span>Details</span>
        </div>
      ));
      const { container } = render(
        createTable({
          components: { ExpandIcon },
          expandable: {
            expandedRowRender,
            showExpandAll: true,
            columnTitle,
          },
        }),
      );

      expect(columnTitle).toHaveBeenCalledWith({ expandIcon: expect.anything() });
      expect(container.querySelector('.custom-expand-title .expand-all-icon')).toBeTruthy();
      expect(container.querySelector('.custom-expand-title').textContent).toContain('Details');
    });

    describe('nested rows', () => {
      const nestData = [
        {
          key: 0,
          name: 'Lucy',
          age: 27,
          children: [
            { key: 2, name: 'Jim', age: 1, children: [{ key: 4, name: 'Tom', age: 2 }] },
            { key: 3, name: 'Lily', age: 3 },
          ],
        },
        { key: 1, name: 'Jack', age: 28 },
      ];

      const getHeaderCells = container => [...container.querySelectorAll('thead th')];

      it('renders an accessible default expand all icon in the header of the icon column', () => {
        const { container, rerender } = render(createTable({ data: nestData }));
        expect(container.querySelector('thead .rc-table-row-expand-icon')).toBeFalsy();

        rerender(createTable({ data: nestData, expandable: { showExpandAll: true } }));

        const [nameCell, ageCell] = getHeaderCells(container);
        const icon = nameCell.querySelector('.rc-table-row-expand-icon');
        expect(nameCell).toHaveClass('rc-table-cell-with-append');
        expect(nameCell.firstChild).toBe(icon);
        expect(nameCell).toHaveTextContent('Name');
        expect(ageCell.querySelector('.rc-table-row-expand-icon')).toBeFalsy();
        expect(container.querySelector('.rc-table-row-expand-icon-cell')).toBeFalsy();

        expect(icon.tagName).toBe('BUTTON');
        expect(icon).toHaveAttribute('aria-expanded', 'false');
        expect(icon).toHaveAccessibleName('Expand all rows');

        fireEvent.click(icon);
        expect(icon).toHaveAttribute('aria-expanded', 'true');
        expect(icon).toHaveAccessibleName('Collapse all rows');
      });

      it('expands and collapses the nested rows of every level', () => {
        const onExpand = vi.fn();
        const onExpandAll = vi.fn();
        const onExpandedRowsChange = vi.fn();
        const { container } = render(
          createTable({
            data: nestData,
            components: { ExpandIcon },
            expandable: { showExpandAll: true, onExpand, onExpandAll, onExpandedRowsChange },
          }),
        );

        const icon = container.querySelector('.expand-all-icon');
        expect(icon).not.toHaveAttribute('data-record-key');
        expect(icon.getAttribute('data-expanded')).toBe('false');
        expect(container.querySelectorAll('tbody tr')).toHaveLength(2);

        fireEvent.click(icon);
        expect(icon.getAttribute('data-expanded')).toBe('true');
        expect(container.querySelectorAll('tbody tr')).toHaveLength(5);
        expect(onExpandAll).toHaveBeenLastCalledWith(true);
        expect(onExpandedRowsChange).toHaveBeenLastCalledWith([0, 2]);

        fireEvent.click(icon);
        expect(icon.getAttribute('data-expanded')).toBe('false');
        expect(container.querySelectorAll('tbody tr')).toHaveLength(2);
        expect(onExpandAll).toHaveBeenLastCalledWith(false);
        expect(onExpandedRowsChange).toHaveBeenLastCalledWith([]);

        expect(onExpand).not.toHaveBeenCalled();
      });

      it('shows expand all until the nested rows of every level are expanded', () => {
        const onExpandedRowsChange = vi.fn();
        const { container } = render(
          createTable({
            data: nestData,
            components: { ExpandIcon },
            expandable: { showExpandAll: true, onExpandedRowsChange },
          }),
        );

        const icon = container.querySelector('.expand-all-icon');

        // Only the first level
        fireEvent.click(container.querySelector('.expand-row-icon[data-record-key="0"]'));
        expect(container.querySelectorAll('tbody tr')).toHaveLength(4);
        expect(icon.getAttribute('data-expanded')).toBe('false');

        fireEvent.click(icon);
        expect(container.querySelectorAll('tbody tr')).toHaveLength(5);
        expect(icon.getAttribute('data-expanded')).toBe('true');
        expect(onExpandedRowsChange).toHaveBeenLastCalledWith([0, 2]);

        // Collapse a row of the second level
        fireEvent.click(container.querySelector('.expand-row-icon[data-record-key="2"]'));
        expect(icon.getAttribute('data-expanded')).toBe('false');
      });

      it('supports controlled expandedRowKeys and preserves unrelated keys', () => {
        const onExpandedRowsChange = vi.fn();
        const renderTable = expandedRowKeys =>
          createTable({
            data: nestData,
            components: { ExpandIcon },
            expandable: { showExpandAll: true, onExpandedRowsChange, expandedRowKeys },
          });
        const { container, rerender } = render(renderTable([10]));

        const icon = container.querySelector('.expand-all-icon');
        fireEvent.click(icon);
        expect(onExpandedRowsChange).toHaveBeenLastCalledWith([10, 0, 2]);
        expect(icon.getAttribute('data-expanded')).toBe('false');
        expect(container.querySelectorAll('tbody tr')).toHaveLength(2);

        rerender(renderTable([10, 0, 2]));
        expect(icon.getAttribute('data-expanded')).toBe('true');
        expect(container.querySelectorAll('tbody tr')).toHaveLength(5);

        fireEvent.click(icon);
        expect(onExpandedRowsChange).toHaveBeenLastCalledWith([10]);
      });

      it('supports childrenColumnName', () => {
        const onExpandedRowsChange = vi.fn();
        const { container } = render(
          createTable({
            data: [
              {
                key: 0,
                name: 'Lucy',
                age: 27,
                list: [{ key: 2, name: 'Jim', age: 1, list: [{ key: 3, name: 'Tom', age: 2 }] }],
              },
              // `children` is not the children column here
              { key: 1, name: 'Jack', age: 28, children: [{ key: 4, name: 'Lily', age: 3 }] },
            ],
            components: { ExpandIcon },
            expandable: { showExpandAll: true, childrenColumnName: 'list', onExpandedRowsChange },
          }),
        );

        fireEvent.click(container.querySelector('.expand-all-icon'));
        expect(onExpandedRowsChange).toHaveBeenLastCalledWith([0, 2]);
        expect(container.querySelectorAll('tbody tr')).toHaveLength(4);
      });

      it('expands the same rows as the row icons', () => {
        const onExpandedRowsChange = vi.fn();
        const { container } = render(
          createTable({
            data: [
              { key: 0, name: 'Lucy', age: 27, children: [{ key: 6, name: 'Jim', age: 1 }] },
              { key: 1, name: 'Jack', age: 28 },
              { key: 2, name: 'Jack', age: 28, children: null },
              { key: 3, name: 'Jack', age: 28, children: [] },
              { key: 4, name: 'Jack', age: 28, children: undefined },
              { key: 5, name: 'Jack', age: 28, children: false },
              { key: 7, name: 'Jack', age: 28, children: 1 },
            ],
            components: { ExpandIcon },
            expandable: { showExpandAll: true, onExpandedRowsChange },
          }),
        );

        const expandableKeys = [
          ...container.querySelectorAll('.expand-row-icon:not(:disabled)'),
        ].map(icon => Number(icon.getAttribute('data-record-key')));
        expect(expandableKeys).not.toHaveLength(0);

        fireEvent.click(container.querySelector('.expand-all-icon'));
        expect(onExpandedRowsChange).toHaveBeenLastCalledWith(expandableKeys);
        expect(container.querySelector('.expand-all-icon').getAttribute('data-expanded')).toBe(
          'true',
        );
      });

      it('does not render the expand all icon without nested rows', () => {
        const { container } = render(createTable({ expandable: { showExpandAll: true } }));

        expect(container.querySelector('thead .rc-table-row-expand-icon')).toBeFalsy();
        expect(container.querySelector('.rc-table-cell-with-append')).toBeFalsy();
      });

      it('renders a spaced expand all icon when no nested row is expandable', () => {
        const onExpandAll = vi.fn();
        const { container } = render(
          createTable({
            internalHooks: INTERNAL_HOOKS,
            expandable: { __PARENT_RENDER_ICON__: true, showExpandAll: true, onExpandAll },
          }),
        );

        const icon = container.querySelector('thead .rc-table-row-expand-icon');
        expect(icon).toHaveClass('rc-table-row-spaced');
        expect(container.querySelectorAll('tbody .rc-table-row-spaced')).toHaveLength(2);

        fireEvent.click(icon);
        expect(onExpandAll).not.toHaveBeenCalled();
      });

      it('follows expandIconColumnIndex', () => {
        const { container, rerender } = render(
          createTable({
            data: nestData,
            components: { ExpandIcon },
            expandable: { showExpandAll: true, expandIconColumnIndex: 1 },
          }),
        );

        const [nameCell, ageCell] = getHeaderCells(container);
        expect(nameCell.querySelector('.expand-all-icon')).toBeFalsy();
        expect(ageCell.querySelector('.expand-all-icon')).toBeTruthy();
        expect(container.querySelector('tbody td:nth-child(2) .expand-row-icon')).toBeTruthy();

        // Row icons are hidden
        rerender(
          createTable({
            data: nestData,
            components: { ExpandIcon },
            expandable: { showExpandAll: true, showExpandColumn: false },
          }),
        );
        expect(container.querySelector('.expand-row-icon')).toBeFalsy();
        expect(container.querySelector('.expand-all-icon')).toBeFalsy();
      });

      it('renders the expand all icon in the leaf header of grouped columns', () => {
        const { container } = render(
          createTable({
            data: nestData,
            columns: [
              { title: 'Group', key: 'group', children: sampleColumns },
              { title: 'Address', dataIndex: 'address', key: 'address' },
            ],
            components: { ExpandIcon },
            expandable: { showExpandAll: true },
          }),
        );

        expect(container.querySelectorAll('.expand-all-icon')).toHaveLength(1);

        const headerCell = container.querySelector('.expand-all-icon').closest('th');
        expect(headerCell).toHaveTextContent('Name');
        expect(headerCell.parentElement).toBe(container.querySelectorAll('thead tr')[1]);
      });

      describe('renders the expand all icon in the header which spans the icon column', () => {
        const mergedColumns = (userColumn, hiddenColumn, userFirst) => {
          const columns = [
            { title: 'User', dataIndex: 'name', key: 'name', ...userColumn },
            { title: 'Hidden', dataIndex: 'age', key: 'age', ...hiddenColumn },
          ];

          return [
            ...(userFirst ? columns : columns.reverse()),
            { title: 'Address', dataIndex: 'address', key: 'address' },
          ];
        };

        it.each([
          ['colSpan', 1, mergedColumns({ colSpan: 2 }, { colSpan: 0 }, true)],
          ['colSpan of the next column', 0, mergedColumns({ colSpan: 2 }, { colSpan: 0 }, false)],
          [
            'onHeaderCell',
            1,
            mergedColumns(
              { onHeaderCell: () => ({ colSpan: 2 }) },
              { onHeaderCell: () => ({ colSpan: 0 }) },
              true,
            ),
          ],
          [
            'onHeaderCell of the next column',
            0,
            mergedColumns(
              { onHeaderCell: () => ({ colSpan: 2 }) },
              { onHeaderCell: () => ({ colSpan: 0 }) },
              false,
            ),
          ],
        ])('merged by %s', (_, expandIconColumnIndex, columns) => {
          const { container } = render(
            createTable({
              data: nestData,
              columns,
              components: { ExpandIcon },
              expandable: { showExpandAll: true, expandIconColumnIndex },
            }),
          );

          const [userCell, addressCell] = getHeaderCells(container);
          expect(getHeaderCells(container)).toHaveLength(2);
          expect(userCell).toHaveTextContent('User');
          expect(userCell.querySelector('.expand-all-icon')).toBeTruthy();
          expect(addressCell.querySelector('.expand-all-icon')).toBeFalsy();
        });
      });

      it('renders the expand all icon after a column with an undefined colSpan', () => {
        const { container } = render(
          createTable({
            data: nestData,
            columns: [{ ...sampleColumns[0], colSpan: undefined }, sampleColumns[1]],
            components: { ExpandIcon },
            expandable: { showExpandAll: true, expandIconColumnIndex: 1 },
          }),
        );

        expect(getHeaderCells(container)[1].querySelector('.expand-all-icon')).toBeTruthy();
      });

      it('expands all levels from a merged leaf header after a standalone column', () => {
        const { container } = render(
          createTable({
            data: nestData,
            columns: [
              { title: 'Address', dataIndex: 'address', key: 'address' },
              {
                title: 'Group',
                key: 'group',
                children: [
                  { ...sampleColumns[0], onHeaderCell: () => ({ colSpan: 0 }) },
                  { ...sampleColumns[1], onHeaderCell: () => ({ colSpan: 2 }) },
                ],
              },
            ],
            expandable: { showExpandAll: true, expandIconColumnIndex: 1 },
          }),
        );

        const icons = container.querySelectorAll('thead .rc-table-row-expand-icon');
        expect(icons).toHaveLength(1);
        expect(icons[0].closest('th')).toHaveTextContent('Age');
        fireEvent.click(icons[0]);
        expect(container.querySelectorAll('tbody tr')).toHaveLength(5);
        fireEvent.click(icons[0]);
        expect(container.querySelectorAll('tbody tr')).toHaveLength(2);
      });

      it('renders a single expand all icon with fixed header', () => {
        const { container } = render(
          createTable({
            data: nestData,
            scroll: { y: 100 },
            components: { ExpandIcon },
            expandable: { showExpandAll: true },
          }),
        );

        const icons = container.querySelectorAll('.expand-all-icon');
        expect(icons).toHaveLength(1);
        expect(icons[0].closest('.rc-table-header')).toBeTruthy();

        fireEvent.click(icons[0]);
        expect(container.querySelectorAll('tbody tr.rc-table-row')).toHaveLength(5);
      });
    });
  });

  it('fires expand change event', () => {
    const onExpand = vi.fn();
    const { container } = render(createTable({ expandable: { expandedRowRender, onExpand } }));
    const expandIcon = container.querySelector('.rc-table-row-expand-icon');
    if (expandIcon) {
      fireEvent.click(expandIcon);
      expect(onExpand).toHaveBeenCalledWith(true, sampleData[0]);
      fireEvent.click(expandIcon);
      expect(onExpand).toHaveBeenCalledWith(false, sampleData[0]);
    }
  });

  it('fires onExpandedRowsChange event', () => {
    const onExpandedRowsChange = vi.fn();
    const { container } = render(
      createTable({
        expandedRowRender,
        onExpandedRowsChange,
      }),
    );
    const expandIcon = container.querySelector('.rc-table-row-expand-icon');
    if (expandIcon) {
      fireEvent.click(expandIcon);
      expect(onExpandedRowsChange).toHaveBeenCalledWith([0]);
    }
  });

  it('show icon if use `expandIcon` & `expandRowByClick`', () => {
    const { container } = render(
      createTable({
        expandedRowRender,
        expandRowByClick: true,
        expandIcon: () => <span className="should-display" />,
        data: [{ key: 0, name: 'Lucy', age: 27, children: [{ key: 1, name: 'Jack', age: 28 }] }],
      }),
    );

    expect(container.querySelectorAll('.should-display')).toHaveLength(1);
  });

  it('expandRowByClick', () => {
    const onExpand = vi.fn();
    const { container } = render(
      createTable({
        expandable: {
          expandedRowRender,
          expandRowByClick: true,
          onExpand,
        },
      }),
    );
    const firstRow = container.querySelectorAll('tbody tr')[0];
    if (firstRow) {
      fireEvent.click(firstRow);
      expect(onExpand).toHaveBeenCalledWith(true, sampleData[0]);

      fireEvent.click(firstRow);
      expect(onExpand).toHaveBeenCalledWith(false, sampleData[0]);
    }
  });

  it('some row should not expandable', () => {
    const { container } = render(
      createTable({
        expandable: {
          expandedRowRender,
          rowExpandable: ({ key }) => key === 1,
        },
      }),
    );

    expect(
      container
        .querySelectorAll('tbody tr')[0]
        .querySelector('.rc-table-row-expand-icon')
        .classList.contains('rc-table-row-spaced'),
    ).toBeTruthy();
    expect(
      container
        .querySelectorAll('tbody tr')[1]
        .querySelector('.rc-table-row-expand-icon')
        .classList.contains('rc-table-row-collapsed'),
    ).toBeTruthy();
  });

  // https://github.com/ant-design/ant-design/issues/21788
  it('`defaultExpandAllRows` with `childrenColumnName`', () => {
    const data = [
      {
        key: 0,
        sub: [{ key: 1, sub: [{ key: 2 }] }],
      },
    ];
    const { container } = render(
      createTable({ data, childrenColumnName: 'sub', expandable: { defaultExpandAllRows: true } }),
    );
    expect(container.querySelectorAll('tbody tr')).toHaveLength(3);
  });

  // https://github.com/ant-design/ant-design/issues/23894
  it('should be collapsible when use `expandIcon` & `expandRowByClick`', () => {
    const data = [{ key: 0, name: 'Lucy', age: 27 }];
    const onExpand = vi.fn();
    const { container } = render(
      createTable({
        expandable: {
          expandedRowRender,
          expandRowByClick: true,
          onExpand,
          expandIcon: ({ onExpand: onIconExpand, record }) => (
            <span className="custom-expand-icon" onClick={() => onIconExpand(record)} />
          ),
        },
        data,
      }),
    );
    expect(container.querySelectorAll('.rc-table-expanded-row')).toHaveLength(0);
    const expandIcon = container.querySelector('.custom-expand-icon');
    if (expandIcon) {
      fireEvent.click(expandIcon);
      expect(onExpand).toHaveBeenCalledWith(true, data[0]);
      expect(onExpand).toHaveBeenCalledTimes(1);
      expect(container.querySelector('.rc-table-expanded-row').style.display).toBe('');
      fireEvent.click(expandIcon);
      expect(onExpand).toHaveBeenCalledWith(false, data[0]);
      expect(onExpand).toHaveBeenCalledTimes(2);
      expect(container.querySelector('.rc-table-expanded-row').style.display).toBe('none');
    }
  });

  // https://github.com/ant-design/ant-design/issues/23894
  it('should be collapsible when `expandRowByClick` without custom `expandIcon`', () => {
    const data = [{ key: 0, name: 'Lucy', age: 27 }];
    const onExpand = vi.fn();
    const { container } = render(
      createTable({
        expandable: {
          expandedRowRender,
          expandRowByClick: true,
          onExpand,
        },
        data,
      }),
    );
    const expandIcon = container.querySelector('.rc-table-row-expand-icon');
    if (expandIcon) {
      fireEvent.click(expandIcon);
      expect(onExpand).toHaveBeenCalledWith(true, data[0]);
      expect(onExpand).toHaveBeenCalledTimes(1);
      fireEvent.click(expandIcon);
      expect(onExpand).toHaveBeenCalledWith(false, data[0]);
      expect(onExpand).toHaveBeenCalledTimes(2);
    }
  });

  it('should be collapsible when `expandRowByClick` with custom `expandIcon` and event.stopPropagation', () => {
    const data = [{ key: 0, name: 'Lucy', age: 27 }];
    const onExpand = vi.fn();
    const { container } = render(
      createTable({
        expandable: {
          expandedRowRender,
          expandRowByClick: true,
          onExpand,
          expandIcon: ({ onExpand: onIconExpand, record }) => (
            <span
              className="custom-expand-icon"
              onClick={e => {
                e.stopPropagation();
                onIconExpand(record);
              }}
            />
          ),
        },
        data,
      }),
    );
    const expandIcon = container.querySelector('.custom-expand-icon');
    if (expandIcon) {
      fireEvent.click(expandIcon);
      expect(onExpand).toHaveBeenCalledWith(true, data[0]);
      expect(onExpand).toHaveBeenCalledTimes(1);
      fireEvent.click(expandIcon);
      expect(onExpand).toHaveBeenCalledWith(false, data[0]);
      expect(onExpand).toHaveBeenCalledTimes(2);
    }
  });

  it('support invalid expandIcon', () => {
    const data = [{ key: 0, name: 'Lucy', age: 27 }];
    const onExpand = vi.fn();
    const { container } = render(
      createTable({
        expandable: {
          expandedRowRender,
          expandRowByClick: true,
          onExpand,
          expandIcon: () => null,
        },
        data,
      }),
    );
    expect(container.querySelectorAll('.rc-table-expanded-row')).toHaveLength(0);
  });

  it('warning for use `expandedRowRender` and nested table in the same time', () => {
    resetWarned();
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    render(createTable({ expandedRowRender, data: [{ children: [] }] }));
    expect(errorSpy).toHaveBeenCalledWith(
      'Warning: `expandedRowRender` should not use with nested Table',
    );
    errorSpy.mockRestore();
  });

  it('should only trigger once', () => {
    const expandedRowRender = vi.fn(() => <p>extra data</p>);
    render(
      createTable({
        expandable: {
          expandedRowRender,
          expandedRowKeys: [0],
        },
      }),
    );

    expect(expandedRowRender).toHaveBeenCalledTimes(1);
  });
});
