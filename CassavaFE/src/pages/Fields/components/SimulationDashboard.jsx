import React, { useEffect, useState } from 'react';
import { Typography, Spin, Button, Select, Space, Tag, message, Tooltip, Upload } from 'antd';
import { ReloadOutlined, PlayCircleOutlined, UploadOutlined, DownloadOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import api from '../../../services/api';
import fieldService from '../../../services/fieldService';
import YieldTab from '../FieldDetail/YieldTab';


const { Title, Text } = Typography;

const MONTH_MAP = { Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5, Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11 };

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
// const downloadBlob = (blob, filename) => {
//   const url = window.URL.createObjectURL(blob);
//   const a = document.createElement('a');
//   a.href = url;
//   a.download = filename;
//   document.body.appendChild(a);
//   a.click();
//   a.remove();
//   window.URL.revokeObjectURL(url);
// };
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

const SimulationDashboard = ({ fieldId, fieldName }) => {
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
    return () => { cancelled = true; };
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
  //const [exporting, setExporting] = useState(false);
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
// const handleImportExcel = async (file) => {
//   if (!fieldId) return;
//   if (!file.name.toLowerCase().endsWith('.xlsx')) {
//     message.error('Chỉ hỗ trợ file .xlsx');
//     return;
//   }
//   setImporting(true);
//   try {
//     const form = new FormData();
//     form.append('fieldId', fieldId);
//     form.append('file', file);

//     const res = await api.post('/simulation/import', form, {
//     responseType: 'blob',
//     headers: { 'Content-Type': 'multipart/form-data' },
//   });
//     downloadBlob(res.data, `simulation_import_${fieldId}.xlsx`);
//     message.success('Mô phỏng từ Excel hoàn tất, đã tải file kết quả');
//   } catch (err) {
//     console.error('Import error:', err);
//     const msg = await getBlobErrorMessage(err);
//     message.error(`Không thể mô phỏng từ file: ${msg || 'lỗi không xác định'}`);
//   } finally {
//     setImporting(false);
//   }
// };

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
    //downloadBlob(blob, outName);
    message.success('Mô phỏng từ Excel hoàn tất');
  } catch (err) {
    console.error('Import error:', err);
    const serverMsg = (typeof err.response?.data === 'string' && err.response.data) || err.message;
    message.error(`Không thể mô phỏng từ file: ${serverMsg || 'lỗi không xác định'}`);
  } finally {
    setImporting(false);
  }
};


// // Xuất kết quả mô phỏng đã lưu của vụ đang chọn ra Excel
// const handleExportExcel = async () => {
//   //if (!fieldId) return;
//   if (!fieldId) return;
//   if (importedFile) {
//     downloadBlob(importedFile.blob, importedFile.name);
//     return;
//   }
//   setExporting(true);
//   try {
//     const params = { fieldId };
//     if (selectedCrop) params.cropStartTime = selectedCrop;

