import React, { useState, useEffect, useCallback } from 'react';
import {
  Form,
  Input,
  Grid,
  InputNumber,
  Card,
  Divider,
  Button,
  Space,
  Tag,
  Table,
  DatePicker,
  message,
  Modal,
  Popconfirm,
  Empty,
  Alert,
  Tooltip,
} from 'antd';
import {
  PlayCircleOutlined,
  ClockCircleOutlined,
  ExclamationCircleOutlined,
  ReloadOutlined,
  ThunderboltOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import fieldService from '../../../services/fieldService';

const STATUS_META = {
  PENDING: { color: 'blue', label: 'Chờ gửi' },
  SENT: { color: 'cyan', label: 'Đã gửi edge' },
  RUNNING: { color: 'gold', label: 'Đang tưới' },
  DONE: { color: 'green', label: 'Hoàn tất' },
  CANCELLED: { color: 'default', label: 'Đã hủy' },
  FAILED: { color: 'red', label: 'Thất bại' },
  NO_ACK: { color: 'volcano', label: 'Không phản hồi' },
};

const ManualIrrigationTab = ({ fieldId, fieldName, fieldMode = 'OPERATION' }) => {
  const { sm } = Grid.useBreakpoint();
  const [modal, dialog] = Modal.useModal();
  const isSimulation = fieldMode === 'SIMULATION';
  const [scheduledAt, setScheduledAt] = useState(dayjs().add(5, 'minute'));
  const [durationMinutes, setDurationMinutes] = useState(10);
  const [submitting, setSubmitting] = useState(false);
  const [schedules, setSchedules] = useState([]);
  const [loading, setLoading] = useState(false);

  const userName = (() => {
    try {
      const u = JSON.parse(localStorage.getItem('user') || '{}');
      return u.username || u.userName || u.email || 'manual';
    } catch {
      return 'manual';
    }
  })();

  const loadSchedules = useCallback(async () => {
    if (!fieldId) return;
    setLoading(true);
    try {
      const res = await fieldService.get('/irrigation-schedule', { params: { fieldId } });
      setSchedules(res.data || []);
    } catch (err) {
      console.error(err);
      message.error('Không tải được danh sách lịch tưới');
    } finally {
      setLoading(false);
    }
  }, [fieldId]);

  useEffect(() => {
    loadSchedules();
  }, [loadSchedules]);

  const submitSchedule = async (whenDayjs) => {
    if (!whenDayjs) {
      return message.error('Vui lòng chọn thời điểm tưới!');
    }
    if (!durationMinutes || durationMinutes <= 0) {
      return message.error('Vui lòng nhập thời gian tưới (phút)!');
    }
    setSubmitting(true);
    try {
      await fieldService.post('/irrigation-schedule', {
        fieldId,
        scheduledTime: whenDayjs.toDate().toISOString(),
        durationSeconds: durationMinutes * 60,
        userName,
      });
      message.success('Đã tạo lịch tưới');
      loadSchedules();
    } catch (err) {
      const msg = err?.response?.data?.message || err?.response?.data || err.message;
      message.error('Tạo lịch thất bại: ' + msg);
    } finally {
      setSubmitting(false);
    }
  };

  const showConfirmSchedule = () => {
    if (!scheduledAt?.isValid() || scheduledAt.isBefore(dayjs().startOf('day'))) {
      message.error('Vui lòng chọn thời điểm tưới từ hôm nay.');
      return;
    }
    modal.confirm({
      title: 'Xác nhận đặt lịch tưới?',
      icon: <ExclamationCircleOutlined />,
      content: (
        <div>
          <p>
            Cánh đồng: <b>{fieldName || fieldId}</b>
          </p>
          <p>
            Thời điểm: <b>{scheduledAt?.format('DD/MM/YYYY HH:mm')}</b>
          </p>
          <p>
            Thời gian tưới: <b>{durationMinutes} phút</b>
          </p>
        </div>
      ),
      okText: 'Đặt lịch',
      cancelText: 'Hủy',
      onOk: () => submitSchedule(scheduledAt),
    });
  };

  const showConfirmInstant = () => {
    modal.confirm({
      title: 'Tưới ngay?',
      icon: <ExclamationCircleOutlined />,
      content: (
        <div>
          <p>
            Cánh đồng: <b>{fieldName || fieldId}</b>
          </p>
          <p>
            Thời gian tưới: <b>{durationMinutes} phút</b>
          </p>
          <p>{isSimulation ? 'Lệnh này chỉ được mô phỏng.' : 'Van bơm sẽ hoạt động khi thiết bị nhận lệnh.'}</p>
        </div>
      ),
      okText: 'Kích hoạt',
      cancelText: 'Hủy',
      onOk: () => submitSchedule(dayjs()),
    });
  };

  const cancelSchedule = async (id) => {
    try {
      await fieldService.put(`/irrigation-schedule/${id}/cancel`);
      message.success('Đã hủy lịch');
      loadSchedules();
    } catch (err) {
      const msg = err?.response?.data?.message || err?.response?.data || err.message;
      message.error('Hủy lịch thất bại: ' + msg);
    }
  };

  const columns = [
    {
      title: 'Thời điểm',
      dataIndex: 'scheduledTime',
      render: (v) => (v ? dayjs(v).format('DD/MM/YYYY HH:mm') : '—'),
      sorter: (a, b) => new Date(a.scheduledTime) - new Date(b.scheduledTime),
      defaultSortOrder: 'ascend',
    },
    {
      title: 'Thời lượng',
      dataIndex: 'durationSeconds',
      render: (v) => (v ? `${Math.round(v / 60)} phút` : '—'),
      width: 76,
    },
    {
      title: 'Lượng (mm)',
      dataIndex: 'amount',
      render: (v) => (v != null ? Number(v).toFixed(2) : '—'),
      width: 80,
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      render: (s, row) => {
        const meta = STATUS_META[s] || { color: 'default', label: s || '—' };
        const tip = [];
        if (row.sentAt) tip.push(`Gửi edge: ${dayjs(row.sentAt).format('DD/MM HH:mm:ss')}`);
        if (row.startedAt) tip.push(`Bắt đầu: ${dayjs(row.startedAt).format('DD/MM HH:mm:ss')}`);
        if (row.finishedAt) tip.push(`Kết thúc: ${dayjs(row.finishedAt).format('DD/MM HH:mm:ss')}`);
        if (row.errorMessage) tip.push(`Lỗi: ${row.errorMessage}`);
        const tag = <Tag color={meta.color}>{meta.label}</Tag>;
        return tip.length ? <Tooltip title={tip.join(' • ')}>{tag}</Tooltip> : tag;
      },
      width: 96,
    },
    {
      title: 'Người tạo',
      dataIndex: 'userName',
      width: 96,
    },
    {
      title: '',
      key: 'actions',
      width: 76,
      render: (_, row) =>
        row.status === 'PENDING' ? (
          <Popconfirm
            title="Hủy lịch này?"
            okText="Hủy lịch"
            cancelText="Không"
            onConfirm={() => cancelSchedule(row.id)}
          >
            <Button danger size="small">
              Hủy
            </Button>
          </Popconfirm>
        ) : null,
    },
  ];

  return (
    <>
      {dialog}
      <div className="schedule-grid">
        <Card
          title={
            <span>
              <ClockCircleOutlined /> Đặt lịch tưới
            </span>
          }
        >
          {isSimulation && (
            <Alert
              type="info"
              showIcon
              style={{ marginBottom: 16 }}
              title="Chế độ mô phỏng"
              description="Hệ thống lưu lịch và mô phỏng quá trình tưới. Van bơm thật không hoạt động."
            />
          )}
          <Form layout="vertical">
            <Form.Item label="Thời điểm tưới" htmlFor="scheduled-at">
              {sm ? (
                <DatePicker
                  id="scheduled-at"
                  showTime={{ format: 'HH:mm' }}
                  format="DD/MM/YYYY HH:mm"
                  value={scheduledAt}
                  onChange={setScheduledAt}
                  style={{ width: '100%' }}
                  disabledDate={(d) => d && d.isBefore(dayjs().startOf('day'))}
                />
              ) : (
                <Input
                  id="scheduled-at"
                  type="datetime-local"
                  min={dayjs().startOf('day').format('YYYY-MM-DDTHH:mm')}
                  value={scheduledAt?.format('YYYY-MM-DDTHH:mm') || ''}
                  onChange={(event) => setScheduledAt(event.target.value ? dayjs(event.target.value) : null)}
                />
              )}
            </Form.Item>
            <Form.Item label="Thời gian tưới (phút)" htmlFor="duration">
              <InputNumber
                id="duration"
                min={1}
                value={durationMinutes}
                onChange={setDurationMinutes}
                style={{ width: '100%' }}
              />
            </Form.Item>

            <Divider />

            <Space orientation="vertical" style={{ width: '100%' }}>
              <Button
                type="primary"
                icon={<PlayCircleOutlined />}
                size="large"
                onClick={showConfirmSchedule}
                loading={submitting}
                block
              >
                Đặt lịch
              </Button>
              <Button
                icon={<ThunderboltOutlined />}
                size="large"
                onClick={showConfirmInstant}
                loading={submitting}
                block
              >
                Tưới ngay
              </Button>
            </Space>
          </Form>
        </Card>

        <Card
          title="Danh sách lịch tưới"
          extra={
            <Button size="small" icon={<ReloadOutlined />} onClick={loadSchedules} loading={loading}>
              Làm mới
            </Button>
          }
        >
          <Table
            rowKey="id"
            size="small"
            columns={columns}
            dataSource={schedules}
            loading={loading}
            locale={{ emptyText: <Empty description="Chưa có lịch tưới nào" /> }}
            scroll={{ x: 570 }}
            pagination={{ pageSize: 8, hideOnSinglePage: true, showSizeChanger: false }}
          />
        </Card>
      </div>
    </>
  );
};

export default ManualIrrigationTab;
