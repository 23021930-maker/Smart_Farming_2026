import React from 'react';
import { Row, Col, Card, Empty } from 'antd';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

const YieldTab = ({ data }) => {
  if (!data || data.length === 0) {
    return <Empty description="Chưa có dữ liệu mô phỏng" style={{ padding: 50 }} />;
  }

  const renderAreaChart = (title, dataKey, color, unit) => (
    <Card title={title + ' (' + unit + ')'}>
      <div style={{ width: '100%', height: 280 }}>
        <ResponsiveContainer>
          <AreaChart data={data} syncId="simulationSync">
            {/* Định nghĩa dải màu Gradient để đồ thị trông chuyên nghiệp hơn */}
            <defs>
              <linearGradient id={`color${dataKey}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={color} stopOpacity={0.36} />
                <stop offset="95%" stopColor={color} stopOpacity={0} />
              </linearGradient>
            </defs>

            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
            <XAxis
              dataKey="time"
              minTickGap={40}
              tick={{ fontSize: 12, fill: '#666' }}
              axisLine={{ stroke: '#ddd' }}
            />
            <YAxis tick={{ fontSize: 12, fill: '#666' }} axisLine={{ stroke: '#ddd' }} />
            <Tooltip
              contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}
              formatter={(value) => [`${value} ${unit}`, title]}
            />

            <Area
              type="monotone"
              dataKey={dataKey}
              stroke={color}
              strokeWidth={3}
              fillOpacity={1}
              fill={`url(#color${dataKey})`} // Sử dụng Gradient đã định nghĩa ở trên
              name={title}
              isAnimationActive={false}
              dot={data.length === 1}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );

  return (
    <Row gutter={[0, 16]} className="yield-charts">
      <Col xs={24} lg={12}>
        {renderAreaChart('Lượng tưới tích lũy', 'irrigation', '#0088FE', 'mm')}
      </Col>
      <Col xs={24} lg={12}>
        {renderAreaChart('Sản lượng', 'yield', '#8884d8', 'kg')}
      </Col>
      <Col xs={24} lg={12}>
        {renderAreaChart('Diện tích lá', 'leafArea', '#138357', 'm²')}
      </Col>
      <Col xs={24} lg={12}>
        {renderAreaChart('Carbon linh động', 'labileCarbon', '#a66300', 'g')}
      </Col>
    </Row>
  );
};

export default YieldTab;
