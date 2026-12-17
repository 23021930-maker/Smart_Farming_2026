import { Empty, Grid, Pagination, Spin, Table } from 'antd';

// Share the table's render functions and pagination with the stacked phone view.
export default function RecordTable({ columns, dataSource, loading, pagination, minWidth = 800 }) {
  const { md } = Grid.useBreakpoint();
  if (md)
    return (
      <Table
        rowKey="id"
        columns={columns}
        dataSource={dataSource}
        loading={loading}
        scroll={{ x: minWidth }}
        pagination={{ ...pagination, placement: ['bottomCenter'], hideOnSinglePage: true, showSizeChanger: false }}
      />
    );

  const [heading, ...columnsAfterName] = columns;
  const details = columnsAfterName.filter((c) => c.key !== 'action');
  const actions = columns.find((c) => c.key === 'action');
  const start = (pagination.current - 1) * pagination.pageSize;
  const render = (column, record) => {
    const value = record[column.dataIndex];
    return column.render ? column.render(value, record) : value;
  };

  return (
    <Spin spinning={loading}>
      <div className="record-list">
        {!dataSource.length && <Empty description="Không có dữ liệu" />}
        {dataSource.slice(start, start + pagination.pageSize).map((record) => (
          <article className="record" key={record.id}>
            <h3>{render(heading, record)}</h3>
            <dl>
              {details.map((column) => (
                <div key={column.key} style={{ display: 'contents' }}>
                  <dt>{column.title}</dt>
                  <dd>{render(column, record)}</dd>
                </div>
              ))}
            </dl>
            {actions && <footer>{render(actions, record)}</footer>}
          </article>
        ))}
        <Pagination {...pagination} total={dataSource.length} hideOnSinglePage showSizeChanger={false} simple />
      </div>
    </Spin>
  );
}
