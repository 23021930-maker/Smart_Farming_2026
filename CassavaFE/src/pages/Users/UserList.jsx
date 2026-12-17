import { useState, useEffect } from 'react';
import { Card, Tag, message } from 'antd';
import api from '../../services/api';
import RecordTable from '../../components/RecordTable';
import ListSearch from '../../components/ListSearch';
import { matches } from '../../components/search';

const columns = [
  {
    title: 'Tên người dùng',
    key: 'username',
    dataIndex: 'username',
    render: (text) => <strong>{text || 'Chưa cập nhật'}</strong>,
  },
  { title: 'Email', key: 'email', dataIndex: 'email', render: (text) => text || 'Chưa cập nhật' },
  {
    title: 'Vai trò',
    key: 'admin',
    dataIndex: 'admin',
    render: (admin) => <Tag color={admin ? 'gold' : 'blue'}>{admin ? 'Quản trị viên' : 'Người xem'}</Tag>,
  },
];

export default function UserList() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  useEffect(() => {
    const request = new AbortController();
    api
      .get('/api/auth/list', { signal: request.signal })
      .then(({ data }) => setUsers(data))
      .catch(() => {
        if (!request.signal.aborted) message.error('Không thể tải danh sách người dùng.');
      })
      .finally(() => {
        if (!request.signal.aborted) setLoading(false);
      });
    return () => request.abort();
  }, []);
  const visible = users.filter((user) => matches(query, user.username, user.email));
  return (
    <>
      <div className="toolbar">
        <h1>Danh sách người dùng</h1>
      </div>
      <Card>
        <div className="toolbar">
          <ListSearch
            label="Tìm theo tên hoặc email"
            value={query}
            onChange={(value) => {
              setQuery(value);
              setPage(1);
            }}
          />
          <span>{visible.length} người dùng</span>
        </div>
        <RecordTable
          columns={columns}
          dataSource={visible}
          loading={loading}
          minWidth={540}
          pagination={{ current: page, pageSize: 8, onChange: setPage }}
        />
      </Card>
    </>
  );
}
