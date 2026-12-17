import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeftOutlined } from '@ant-design/icons';
import SensorHistory from '../../components/SensorHistory';

export default function WeatherDetail() {
  const { sensorId } = useParams();
  const [search] = useSearchParams();
  const fieldId = search.get('fieldId');
  const groupId = search.get('groupId');
  const back = fieldId ? `/fields/${fieldId}/soil-sensor` : groupId ? `/weather/${groupId}` : '/weather';
  return (
    <>
      <Link className="back-link" to={back}>
        <ArrowLeftOutlined /> Quay lại trạm quan trắc
      </Link>
      <SensorHistory key={back + sensorId} fieldId={fieldId} groupId={groupId} sensorId={sensorId} />
    </>
  );
}
