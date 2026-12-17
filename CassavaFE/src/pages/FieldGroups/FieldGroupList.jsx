import React, { useEffect, useMemo, useState } from 'react';
import { Button, Space, Typography, Popconfirm, message, Card, Tag, Drawer, List, Empty } from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined, CloudOutlined } from '@ant-design/icons';
import groupService from '../../services/groupService';
import fieldService from '../../services/fieldService';
import FieldGroupModal from './components/FieldGroupModal';

import RecordTable from '../../components/RecordTable';
import ListSearch from '../../components/ListSearch';
import { matches } from '../../components/search';

const { Text } = Typography;

// Mirror of FieldGroupService.GROUP_SENSOR_IDS
const SENSOR_LABEL = {
  temperature: 'Nhiệt độ',
  relativeHumidity: 'Độ ẩm không khí',
  rain: 'Lượng mưa',
  radiation: 'Bức xạ',
  wind: 'Tốc độ gió',
};

const FieldGroupList = () => {
  const userData = JSON.parse(localStorage.getItem('user'));
  const isAdmin = userData?.isAdmin === true;
  const userId = userData?.id || userData?._id || userData?.userId || '';

  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [groups, setGroups] = useState([]);
  const [fields, setFields] = useState([]);
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerGroup, setDrawerGroup] = useState(null);
  const [drawerSensors, setDrawerSensors] = useState([]);
  const [drawerLoading, setDrawerLoading] = useState(false);

  const fieldsByGroup = useMemo(() => {
    const m = new Map();
    fields.forEach((f) => {
      if (!f.groupId) return;
      if (!m.has(f.groupId)) m.set(f.groupId, []);
      m.get(f.groupId).push(f);
    });
    return m;
  }, [fields]);

  const fetchAll = async () => {
    setLoading(true);
    try {
      const [gRes, fRes] = await Promise.all([groupService.get(''), fieldService.get('/field')]);
      setGroups(gRes.data || []);
      setFields(fRes.data || []);
    } catch (err) {
      console.error('Lỗi tải danh sách nhóm:', err);
      message.error('Không thể tải danh sách nhóm cánh đồng!');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);

  const handleAdd = () => {
    setEditing(null);
    setModalOpen(true);
  };

  const handleEdit = (record) => {
    setEditing(record);
    setModalOpen(true);
  };

  const handleSubmit = async (values) => {
    setLoading(true);
    try {
      if (editing) {
        await groupService.put(`/${editing.id}`, { ...editing, ...values });
        message.success('Cập nhật nhóm thành công!');
      } else {
        await groupService.post('', { ...values, idUser: userId });
        message.success('Thêm nhóm mới thành công!');
      }
      setModalOpen(false);
      fetchAll();
    } catch (err) {
      console.error('Lỗi lưu nhóm:', err);
      message.error(err.response?.data || 'Không thể lưu nhóm!');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await groupService.delete(`/${id}`);
      message.success('Đã xóa nhóm!');
      fetchAll();
    } catch (err) {
      console.error('Lỗi xóa nhóm:', err);
      message.error(err.response?.data || 'Không thể xóa nhóm (có thể còn cánh đồng đang dùng).');
    }
  };

  const openSensorsDrawer = async (group) => {
    setDrawerGroup(group);
    setDrawerOpen(true);
    setDrawerLoading(true);
    try {
      const res = await groupService.get(`/${group.id}/sensor`);
      setDrawerSensors(res.data || []);
    } catch (err) {
      console.error('Lỗi tải cảm biến của nhóm:', err);
      message.error('Không thể tải danh sách cảm biến của nhóm.');
      setDrawerSensors([]);
    } finally {
      setDrawerLoading(false);
    }
  };

  const columns = [
    {
      title: 'Tên nhóm',
      dataIndex: 'name',
      key: 'name',
      render: (text) => <strong>{text}</strong>,
    },
    {
      title: 'Số lượng',
      key: 'fieldCount',
      width: 122,
      render: (_, record) => <Tag color="blue">{(fieldsByGroup.get(record.id) || []).length}</Tag>,
    },
    {
      title: 'Cánh đồng thuộc nhóm',
      key: 'fields',
      render: (_, record) => {
        const list = fieldsByGroup.get(record.id) || [];
        if (list.length === 0) return <Text type="secondary">—</Text>;
        return (
          <Space size={[4, 4]} wrap>
            {list.slice(0, 4).map((f) => (
              <Tag key={f.id}>{f.name}</Tag>
            ))}
            {list.length > 4 && <Tag>+{list.length - 4}</Tag>}
          </Space>
        );
      },
    },
    {
      title: 'Ngày tạo',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 114,
      render: (text) => (text ? new Date(text).toLocaleDateString('vi-VN') : '—'),
    },
    {
      title: 'Hành động',
      key: 'action',
      width: isAdmin ? 294 : 144,
      align: 'center',
      render: (_, record) => (
        <Space size="small" wrap>
          <Button icon={<CloudOutlined />} onClick={() => openSensorsDrawer(record)}>
            Cảm biến
          </Button>
          {isAdmin && (
            <Button icon={<EditOutlined />} onClick={() => handleEdit(record)}>
              Sửa
            </Button>
          )}
          {isAdmin && (
            <Popconfirm
              title="Xóa nhóm"
              description={`Xóa nhóm "${record.name}"? Phải gỡ hết cánh đồng khỏi nhóm trước.`}
              onConfirm={() => handleDelete(record.id)}
              okText="Xóa"
              cancelText="Hủy"
              okButtonProps={{ danger: true }}
            >
              <Button danger icon={<DeleteOutlined />}>
                Xóa
              </Button>
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ];

  const visible = groups.filter((group) => matches(query, group.name));
  return (
    <>
      <div className="toolbar">
        <h1>Nhóm cánh đồng</h1>
        {isAdmin && (
          <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
            Thêm nhóm
          </Button>
        )}
      </div>
      <Card className="management">
        <div className="toolbar">
          <ListSearch
            label="Tìm theo tên nhóm"
            value={query}
            onChange={(value) => {
              setQuery(value);
              setPage(1);
            }}
          />
          <Text type="secondary">Các cánh đồng cùng nhóm dùng chung một trạm thời tiết.</Text>
        </div>
        <RecordTable
          columns={columns}
          dataSource={visible}
          loading={loading}
          pagination={{
            current: Math.min(page, Math.ceil(visible.length / 10) || 1),
            pageSize: 10,
            onChange: setPage,
          }}
        />
      </Card>
      <FieldGroupModal
        saving={loading}
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onSubmit={handleSubmit}
        initialData={editing}
      />

      <Drawer
        title={drawerGroup ? `Cảm biến của nhóm: ${drawerGroup.name}` : 'Cảm biến của nhóm'}
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        size={420}
      >
        {drawerLoading ? (
          <Text>Đang tải...</Text>
        ) : drawerSensors.length === 0 ? (
          <Empty description="Nhóm này chưa có cảm biến nào" />
        ) : (
          <List
            dataSource={drawerSensors}
            renderItem={(s) => (
              <List.Item>
                <List.Item.Meta
                  title={SENSOR_LABEL[s.sensorId] || s.sensorId}
                  description={<Text type="secondary">ID: {s.sensorId}</Text>}
                />
              </List.Item>
            )}
          />
        )}
      </Drawer>
    </>
  );
};

export default FieldGroupList;
