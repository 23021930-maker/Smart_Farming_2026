import React, { useState, useEffect } from 'react';
import { Dropdown, Button, Space, message, Card, Tag, Modal, Input, DatePicker } from 'antd';
import dayjs from 'dayjs';
import {
  MoreOutlined,
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  CopyOutlined,
  ReloadOutlined,
  CloudOutlined,
} from '@ant-design/icons';
import { useNavigate, useSearchParams } from 'react-router-dom';

import fieldService from '../../services/fieldService';
import groupService from '../../services/groupService';
import FieldModal from './components/FieldModal';

import RecordTable from '../../components/RecordTable';
import ListSearch from '../../components/ListSearch';
import { matches } from '../../components/search';

const FieldList = () => {
  const userData = JSON.parse(localStorage.getItem('user'));
  const isAdmin = userData?.isAdmin === true;
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const listPath = searchParams.size ? '/fields?' + searchParams : '/fields';
  const query = searchParams.get('q') || '';

  // --- CÁC STATE QUẢN LÝ DỮ LIỆU VÀ GIAO DIỆN ---
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingField, setEditingField] = useState(null);

  // State mới: Dùng để lưu danh sách từ API
  const [fields, setFields] = useState([]);
  const [groupNameById, setGroupNameById] = useState({});

  // State mới: Hiển thị vòng xoay loading trong lúc đợi API trả dữ liệu
  const [loading, setLoading] = useState(false);
  const [modal, contextHolder] = Modal.useModal();
  const visible = fields.filter((field) => matches(query, field.name, groupNameById[field.groupId]));
  const pageSize = 8;
  const currentPage = Math.max(
    1,
    Math.min(Math.ceil(visible.length / pageSize), parseInt(searchParams.get('page'), 10) || 1),
  );

  // state clone
  const [cloneModalVisible, setCloneModalVisible] = useState(false);
  const [sourceFieldId, setSourceFieldId] = useState('');
  const [newFieldId, setNewFieldId] = useState('');

  // state reset crop
  const [resetCropModalVisible, setResetCropModalVisible] = useState(false);
  const [resetCropField, setResetCropField] = useState(null);
  const [resetCropStartTime, setResetCropStartTime] = useState(dayjs());
  const [resetCropEndTime, setResetCropEndTime] = useState(null);

  // --- GỌI API LẤY DỮ LIỆU (USE EFFECT) ---
  const fetchFields = async () => {
    setLoading(true);
    try {
      const [fRes, gRes] = await Promise.all([fieldService.get('/field'), groupService.get('')]);
      setFields(fRes.data || []);
      const map = {};
      (gRes.data || []).forEach((g) => {
        map[g.id] = g.name;
      });
      setGroupNameById(map);
    } catch (error) {
      console.error('Lỗi khi tải danh sách cánh đồng:', error);
      message.error('Không thể tải dữ liệu từ máy chủ!');
    } finally {
      setLoading(false);
    }
  };

  // Tự động chạy hàm fetchFields khi vào trang
  useEffect(() => {
    fetchFields();
  }, []);

  // --- CÁC HÀM XỬ LÝ SỰ KIỆN NÚT BẤM ---
  const handleViewDetail = (id) => {
    navigate(`/fields/${id}`, { state: { list: listPath } });
  };

  const handleAddNew = () => {
    setEditingField(null);
    setIsModalOpen(true);
  };

  const handleEditParams = (record) => {
    setEditingField(record);
    setIsModalOpen(true);
  };

  const handleModalSubmit = async (values) => {
    setLoading(true);
    try {
      const payload = {
        ...values,
        idUser: editingField?.idUser || userData?.id,
      };
      if (editingField) {
        const fieldId = editingField.id;
        await fieldService.put(`/field/updateField/${fieldId}`, payload);
        message.success('Cập nhật thông số cánh đồng thành công!');
      } else {
        await fieldService.post('/field/createField', payload);
        message.success('Thêm cánh đồng mới thành công!');
      }
      setIsModalOpen(false); // Đóng Modal
      fetchFields(); // Load lại danh sách mới từ Server
    } catch (error) {
      console.error('Lỗi khi lưu dữ liệu:', error);
      message.error('Không thể lưu dữ liệu. Vui lòng kiểm tra lại!');
    } finally {
      setLoading(false);
    }
  };
  const handleDelete = async (id) => {
    if (!isAdmin) {
      return message.error('Lỗi: Bạn không có quyền thực hiện hành động này!');
    }
    try {
      await fieldService.delete(`/field/delete/${id}`);
      setFields((prev) => prev.filter((item) => item.id !== id));
      message.success('Đã xóa cánh đồng thành công!');
    } catch (error) {
      console.error('Delete field error:', error);
      const serverMsg =
        (typeof error.response?.data === 'string' && error.response.data) ||
        error.response?.data?.message ||
        error.message;
      message.error(`Không xoá được cánh đồng: ${serverMsg || 'lỗi không xác định'}`);
    }
  };

  const openResetCropModal = (record) => {
    if (!isAdmin) {
      return message.error('Lỗi: Bạn không có quyền thực hiện hành động này!');
    }
    setResetCropField(record);
    setResetCropStartTime(dayjs());
    setResetCropEndTime(null);
    setResetCropModalVisible(true);
  };

  const confirmResetCrop = async () => {
    if (!resetCropField) return;
    if (!resetCropStartTime) {
      return message.error('Vui lòng chọn ngày bắt đầu vụ mới!');
    }
    if (resetCropEndTime && !resetCropEndTime.isAfter(resetCropStartTime)) {
      return message.error('Ngày kết thúc phải sau ngày bắt đầu!');
    }
    setLoading(true);
    try {
      await fieldService.post(`/field/resetCrop/${resetCropField.id}`, {
        startTime: resetCropStartTime.toDate().toISOString(),
        endTime: resetCropEndTime ? resetCropEndTime.toDate().toISOString() : null,
      });
      message.success('Đã bắt đầu vụ mùa mới cho cánh đồng!');
      setResetCropModalVisible(false);
      setResetCropField(null);
      fetchFields();
    } catch (error) {
      console.error('Reset crop error:', error);
      message.error(error.response?.data || 'Không thể làm mới cánh đồng!');
    } finally {
      setLoading(false);
    }
  };

  const handleClone = (record) => {
    setSourceFieldId(record.id);
    setNewFieldId(`${record.name}_copy`);
    setCloneModalVisible(true); // Mở popup
  };
  const confirmClone = async () => {
    if (!newFieldId.trim()) {
      return message.error('Vui lòng nhập tên cánh đồng mới!');
    }

    setLoading(true);
    try {
      // Gọi API clone: POST /api/fields/{sourceId}/clone
      // Body gửi lên là { newId: "tên mới" }
      await fieldService.post(`/field/clone/${sourceFieldId}`, {
        newName: newFieldId,
      });

      message.success(`Nhân bản cánh đồng thành "${newFieldId}" thành công!`);
      setCloneModalVisible(false);
      fetchFields(); // Tải lại danh sách để thấy cánh đồng mới
    } catch (error) {
      console.error('Clone error:', error);
      // Hiển thị lỗi từ BE (ví dụ: tên đã tồn tại)
      message.error(error.response?.data || 'Lỗi khi nhân bản cánh đồng!');
    } finally {
      setLoading(false);
    }
  };

  // --- CẤU HÌNH CÁC CỘT CHO BẢNG MỚI KHỚP VỚI JSON TỪ BACKEND ---
  const columns = [
    {
      title: 'Cánh đồng',
      dataIndex: 'name',
      key: 'name',
      width: '16%',
      render: (text) => <strong>{text}</strong>,
    },
    {
      title: 'Loại',
      dataIndex: 'mode',
      key: 'mode',
      width: 102,
      render: (mode) => {
        const m = mode || 'SIMULATION';
        return m === 'OPERATION' ? <Tag color="volcano">Thực thi</Tag> : <Tag color="purple">Mô phỏng</Tag>;
      },
    },
    {
      title: 'Nhóm',
      dataIndex: 'groupId',
      key: 'groupId',
      render: (gid) => groupNameById[gid] || gid || '—',
    },
    {
      title: 'Ngày trồng',
      dataIndex: 'startTime', // Đổi từ plantingDate -> startTime
      key: 'startTime',
      width: 116,
      render: (text) => {
        // Format ngày giờ từ "2026-04-02T09:56:28.104+00:00" cho dễ đọc
        if (!text) return '—';
        const date = new Date(text);
        return date.toLocaleDateString('vi-VN');
      },
    },
    {
      title: 'Chế độ tưới',
      dataIndex: 'autoIrrigation', // Đổi từ model -> autoIrrigation
      key: 'autoIrrigation',
      width: 116,
      render: (isAuto) => (isAuto ? <Tag color="green">Tự động</Tag> : <Tag color="default">Thủ công</Tag>),
    },
    {
      title: 'Máy bơm',
      dataIndex: 'irrigating', // Biến boolean báo xem có đang bơm không
      key: 'irrigating',
      width: 110,
      render: (isIrrigating) =>
        isIrrigating ? (
          <Tag color="blue" className="animate-pulse">
            Đang bơm
          </Tag>
        ) : (
          <Tag>Tắt</Tag>
        ),
    },
    {
      title: 'Thao tác',
      key: 'action',
      width: isAdmin ? 244 : 206,
      align: 'right',
      render: (_, record) => (
        <Space wrap size={4}>
          <Button type="link" style={{ paddingInline: 5 }} onClick={() => handleViewDetail(record.id)}>
            Chi tiết
          </Button>
          <Button
            style={{ paddingInline: 8 }}
            icon={<CloudOutlined />}
            onClick={() => navigate(`/fields/${record.id}/soil-sensor`, { state: { list: listPath } })}
          >
            Cảm biến
          </Button>
          {isAdmin && (
            <Dropdown
              trigger={['click']}
              menu={{
                items: [
                  {
                    key: 'edit',
                    label: 'Sửa tham số',
                    icon: <EditOutlined />,
                    onClick: () => handleEditParams(record),
                  },
                  { key: 'copy', label: 'Nhân bản', icon: <CopyOutlined />, onClick: () => handleClone(record) },
                  {
                    key: 'season',
                    label: 'Bắt đầu vụ mới',
                    icon: <ReloadOutlined />,
                    onClick: () => openResetCropModal(record),
                  },
                  { type: 'divider' },
                  {
                    key: 'delete',
                    label: 'Xóa cánh đồng',
                    icon: <DeleteOutlined />,
                    danger: true,
                    onClick: () =>
                      modal.confirm({
                        title: 'Xóa cánh đồng',
                        content: `Bạn có chắc chắn muốn xóa cánh đồng “${record.name}” không?`,
                        okText: 'Xóa',
                        cancelText: 'Hủy',
                        okButtonProps: { danger: true },
                        onOk: () => handleDelete(record.id),
                      }),
                  },
                ],
              }}
            >
              <Button aria-label={`Thao tác khác với ${record.name}`} icon={<MoreOutlined />} />
            </Dropdown>
          )}
        </Space>
      ),
    },
  ];

  return (
    <>
      {contextHolder}
      <div className="toolbar">
        <h1>Danh sách cánh đồng</h1>
        {isAdmin && (
          <Button type="primary" icon={<PlusOutlined />} onClick={handleAddNew}>
            Thêm cánh đồng
          </Button>
        )}
      </div>
      <Card className="management">
        <div className="toolbar">
          <ListSearch
            label="Tìm theo tên cánh đồng hoặc nhóm"
            value={query}
            onChange={(value) => setSearchParams(value ? { q: value } : {}, { replace: true })}
          />
          <span>
            {visible.length} cánh đồng · {visible.filter((field) => field.irrigating).length} đang bơm
          </span>
        </div>
        <RecordTable
          columns={columns}
          dataSource={visible}
          loading={loading}
          minWidth={960}
          pagination={{
            current: currentPage,
            pageSize,
            onChange: (page) => setSearchParams({ ...(query && { q: query }), page: String(page) }),
          }}
        />
      </Card>
      {/* MODAL NHẬP TÊN ĐỂ CLONE */}
      <Modal
        title="Nhân bản cánh đồng"
        open={cloneModalVisible}
        onOk={confirmClone}
        onCancel={() => setCloneModalVisible(false)}
        okText="Nhân bản ngay"
        cancelText="Hủy bỏ"
        confirmLoading={loading}
      >
        <p>Nhập tên cho cánh đồng nhân bản:</p>
        <Input
          aria-label="Tên cánh đồng mới"
          placeholder="Ví dụ: Cánh đồng A bản sao"
          value={newFieldId}
          onChange={(e) => setNewFieldId(e.target.value)}
          onPressEnter={confirmClone} // Nhấn Enter để submit luôn cho tiện
        />
      </Modal>
      <FieldModal
        saving={loading}
        open={isModalOpen}
        onCancel={() => setIsModalOpen(false)}
        onSubmit={handleModalSubmit}
        initialData={editingField}
      />

      {/* MODAL BẮT ĐẦU VỤ MÙA MỚI */}
      <Modal
        title="Bắt đầu vụ mùa mới"
        open={resetCropModalVisible}
        onOk={confirmResetCrop}
        onCancel={() => setResetCropModalVisible(false)}
        okText="Có, bắt đầu vụ mới"
        cancelText="Hủy"
        okButtonProps={{ loading }}
      >
        <p style={{ marginTop: 0 }}>
          Bắt đầu một vụ mùa mới cho cánh đồng
          {resetCropField ? ` "${resetCropField.name}"` : ''}. Lịch sử mô phỏng và tưới của các vụ trước vẫn được{' '}
          <strong>giữ lại</strong> và phân biệt theo ngày bắt đầu vụ.
        </p>
        <p style={{ marginBottom: 8 }}>Ngày bắt đầu vụ mới:</p>
        <DatePicker
          style={{ width: '100%' }}
          format="DD/MM/YYYY"
          value={resetCropStartTime}
          onChange={(d) => setResetCropStartTime(d)}
          placeholder="Chọn ngày bắt đầu"
        />
        <p style={{ marginTop: 12, marginBottom: 8 }}>Ngày kết thúc vụ (tuỳ chọn):</p>
        <DatePicker
          style={{ width: '100%' }}
          format="DD/MM/YYYY"
          value={resetCropEndTime}
          onChange={(d) => setResetCropEndTime(d)}
          placeholder="Trống = vụ đang chạy (mô phỏng tới hôm nay)"
          allowClear
        />
        <p style={{ marginTop: 8, color: '#999', fontSize: 12 }}>
          Có thể chọn khoảng ngày trong quá khứ để mô phỏng lại vụ đã qua.
        </p>
      </Modal>
    </>
  );
};

export default FieldList;
