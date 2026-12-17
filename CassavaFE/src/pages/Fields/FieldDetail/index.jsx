// src/pages/Fields/FieldDetail/index.jsx
import React, { useState, useEffect } from 'react';
import { Tabs, Card, Tag, Alert, Grid } from 'antd';
import { ArrowLeftOutlined, ExperimentOutlined, ThunderboltOutlined } from '@ant-design/icons';
import { useParams, Link, useLocation } from 'react-router-dom';

import SensorHistory from '../../../components/SensorHistory';
import HistoryTab from './HistoryTab';
import DiseaseTab from './DiseaseTab';
import SimulationDashboard from '../components/SimulationDashboard';
import fieldService from '../../../services/fieldService';
import ManualIrrigationTab from './ManualIrrigationTab';

const FieldDetailIndex = () => {
  const { md } = Grid.useBreakpoint();
  const { id } = useParams();
  const { state } = useLocation();
  const [field, setField] = useState(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    const request = new AbortController();
    fieldService
      .get(`/field/${id}`, { signal: request.signal })
      .then(({ data }) => {
        setField(data);
        setError(!data);
      })
      .catch(() => {
        if (!request.signal.aborted) setError(true);
      });
    return () => request.abort();
  }, [id]);

  const fieldName = field?.name || id;
  const fieldMode = field?.mode || 'SIMULATION';
  const isAuto = field?.autoIrrigation;
  const tabItems = [
    { key: '1', label: 'Theo dõi tưới tiêu', children: <SensorHistory sensorId="soilHumidity" fieldId={id} /> },
    ...(isAuto === true
      ? [
          {
            key: '2',
            label: 'Dự đoán sản lượng',
            children: <SimulationDashboard fieldId={id} />,
          },
        ]
      : []),
    ...(isAuto === false
      ? [
          {
            key: '2-manual',
            label: 'Cài đặt tưới tay',
            children: <ManualIrrigationTab fieldId={id} fieldName={fieldName} fieldMode={fieldMode} />,
          },
        ]
      : []),
    { key: '3', label: 'Lịch sử tưới', children: <HistoryTab fieldId={id} /> },
    { key: '4', label: 'Tình trạng bệnh', children: <DiseaseTab /> },
  ];

  const modeTag =
    fieldMode === 'OPERATION' ? (
      <Tag color="volcano" icon={<ThunderboltOutlined />} style={{ marginLeft: 12 }}>
        Thực thi
      </Tag>
    ) : (
      <Tag color="purple" icon={<ExperimentOutlined />} style={{ marginLeft: 12 }}>
        Mô phỏng
      </Tag>
    );

  return (
    <>
      <Link to={state?.list || '/fields'} className="back-link">
        <ArrowLeftOutlined /> Danh sách cánh đồng
      </Link>
      <div className="toolbar">
        <h1>{fieldName}</h1>
        {field && modeTag}
      </div>
      {error && <Alert type="error" title="Không tải được thông tin cánh đồng." showIcon />}
      <Card className="field-detail">
        <Tabs
          key={id}
          defaultActiveKey="1"
          items={tabItems}
          renderTabBar={
            md
              ? undefined
              : ({ activeKey, onTabClick }) => (
                  <div className="field-tab-buttons" role="group" aria-label="Chi tiết cánh đồng">
                    {tabItems.map((item) => (
                      <button
                        key={item.key}
                        aria-pressed={item.key === activeKey}
                        onClick={(event) => onTabClick(item.key, event)}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                )
          }
        />
      </Card>
    </>
  );
};

export default FieldDetailIndex;
