import { useRef, useState } from 'react';
import { Alert, Button, Card, DatePicker, Dropdown, Empty, Space, Typography } from 'antd';
import { DeleteOutlined, DownloadOutlined, DownOutlined, UploadOutlined } from '@ant-design/icons';
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

const sensors = [
  ['temperature', 'Nhiệt độ môi trường', '°C', 28, 4],
  ['relativeHumidity', 'Độ ẩm không khí', '%', 75, 9],
  ['rain', 'Lượng mưa tích lũy', 'mm', 0, 1],
  ['radiation', 'Bức xạ mặt trời', 'MJ/m²/h', 0, 2],
  ['wind', 'Tốc độ gió', 'm/s', 2, 0.8],
];
const columns = ['timestamp', ...sensors.flatMap(([id]) => [id + '_actual', id + '_predict'])];

function demoRows(model) {
  return Array.from({ length: 24 }, (_, hour) => {
    const row = { timestamp: String(hour).padStart(2, '0') + ':00', time: new Date().setHours(hour, 0, 0, 0) };
    sensors.forEach(([id, , , base, amplitude], index) => {
      const signal = Math.sin((hour - 6) * Math.PI / 12);
      const actual = id === 'rain' ? Math.max(0, hour - 14) * 0.4
        : base + amplitude * (id === 'relativeHumidity' ? -signal : signal);
      row[id + '_actual'] = +Math.max(0, actual).toFixed(2);
      row[id + '_predict'] = +Math.max(0, actual + amplitude * 0.2
        * Math.cos(hour + index + (model === 'LSTM' ? 0 : 1))).toFixed(2);
    });
    return row;
  });
}

function readCsv(text, series) {
  const [header, ...lines] = text.trim().split(/\r?\n/);
  const delimiter = header.includes(';') ? ';' : ',';
  const split = line => line.trim().split(delimiter).map(cell => cell.trim().replace(/^"(.*)"$/, '$1'));
  const aliases = { Temperature: 'temperature', RH: 'relativeHumidity', Humidity: 'relativeHumidity', Rain: 'rain', Radiation: 'radiation', Wind: 'wind' };
  const names = split(header).map(name => {
    if (name === 'Time') return 'timestamp';
    return series && Object.hasOwn(aliases, name) ? aliases[name] + '_' + series : name;
  });
  const required = series ? ['timestamp', ...sensors.map(([id]) => id + '_' + series)] : columns;
  const missing = required.filter(name => !names.includes(name));
  if (missing.length) throw new Error('Thiếu cột: ' + missing.join(', '));
  const rows = [];
  lines.forEach((line, i) => {
    if (!line.trim()) return;
    const values = split(line);
    const row = Object.fromEntries(names.map((name, j) => [name, values[j]]));
    if (!row.timestamp || values.length !== names.length) throw new Error('Dòng CSV không hợp lệ: ' + (i + 2));
    const clock = /^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(row.timestamp);
    if (clock) {
      const [hours, minutes, seconds = 0] = row.timestamp.split(':').map(Number);
      row.time = new Date().setHours(hours, minutes, seconds, 0);
    } else {
      const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(row.timestamp);
      row.time = Date.parse(dateOnly ? row.timestamp + 'T00:00:00' : row.timestamp.replace(/^(\d{4}-\d{2}-\d{2}) /, '$1T'));
    }
    if (!Number.isFinite(row.time)) throw new Error('Thời gian không hợp lệ ở dòng ' + (i + 2));
    for (const key of required.slice(1)) {
      if (!row[key] || !Number.isFinite(Number(row[key]))) {
        throw new Error('Giá trị không hợp lệ ở dòng ' + (i + 2) + ', cột ' + key);
      }
      row[key] = Number(row[key]);
    }
    rows.push(Object.fromEntries([...required, 'time'].map(key => [key, row[key]])));
  });
  if (!rows.length) throw new Error('Tệp CSV chưa có dữ liệu.');
  return rows;
}

