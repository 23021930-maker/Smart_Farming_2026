import { useEffect, useState } from 'react';
import { Card, Spin, message } from 'antd';
import { ExperimentOutlined, ArrowLeftOutlined } from '@ant-design/icons';
import { Link, useLocation, useParams } from 'react-router-dom';
import fieldService from '../../services/fieldService';
import StationLink from '../../components/StationLink';

export default function FieldSoilSensors() {
  const { state } = useLocation();
  const { fieldId } = useParams();

  const [fieldInfo, setFieldInfo] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!fieldId) return;
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      try {
        const res = await fieldService.get(`/field/${fieldId}`);
        if (!cancelled) setFieldInfo(res.data);
      } catch (err) {
        console.error('Lỗi tải thông tin cánh đồng:', err);
        message.error('Không thể tải thông tin cánh đồng!');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [fieldId]);

  if (loading)
    return (
      <div className="loading">
        <Spin />
        Đang tải cảm biến…
      </div>
    );

  return (
    <>
      <Link className="back-link" to={state?.list || '/fields'}>
        <ArrowLeftOutlined /> Danh sách cánh đồng
      </Link>
      <div className="toolbar">
        <h1>Cảm biến · {fieldInfo?.name || fieldId}</h1>
      </div>
      <Card className="station-list">
        <StationLink
          title="Độ ẩm đất (%)"
          description="So sánh độ ẩm ở độ sâu 30 cm và 60 cm"
          icon={<ExperimentOutlined />}
          action="Xem đồ thị"
          to={`/weather/detail/soilHumidity?fieldId=${fieldId}`}
        />
      </Card>
    </>
  );
}
