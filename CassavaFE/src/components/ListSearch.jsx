import { Input } from 'antd';
import { SearchOutlined } from '@ant-design/icons';

export default function ListSearch({ label, value, onChange }) {
  return (
    <Input
      placeholder={label}
      aria-label={label}
      value={value}
      prefix={<SearchOutlined />}
      allowClear
      onChange={(event) => onChange(event.target.value)}
    />
  );
}