//     const res = await api.get('/simulation/export', { params, responseType: 'blob' });
//     downloadBlob(res.data, `simulation_${file.name}`);
//     message.success('Đã xuất file Excel');
//   } catch (err) {
//     console.error('Export error:', err);
//     const msg = await getBlobErrorMessage(err);
//     message.error(`Không thể xuất file: ${msg || 'lỗi không xác định'}`);
//   } finally {
//     setExporting(false);
//   }
//   };

  // const fetchChartData = async (cropStartTime = selectedCrop) => {
  //   if (!fieldId) return;
  //   setLoading(true);
  //   try {
  //     const params = { fieldId };
  //     if (cropStartTime) params.cropStartTime = cropStartTime;

  //     const [simRes, historyRes] = await Promise.all([
  //       api.get('/simulation/chart', { params }),
  //       fieldService.get('/irrigation-history', { params }),
  //     ]);

  //     const { day, yield: yields, leafArea, labels } = simRes.data;

  //     // Aggregate irrigation_history events by day so the Irrigation chart on
  //     // this page matches the totals shown in HistoryTab (instead of the
  //     // simulation-predicted irrigation, which we ignore here on purpose).
  //     const historyRows = Array.isArray(historyRes.data) ? historyRes.data : [];
  //     const irrigationByDay = new Map();
  //     historyRows.forEach((h) => {
  //       const key = dayjs(h.time).format('YYYY-MM-DD');
  //       irrigationByDay.set(key, (irrigationByDay.get(key) || 0) + (Number(h.amount) || 0));
  //     });

  //     // Index simulation rows by their YYYY-MM-DD so we can look them up by date.
  //     const simByDay = new Map();
  //     (day || []).forEach((d, index) => {
  //       const dateObj = parseJavaDateString(d);
  //       if (!dateObj) return;
  //       simByDay.set(dayjs(dateObj).format('YYYY-MM-DD'), { raw: d, index });
  //     });

  //     // Walk a unified daily timeline from min(first sim day, first event day)
  //     // to max(last sim day, last event day). Without this, irrigation events
  //     // before the first sim day (e.g. simulation index 0, which the BE skips)
  //     // or after the last sim day would silently drop from the cumulative.
  //     const allKeys = [...simByDay.keys(), ...irrigationByDay.keys()];
  //     const formattedData = [];
  //     if (allKeys.length > 0) {
  //       allKeys.sort();
  //       const firstDay = dayjs(allKeys[0]);
  //       const lastDay = dayjs(allKeys[allKeys.length - 1]);
  //       let irrigationCumulative = 0;
  //       for (let d = firstDay; !d.isAfter(lastDay, 'day'); d = d.add(1, 'day')) {
  //         const key = d.format('YYYY-MM-DD');
  //         const sim = simByDay.get(key);
  //         irrigationCumulative += irrigationByDay.get(key) || 0;
  //         formattedData.push({
  //           time: d.format('DD/MM'),
  //           fullTime: sim ? sim.raw : d.toISOString(),
  //           yield: sim ? (yields?.[sim.index] ?? null) : null,
  //           irrigation: Number(irrigationCumulative.toFixed(2)),
  //           leafArea: sim ? (leafArea?.[sim.index] ?? null) : null,
  //           labileCarbon: sim ? (labels?.[sim.index] ?? null) : null,
  //         });
  //       }
  //     }
  //     setChartData(formattedData);
  //   } catch (error) {
  //     console.error('Error details:', error);
  //     message.error('Không thể tải dữ liệu mô phỏng');
  //   } finally {
  //     setLoading(false);
  //   }
  // };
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
    <div style={{ padding: '24px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24, flexWrap: 'wrap', gap: 12 }}>
        <Title level={3} style={{ margin: 0 }}>Kết quả mô phỏng: {fieldName || fieldId}</Title>
        <Space size={8} wrap>
          <Text strong>Mùa vụ:</Text>
          <Select
            style={{ minWidth: 260 }}
            value={selectedCrop}
            onChange={setSelectedCrop}
            options={seasons.map((s) => ({
              value: s.cropStartTime,
              label: (
                <Space size={6}>
                  <span>{formatSeasonLabel(s)}</span>
                  {s.isCurrent && <Tag color="green" style={{ margin: 0 }}>Đang chạy</Tag>}
                </Space>
              ),
            }))}
            placeholder="Chọn mùa vụ"
            notFoundContent="Chưa có vụ nào"
          />
          <Tooltip
            title={isCurrentSelected ? '' : 'Chỉ có thể chạy mô phỏng cho vụ đang chạy'}
          >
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
  

          <Tooltip title="Chọn file .xlsx (time, rad, temp, rain, humidity, wind) để mô phỏng. Kết quả tải về máy, không lưu vào hệ thống.">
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
        <div style={{ textAlign: 'center', padding: '100px' }}>
          <Spin size="large" tip="Đang tải dữ liệu biểu đồ..." />
        </div>
      ) : (
        <YieldTab data={chartData} />
      )}
    </div>
  );
};

export default SimulationDashboard;
