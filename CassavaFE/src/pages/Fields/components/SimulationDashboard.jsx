import React, { useEffect, useState } from 'react';
import { Typography, Spin, Button, Select, Space, Tag, message, Tooltip, Upload } from 'antd';
import { ReloadOutlined, PlayCircleOutlined, UploadOutlined, DownloadOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import api from '../../../services/api';
import fieldService from '../../../services/fieldService';
import YieldTab from '../FieldDetail/YieldTab';

const { Title, Text } = Typography;

const MONTH_MAP = {
  Jan: 0,
  Feb: 1,
  Mar: 2,
  Apr: 3,
  May: 4,
  Jun: 5,
  Jul: 6,
  Aug: 7,
  Sep: 8,
  Oct: 9,
  Nov: 10,
  Dec: 11,
};

// Parse ngày dạng "Thu Mar 16 00:00:00 ICT 2023" (java.util.Date.toString)
const parseJavaDateString = (s) => {
  const parts = s.split(' ');
  if (parts.length < 6) return null;
  const monthIndex = MONTH_MAP[parts[1]];
  const day = parseInt(parts[2], 10);
  const year = parseInt(parts[5], 10);
  if (monthIndex === undefined || isNaN(day) || isNaN(year)) return null;
  const d = new Date(year, monthIndex, day);
  return isNaN(d.getTime()) ? null : d;
};

const formatSeasonLabel = (s) => {
  const start = s.cropStartTime ? dayjs(s.cropStartTime).format('DD/MM/YYYY') : '—';
  if (s.isCurrent) {
    const end = s.cropEndTime ? dayjs(s.cropEndTime).format('DD/MM/YYYY') : 'hiện tại';
    return `${start} → ${end}`;
  }
  const end = s.cropEndTime ? dayjs(s.cropEndTime).format('DD/MM/YYYY') : '—';
  return `${start} → ${end}`;
};
// Lưu blob thành file tải về

const downloadBlob = (blob, filename) => {
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
};

const base64ToBlob = (b64) => {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
};

// Dựng dữ liệu biểu đồ từ {day, yield, leafArea, labels} và danh sách sự kiện tưới
const buildChartData = (simData, historyRows) => {
  const { day, yield: yields, leafArea, labels } = simData;

  const irrigationByDay = new Map();
  (Array.isArray(historyRows) ? historyRows : []).forEach((h) => {
    const key = dayjs(h.time).format('YYYY-MM-DD');
    irrigationByDay.set(key, (irrigationByDay.get(key) || 0) + (Number(h.amount) || 0));
  });

  const simByDay = new Map();
  (day || []).forEach((d, index) => {
    const dateObj = parseJavaDateString(d);
    if (!dateObj) return;
    simByDay.set(dayjs(dateObj).format('YYYY-MM-DD'), { raw: d, index });
  });

  const allKeys = [...simByDay.keys(), ...irrigationByDay.keys()];
  const formattedData = [];
  if (allKeys.length > 0) {
    allKeys.sort();
    const firstDay = dayjs(allKeys[0]);
    const lastDay = dayjs(allKeys[allKeys.length - 1]);
    let irrigationCumulative = 0;
    for (let d = firstDay; !d.isAfter(lastDay, 'day'); d = d.add(1, 'day')) {
      const key = d.format('YYYY-MM-DD');
      const sim = simByDay.get(key);
      irrigationCumulative += irrigationByDay.get(key) || 0;
      formattedData.push({
        time: d.format('DD/MM'),
        fullTime: sim ? sim.raw : d.toISOString(),
        yield: sim ? (yields?.[sim.index] ?? null) : null,
        irrigation: Number(irrigationCumulative.toFixed(2)),
        leafArea: sim ? (leafArea?.[sim.index] ?? null) : null,
        labileCarbon: sim ? (labels?.[sim.index] ?? null) : null,
      });
    }
  }
  return formattedData;
};
// Khi gọi với responseType: 'blob', lỗi từ server cũng là Blob nên phải đọc ra chữ
const getBlobErrorMessage = async (err) => {
  const data = err.response?.data;
  if (data instanceof Blob) {
    try {
      return await data.text();
    } catch {
      return err.message;
    }
  }
  if (typeof data === 'string' && data) return data;
  return err.message;
};

const SimulationDashboard = ({ fieldId }) => {
  const [chartData, setChartData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [simulating, setSimulating] = useState(false);
  const [seasons, setSeasons] = useState([]);
  const [selectedCrop, setSelectedCrop] = useState(null);

  const loadSeasons = async ({ preserveSelection = false } = {}) => {
    try {
      const res = await fieldService.get(`/field/${fieldId}/seasons`);
      const list = res.data || [];
      setSeasons(list);
      if (!preserveSelection) {
        const current = list.find((s) => s.isCurrent) || list[0];
        setSelectedCrop(current?.cropStartTime || null);
      }
      return list;
    } catch (err) {
      console.error('Lỗi tải danh sách vụ:', err);
      message.error('Không thể tải danh sách vụ mùa!');
      return [];
    }
  };

  useEffect(() => {
    if (!fieldId) return;
    let cancelled = false;
    (async () => {
      const list = await loadSeasons();
      if (cancelled) return;
      // loadSeasons đã setSelectedCrop nên không cần làm gì thêm ở đây
      void list;
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fieldId]);

  const isCurrentSelected = seasons.some((s) => s.isCurrent && s.cropStartTime === selectedCrop);

  const handleSimulate = async () => {
    if (!fieldId) return;
    setSimulating(true);
    try {
      const res = await api.get('/simulation/run', { params: { fieldId } });
      message.success(res.data?.message || 'Mô phỏng hoàn tất!');
      // Refresh seasons + chart; giữ vị trí chọn hiện tại (là vụ đang chạy)
      await loadSeasons({ preserveSelection: true });
      await fetchChartData(selectedCrop);
    } catch (err) {
      console.error('Simulate error:', err);
      const serverMsg = (typeof err.response?.data === 'string' && err.response.data) || err.message;
      message.error(`Không thể chạy mô phỏng: ${serverMsg || 'lỗi không xác định'}`);
    } finally {
      setSimulating(false);
    }
  };

  const [importedFile, setImportedFile] = useState(null); // { name, blob } khi đang xem kết quả từ Excel
  const [importing, setImporting] = useState(false);

  const [exporting, setExporting] = useState(false);

  const handleExportExcel = async () => {
    if (!fieldId) return;

    // Đang xem kết quả mô phỏng từ file Excel: tải lại đúng bản đó, không gọi server
    if (importedFile) {
      downloadBlob(importedFile.blob, importedFile.name);
      return;
    }

    // Đang xem dữ liệu đã lưu: gọi API export
    setExporting(true);
    try {
      const params = { fieldId };
      if (selectedCrop) params.cropStartTime = selectedCrop;

      const res = await api.get('/simulation/export', {
        params,
        responseType: 'blob',
      });
      downloadBlob(res.data, `simulation_${fieldId}.xlsx`);
      message.success('Đã xuất file Excel');
    } catch (err) {
      console.error('Export error:', err);
      const msg = await getBlobErrorMessage(err);
      message.error(`Không thể xuất file: ${msg || 'lỗi không xác định'}`);
    } finally {
      setExporting(false);
    }
  };
  // Mô phỏng từ file Excel thời tiết: gửi file lên, nhận về file kết quả .xlsx (không ghi vào DB)

  const handleImportExcel = async (file) => {
    if (!fieldId) return;
    if (!file.name.toLowerCase().endsWith('.xlsx')) {
      message.error('Chỉ hỗ trợ file .xlsx');
      return;
    }
    setImporting(true);
    try {
      const form = new FormData();
      form.append('fieldId', fieldId);
      form.append('file', file);

      const res = await api.post('/simulation/import', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      const { fileBase64, irrigationEvents, ...sim } = res.data;

      const blob = base64ToBlob(fileBase64);
      const outName = `simulation_${file.name}`;

      setChartData(buildChartData(sim, irrigationEvents));
      setImportedFile({ name: outName, blob });

      message.success('Mô phỏng từ Excel hoàn tất');
    } catch (err) {
      console.error('Import error:', err);
      const serverMsg = (typeof err.response?.data === 'string' && err.response.data) || err.message;
      message.error(`Không thể mô phỏng từ file: ${serverMsg || 'lỗi không xác định'}`);
    } finally {
      setImporting(false);
    }
  };

  const fetchChartData = async (cropStartTime = selectedCrop) => {
    if (!fieldId) return;
    setLoading(true);
    try {
      const params = { fieldId };
      if (cropStartTime) params.cropStartTime = cropStartTime;

      const [simRes, historyRes] = await Promise.all([
        api.get('/simulation/chart', { params }),
        fieldService.get('/irrigation-history', { params }),
      ]);

      setChartData(buildChartData(simRes.data, historyRes.data));
      setImportedFile(null); // quay về dữ liệu đã lưu
    } catch (error) {
      console.error('Error details:', error);
      message.error('Không thể tải dữ liệu mô phỏng');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (fieldId && selectedCrop !== null) fetchChartData(selectedCrop);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fieldId, selectedCrop]);

  return (
    <div>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 24,
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        <Title level={4} style={{ margin: 0 }}>
          Kết quả mô phỏng
        </Title>
        <Space size={8} wrap>
          <Text strong>Mùa vụ:</Text>
          <Select
            style={{ width: 276 }}
            value={selectedCrop}
            onChange={setSelectedCrop}
            options={seasons.map((s) => ({
              value: s.cropStartTime,
              label: (
                <Space size={6}>
                  <span>{formatSeasonLabel(s)}</span>
                  {s.isCurrent && (
                    <Tag color="green" style={{ margin: 0 }}>
                      Đang chạy
                    </Tag>
                  )}
                </Space>
              ),
            }))}
            placeholder="Chọn mùa vụ"
            notFoundContent="Chưa có vụ nào"
          />
          <Tooltip title={isCurrentSelected ? '' : 'Chỉ có thể chạy mô phỏng cho vụ đang chạy'}>
            <Button
              type="primary"
              icon={<PlayCircleOutlined />}
              onClick={handleSimulate}
              loading={simulating}
              disabled={!isCurrentSelected || simulating}
            >
              Chạy mô phỏng
            </Button>
          </Tooltip>

          <Tooltip title="Chọn tệp .xlsx có các cột time, rad, temp, rain, humidity, wind. Nhấn Xuất Excel để lưu kết quả về máy.">
            <Upload
              accept=".xlsx"
              showUploadList={false}
              maxCount={1}
              disabled={importing}
              beforeUpload={(file) => {
                handleImportExcel(file);
                return false; // không để antd tự upload
              }}
            >
              <Button icon={<UploadOutlined />} loading={importing} disabled={importing}>
                Mô phỏng từ Excel
              </Button>
            </Upload>
          </Tooltip>

          <Button
            icon={<DownloadOutlined />}
            onClick={handleExportExcel}
            loading={exporting}
            disabled={exporting || chartData.length === 0}
          >
            Xuất Excel
          </Button>

          <Button icon={<ReloadOutlined />} onClick={() => fetchChartData(selectedCrop)} loading={loading}>
            Làm mới
          </Button>
        </Space>
      </div>
      {importedFile && (
        <div style={{ marginBottom: 16 }}>
          <Tag
            color="blue"
            closable
            onClose={(e) => {
              e.preventDefault();
              fetchChartData(selectedCrop);
            }}
          >
            Đang xem kết quả mô phỏng từ file (chưa lưu): {importedFile.name}
          </Tag>
        </div>
      )}
      {loading ? (
        <div style={{ textAlign: 'center', padding: '60px 10px' }}>
          <Spin size="large" />
        </div>
      ) : (
        <YieldTab data={chartData} />
      )}
    </div>
  );
};

export default SimulationDashboard;
