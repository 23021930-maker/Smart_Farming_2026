import { useEffect, useState } from 'react';
import { Card, Empty, Spin, message } from 'antd';
import {
  CloudOutlined,
  FireOutlined,
  ThunderboltOutlined,
  CompassOutlined,
  DashboardOutlined,
  ArrowLeftOutlined,
} from '@ant-design/icons';
import { Link, useParams } from 'react-router-dom';
import groupService from '../../services/groupService';
import StationLink from '../../components/StationLink';

const SENSOR_CONFIG = {
  temperature: { name: 'Nhiệt độ môi trường', unit: '°C', icon: <FireOutlined style={{ color: '#cf1322' }} /> },
  relativeHumidity: { name: 'Độ ẩm không khí', unit: '%', icon: <CloudOutlined style={{ color: '#096dd9' }} /> },
  rain: { name: 'Lượng mưa tích lũy', unit: 'mm', icon: <DashboardOutlined style={{ color: '#3f6600' }} /> },
  radiation: {
    name: 'Bức xạ mặt trời',
    unit: 'MJ/m²/h',
    icon: <ThunderboltOutlined style={{ color: '#d48806' }} />,
  },
  wind: { name: 'Tốc độ gió', unit: 'm/s', icon: <CompassOutlined style={{ color: '#531dab' }} /> },
};

const getSensorConfig = (sensorId) =>
  SENSOR_CONFIG[sensorId] || { name: sensorId, unit: '', icon: <DashboardOutlined /> };

const WeatherDashboard = () => {
  const { groupId } = useParams();

  const [groupInfo, setGroupInfo] = useState(null);
  const [groupSensors, setGroupSensors] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!groupId) return;
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      try {
        const [gRes, gsRes] = await Promise.all([
          groupService.get(`/${groupId}`),
          groupService.get(`/${groupId}/sensor`),
        ]);
        if (cancelled) return;
        setGroupInfo(gRes.data);
        setGroupSensors(gsRes.data || []);
      } catch (err) {
        console.error('Lỗi tải dữ liệu trạm thời tiết:', err);
        message.error('Không thể tải dữ liệu trạm thời tiết!');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [groupId]);

  if (loading)
    return (
      <div className="loading">
        <Spin />
        Đang tải cảm biến…
      </div>
    );

  return (
    <>
      <Link className="back-link" to="/weather">
        <ArrowLeftOutlined /> Danh sách trạm
      </Link>
      <div className="toolbar">
        <h1>{groupInfo?.name || groupId}</h1>
        <span>{groupSensors.length} cảm biến thời tiết</span>
      </div>
      <Card className="station-list">
        {groupSensors.length === 0 && (
          <Empty description={groupInfo ? 'Nhóm chưa có cảm biến thời tiết.' : 'Chưa tải được thông tin trạm.'} />
        )}
        {groupSensors.map(({ sensorId }) => {
          const { name, icon, unit } = getSensorConfig(sensorId);
          return (
            <StationLink
              key={sensorId}
              icon={icon}
              title={name + (unit ? ` (${unit})` : '')}
              to={`/weather/detail/${sensorId}?groupId=${groupId}`}
              action="Xem đồ thị"
              description={'ID cảm biến · ' + sensorId}
            />
          );
        })}
      </Card>
    </>
  );
};

export default WeatherDashboard;
