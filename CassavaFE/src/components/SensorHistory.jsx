import { useEffect, useMemo, useState } from 'react';
import { Card, Button, Spin, Alert, Empty, DatePicker } from 'antd';
import { ReloadOutlined } from '@ant-design/icons';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  AreaChart,
  Area,
  Brush,
} from 'recharts';
import dayjs from 'dayjs';
import api from '../services/api';

const { RangePicker } = DatePicker;

const SOIL_SERIES = [
  { id: 'humidity30', label: 'Độ ẩm đất 30 cm', color: '#086f5b' },
  { id: 'humidity60', label: 'Độ ẩm đất 60 cm', color: '#3c65c2' },
];

const SENSOR_NAMES_VI = {
  temperature: 'Nhiệt độ môi trường',
  relativeHumidity: 'Độ ẩm không khí',
  humidity30: 'Độ ẩm đất 30 cm',
  humidity60: 'Độ ẩm đất 60 cm',
  soilHumidity: 'Độ ẩm đất (30 cm & 60 cm)',
  rain: 'Lượng mưa tích lũy',
  rainfall: 'Lượng mưa tích lũy',
  radiation: 'Bức xạ mặt trời',
  wind: 'Tốc độ gió',
  wind_speed: 'Tốc độ gió',
};

const getChartColor = (id) => {
  switch (id) {
    case 'temperature':
      return '#ff4d4f';
    case 'relativeHumidity':
      return '#1890ff';
    case 'humidity30':
      return '#086f5b';
    case 'humidity60':
      return '#3c65c2';
    case 'rainfall':
    case 'rain':
      return '#52c41a';
    default:
      return '#722ed1';
  }
};

// Intl.DateTimeFormat chèn ký tự narrow no-break space (U+202F) giữa giờ và ngày trên một số runtime,
// gộp mọi whitespace về space thường để tránh lệch render giữa browser.
const units = {
  temperature: '°C',
  relativeHumidity: '%',
  rain: 'mm',
  rainfall: 'mm',
  radiation: 'MJ/m²/h',
  wind: 'm/s',
  wind_speed: 'm/s',
  humidity30: '%',
  humidity60: '%',
};
const timeZone = 'Asia/Ho_Chi_Minh';
const tickFormat = new Intl.DateTimeFormat('vi-VN', {
  hour: '2-digit',
  minute: '2-digit',
  day: '2-digit',
  month: '2-digit',
  timeZone,
});
const fullFormat = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short', timeZone });

