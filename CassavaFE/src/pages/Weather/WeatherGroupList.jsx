import { useEffect, useState } from 'react';
import { Card, Empty, Spin, Tag, message } from 'antd';
import { CloudOutlined, ExperimentOutlined } from '@ant-design/icons';
import groupService from '../../services/groupService';
import fieldService from '../../services/fieldService';
import StationLink from '../../components/StationLink';
import ListSearch from '../../components/ListSearch';
import { matches } from '../../components/search';

const anomaly = { id: 'test-anomaly-2026', name: 'TEST_anomaly_2026' };

export default function WeatherGroupList() {
  const [query, setQuery] = useState('');
  const [groups, setGroups] = useState([]);
  const [fieldCountByGroup, setFieldCountByGroup] = useState({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      try {
        const [gRes, fRes] = await Promise.all([groupService.get(''), fieldService.get('/field')]);
        if (cancelled) return;
        setGroups(gRes.data || []);
        const counts = {};
        (fRes.data || []).forEach((f) => {
          if (!f.groupId) return;
          counts[f.groupId] = (counts[f.groupId] || 0) + 1;
        });
        setFieldCountByGroup(counts);
      } catch (err) {
        console.error('Lỗi tải danh sách nhóm:', err);
        message.error('Không thể tải danh sách nhóm cánh đồng.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  const stations = [...groups];
  const previous = stations.findIndex((group) => group.name === 'TEST_anomaly_2025');
  stations.splice(previous < 0 ? stations.length : previous + 1, 0, anomaly);

  const visible = stations.filter((group) => matches(query, group.name));
  return (
    <>
      <div className="toolbar">
        <h1>Trạm thời tiết</h1>
        <ListSearch label="Tìm theo tên nhóm" value={query} onChange={setQuery} />
      </div>
      <Card className="station-list">
        <Spin spinning={loading}>
          {visible.length === 0 && <Empty description="Không tìm thấy nhóm phù hợp" />}
          {visible.map((group) => (
            <StationLink
              key={group.id}
              to={`/weather/${group.id}`}
              title={group.name}
              icon={group === anomaly ? <ExperimentOutlined /> : <CloudOutlined />}
              action={group === anomaly ? 'Phân tích CSV' : 'Xem trạm'}
              description={
                group === anomaly ? (
                  'So sánh dữ liệu thực tế và dự báo, phát hiện bất thường'
                ) : (
                  <>
                    <Tag color="green">{fieldCountByGroup[group.id] || 0} cánh đồng</Tag>
                    {group.createdAt && ' · Tạo ngày ' + new Date(group.createdAt).toLocaleDateString('vi-VN')}
                  </>
                )
              }
            />
          ))}
        </Spin>
      </Card>
    </>
  );
}
