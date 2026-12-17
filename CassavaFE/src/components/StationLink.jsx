import { RightOutlined } from '@ant-design/icons';
import { Link } from 'react-router-dom';

export default function StationLink({ to, title, icon, description, action }) {
  return (
    <Link to={to} className="station-link">
      <span className="station-icon">{icon}</span>
      <span>
        <strong>{title}</strong>
        <span className="station-meta">{description}</span>
      </span>
      <span className="station-action">{action}</span>
      <RightOutlined />
    </Link>
  );
}
