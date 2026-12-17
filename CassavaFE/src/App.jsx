import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Spin } from 'antd';
import AuthForm from './pages/Auth/AuthForm';

const MainLayout = lazy(() => import('./components/Layout/MainLayout'));

const FieldList = lazy(() => import('./pages/Fields/FieldList'));
const FieldDetail = lazy(() => import('./pages/Fields/FieldDetail'));
const FieldGroupList = lazy(() => import('./pages/FieldGroups/FieldGroupList'));
const FieldSoilSensors = lazy(() => import('./pages/Fields/FieldSoilSensors'));
const WeatherDashboard = lazy(() => import('./pages/Weather/WeatherDashboard'));
const WeatherDetail = lazy(() => import('./pages/Weather/WeatherDetail'));
const WeatherAnomaly = lazy(() => import('./pages/Weather/WeatherAnomaly'));
const WeatherGroupList = lazy(() => import('./pages/Weather/WeatherGroupList'));
const UserList = lazy(() => import('./pages/Users/UserList'));

export default function App() {
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <Suspense
        fallback={
          <div className="loading">
            <Spin size="large" />
          </div>
        }
      >
        <Routes>
          <Route path="/login" element={<AuthForm key="login" />} />
          <Route path="/register" element={<AuthForm key="register" register />} />
          <Route element={<MainLayout />}>
            <Route path="/" element={<Navigate to="/fields" replace />} />
            <Route path="/fields" element={<FieldList />} />
            <Route path="/fields/:id" element={<FieldDetail />} />
            <Route path="/field-groups" element={<FieldGroupList />} />
            <Route path="/fields/:fieldId/soil-sensor" element={<FieldSoilSensors />} />
            <Route path="/predictions" element={<WeatherAnomaly key="predictions" separateFiles />} />
            <Route path="/weather" element={<WeatherGroupList />} />
            <Route path="/weather/test-anomaly-2026" element={<WeatherAnomaly />} />
            <Route path="/weather/:groupId" element={<WeatherDashboard />} />
            <Route path="/weather/detail/:sensorId" element={<WeatherDetail />} />
            <Route path="/users" element={<UserList />} />
            <Route path="*" element={<Navigate to="/fields" replace />} />
          </Route>
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