export default function SensorHistory({ sensorId, fieldId, groupId }) {
  const [samples, setSamples] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [dateRange, setDateRange] = useState(null);
  const [revision, setRevision] = useState(0);
  const isSoilHumidity = sensorId === 'soilHumidity';
  const sensorName = SENSOR_NAMES_VI[sensorId] || sensorId;
  const unit = units[sensorId] || '';

  useEffect(() => {
    const request = new AbortController();
    async function load() {
      setLoading(true);
      setError('');
      try {
        if (!fieldId && !groupId) throw new Error('Thiếu thông tin trạm.');
        const ids = isSoilHumidity ? SOIL_SERIES.map((s) => s.id) : [sensorId];
        const url = groupId ? '/sensor-values/group-history' : '/sensor-values/history';
        const responses = await Promise.all(
          ids.map((id) =>
            api.get(url, {
              params: { fieldId, groupId, sensorId: id },
              signal: request.signal,
            }),
          ),
        );
        if (request.signal.aborted) return;
        const buckets = new Map();
        responses.forEach(({ data }, i) => {
          for (const item of data || []) {
            const time = new Date(item.time).getTime();
            if (!Number.isFinite(time)) continue;
            const row = buckets.get(time) || { t: time };
            row[isSoilHumidity ? ids[i] : 'value'] = item.value;
            buckets.set(time, row);
          }
        });
        setSamples([...buckets.values()].sort((a, b) => a.t - b.t));
      } catch {
        if (!request.signal.aborted) setError('Không thể tải dữ liệu cảm biến. Hãy thử làm mới.');
      } finally {
        if (!request.signal.aborted) setLoading(false);
      }
    }
    load();
    return () => request.abort();
  }, [sensorId, fieldId, groupId, isSoilHumidity, revision]);

  const latest = samples.at(-1)?.t;
  const data = useMemo(() => {
    const start = dateRange ? dateRange[0].startOf('day').valueOf() : latest - 86400000;
    const end = dateRange ? dateRange[1].endOf('day').valueOf() : latest;
    return samples
      .filter((row) => row.t >= start && row.t <= end)
      .map((row) => ({
        ...row,
        time: tickFormat.format(row.t),
        fullTime: fullFormat.format(row.t),
      }));
  }, [samples, dateRange, latest]);

  return (
    <>
      <div className="toolbar">
        <RangePicker
          value={dateRange}
          onChange={setDateRange}
          format="DD/MM/YYYY"
          defaultPickerValue={latest ? [dayjs(latest), dayjs(latest)] : undefined}
          placeholder={['Từ ngày', 'Đến ngày']}
        />
        <Button icon={<ReloadOutlined />} loading={loading} onClick={() => setRevision((value) => value + 1)}>
          Làm mới
        </Button>
      </div>
      <Card
        title={sensorName + (unit ? ' (' + unit + ')' : '')}
        extra={
          <span>
            {dateRange ? 'Khoảng đã chọn' : '24 giờ gần nhất'} · {groupId ? 'Trạm thời tiết' : 'Cánh đồng'}
          </span>
        }
      >
        {loading ? (
          <div className="loading">
            <Spin />
          </div>
        ) : error ? (
          <Alert type="error" showIcon title={error} />
        ) : data.length > 0 && isSoilHumidity ? (
          <div style={{ width: '100%', height: 'clamp(300px, 48vh, 450px)' }}>
            <ResponsiveContainer>
              <LineChart data={data} margin={{ top: 10, right: 30, left: 0, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="time" interval="preserveStartEnd" minTickGap={24} fontSize={12} />
                <YAxis unit="%" domain={[0, 100]} />
                <Tooltip labelFormatter={(_, payload) => payload[0]?.payload?.fullTime} />
                <Legend verticalAlign="top" wrapperStyle={{ paddingBottom: 15 }} />
                <Brush dataKey="time" height={30} stroke="#08765c" />
                {SOIL_SERIES.map((s) => (
                  <Line
                    key={s.id}
                    type="monotone"
                    dataKey={s.id}
                    name={s.label}
                    stroke={s.color}
                    strokeWidth={2}
                    dot={data.length === 1}
                    connectNulls
                    isAnimationActive={false}
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
        ) : data.length > 0 ? (
          <div style={{ width: '100%', height: 'clamp(300px, 48vh, 450px)' }}>
            <ResponsiveContainer>
              <AreaChart data={data} margin={{ top: 10, right: 30, left: 0, bottom: 20 }}>
                <defs>
                  <linearGradient id="colorValue" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={getChartColor(sensorId)} stopOpacity={0.38} />
                    <stop offset="95%" stopColor={getChartColor(sensorId)} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="time" interval="preserveStartEnd" minTickGap={24} fontSize={12} />
                <YAxis />
                <Tooltip
                  labelStyle={{ fontWeight: 'bold' }}
                  formatter={(value) => [value + ' ' + unit, sensorName]}
                  labelFormatter={(_, payload) => payload[0]?.payload?.fullTime}
                />
                <Brush dataKey="time" height={30} stroke={getChartColor(sensorId)} />
                <Area
                  type="monotone"
                  dataKey="value"
                  stroke={getChartColor(sensorId)}
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#colorValue)"
                  isAnimationActive={false}
                  dot={data.length === 1}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <Empty description="Không có dữ liệu lịch sử cho khoảng thời gian này" />
        )}
      </Card>
    </>
  );
}