export default function WeatherAnomaly({ separateFiles = false }) {
  const [model, setModel] = useState('LSTM');
  const [files, setFiles] = useState({});
  const [results, setResults] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const input = useRef(null);
  const importSeries = useRef(null);
  const file = files[model];
  const [dateRange, setDateRange] = useState(null);
  const source = results[model] ?? (separateFiles ? [] : demoRows(model));
  const latest = source.reduce((max, row) => Math.max(max, row.time), -Infinity);
  const defaultStart = separateFiles ? -Infinity : latest - 86400000;
  const start = dateRange ? dateRange[0].startOf('day').valueOf() : defaultStart;
  const end = dateRange ? dateRange[1].endOf('day').valueOf() : latest;
  const rows = source.filter(row => row.time >= start && row.time <= end);

  function run() {
    let data = file?.rows;
    if (separateFiles) {
      const byTime = new Map();
      for (const dataset of [files.actual, files.predict]) {
        for (const row of dataset?.rows ?? []) {
          byTime.set(row.time, { ...byTime.get(row.time), ...row });
        }
      }
      data = Array.from(byTime.values()).sort((a, b) => a.time - b.time);
    }
    setResults(previous => ({ ...previous, [model]: data }));
  }

  function exportPredictions() {
    const predictKeys = sensors.map(([id]) => id + '_predict');
    const lines = [['timestamp', ...predictKeys].join(',')];
    for (const row of rows) {
      const timestamp = '"' + row.timestamp.replaceAll('"', '""') + '"';
      lines.push([timestamp, ...predictKeys.map(key => row[key])].join(','));
    }
    const csv = new Blob(['\uFEFF', lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(csv);
    const link = document.createElement('a');
    link.href = url;
    link.download = model.replaceAll(' ', '_') + '_predict.csv';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function importFile(event) {
    const selected = event.target.files[0];
    event.target.value = '';
    if (!selected) return;
    setBusy(true);
    setError('');
    try {
      if (!/\.csv$/i.test(selected.name)) throw new Error('Vui lòng chọn tệp .csv.');
      const series = separateFiles ? importSeries.current : null;
      const data = readCsv(await selected.text(), series);
      setFiles(previous => ({ ...previous, [series ?? model]: { name: selected.name, rows: data } }));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Space direction="vertical" size="middle" style={{ display: 'flex', padding: 24 }}>
      <Card title={separateFiles ? 'Xem dữ liệu dự đoán' : 'TEST_anomaly_2026'}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
          {separateFiles ? (
            <Dropdown trigger={['click']} disabled={busy} menu={{
              items: [{ key: 'actual', label: 'Import Actual' }, { key: 'predict', label: 'Import Predict' }],
              onClick: ({ key }) => { importSeries.current = key; input.current.click(); },
            }}>
              <Button color="green" variant="filled" loading={busy} icon={<UploadOutlined />}>Import <DownOutlined /></Button>
            </Dropdown>
          ) : (
            <>
              <Dropdown
                trigger={['click']}
                disabled={busy}
                menu={{
                  selectable: true,
                  selectedKeys: [model],
                  items: ['LSTM', 'Chronos 2'].map(name => ({ key: name, label: name })),
                  onClick: ({ key }) => { setModel(key); setError(''); },
                }}
              >
                <Button color="blue" variant="solid" disabled={busy}>Model: {model} <DownOutlined /></Button>
              </Dropdown>
              <Button color="green" variant="filled" loading={busy} icon={<UploadOutlined />} onClick={() => input.current.click()}>Import CSV</Button>
            </>
          )}
          <Button
            color="green"
            variant="solid"
            disabled={busy || (separateFiles ? !files.actual && !files.predict : !file)}
            onClick={run}
          >
            Run
          </Button>
          {separateFiles && (
            <Button danger icon={<DeleteOutlined />} disabled={busy || (!files.actual && !files.predict)}
              onClick={() => {
                setFiles({});
                setResults({});
                setError('');
                setDateRange(null);
              }}>
              Delete
            </Button>
          )}
          {!separateFiles && <Button color="blue" variant="filled" icon={<DownloadOutlined />}
            disabled={busy || !results[model] || !rows.length} onClick={exportPredictions}>
            Export CSV
          </Button>}
          <input hidden type="file" accept=".csv,text/csv" ref={input} onChange={importFile} />
          {separateFiles && ['actual', 'predict'].map(series => files[series] && (
            <Typography.Text key={series}>{series === 'actual' ? 'Actual' : 'Predict'}: {files[series].name}</Typography.Text>
          ))}
          {file && <Typography.Text>{file.name} · {file.rows.length} dòng</Typography.Text>}
          <Space wrap style={{ marginInlineStart: 'auto', maxWidth: '100%' }}>
            <Typography.Text strong>Chọn thời gian:</Typography.Text>
            <DatePicker.RangePicker value={dateRange} onChange={setDateRange}
              format="DD/MM/YYYY" placeholder={['Từ ngày', 'Đến ngày']} />
          </Space>
        </div>
        {error && <Alert style={{ marginTop: 12 }} type="error" showIcon title={error} />}
      </Card>
      {!rows.length ? <Empty description={separateFiles && !source.length ? 'Nhập tệp CSV và nhấn Run để xem biểu đồ.' : 'Không có dữ liệu trong khoảng thời gian đã chọn.'} /> : sensors.map(([id, name, unit]) => (
        <Card key={id} title={name + ' (' + unit + ')'}>
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={rows}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="timestamp" minTickGap={32} />
              <YAxis width={48} domain={['auto', 'auto']} />
              <Tooltip /><Legend />
              <Line dataKey={id + '_actual'} name="Actual" stroke="#1677ff" strokeWidth={2} dot={rows.length === 1} isAnimationActive={false} />
              <Line dataKey={id + '_predict'} name="Predict" stroke="#c05a00" strokeDasharray="6 3" strokeWidth={2} dot={rows.length === 1} isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
        </Card>
      ))}
    </Space>
  );
}
