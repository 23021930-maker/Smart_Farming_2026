import { useEffect, useState } from 'react';
import { Alert, Button, Form, Input, message } from 'antd';
import { UserOutlined, LockOutlined, MailOutlined } from '@ant-design/icons';
import { Link, useNavigate } from 'react-router-dom';
import api from '../../services/api';
import logo from '../../assets/images/logo-uet.png';
import './auth.css';

export default function AuthForm({ register = false }) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const title = register ? 'Đăng ký tài khoản' : 'Đăng nhập';

  useEffect(() => {
    document.title = title + ' · Smart Farming';
  }, [title]);

  async function submit({ username, password, email }) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      if (register) {
        await api.post('api/auth/register', { username, password, email });
        message.success('Đăng ký thành công!');
        navigate('/login');
      } else {
        const { data } = await api.post('api/auth/login', { username, password });
        localStorage.setItem('user', JSON.stringify(data));
        navigate('/fields', { replace: true });
      }
    } catch (err) {
      if (!err.response || err.response.status >= 500)
        setError('Không thể kết nối đến máy chủ. Vui lòng thử lại.');
      else
        setError(
          register
            ? 'Không thể đăng ký. Vui lòng kiểm tra lại thông tin.'
            : 'Tên tài khoản hoặc mật khẩu chưa đúng.',
        );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-page">
      <div className="auth-landscape">
        <div className="brand">
          <img src={logo} alt="UET" /> Smart Farming
        </div>
        <div className="auth-caption">
          Theo dõi cánh đồng
          <br />
          và quản lý tưới tiêu
        </div>
      </div>
      <section className="auth-panel">
        <Form
          layout="vertical"
          size="large"
          name={register ? 'register' : 'login'}
          requiredMark={false}
          onFinish={submit}
          onValuesChange={() => setError('')}
        >
          <h1>{title}</h1>
          {error && <Alert type="error" showIcon title={error} />}
          <Form.Item
            name="username"
            label="Tên tài khoản"
            rules={[{ required: true, whitespace: true, message: 'Vui lòng nhập tên tài khoản.' }]}
          >
            <Input autoComplete="username" prefix={<UserOutlined />} placeholder="Nhập tên tài khoản" />
          </Form.Item>
          {register && (
            <Form.Item
              name="email"
              label="Email"
              rules={[
                { required: true, message: 'Vui lòng nhập email.' },
                { type: 'email', message: 'Email chưa đúng định dạng.' },
              ]}
            >
              <Input
                autoComplete="email"
                inputMode="email"
                prefix={<MailOutlined />}
                placeholder="ten@example.com"
              />
            </Form.Item>
          )}
          <Form.Item
            name="password"
            label="Mật khẩu"
            rules={[{ required: true, message: 'Vui lòng nhập mật khẩu.' }]}
          >
            <Input.Password
              autoComplete={register ? 'new-password' : 'current-password'}
              prefix={<LockOutlined />}
              placeholder="Nhập mật khẩu"
            />
          </Form.Item>
          {register && (
            <Form.Item
              name="confirmPassword"
              label="Xác nhận mật khẩu"
              dependencies={['password']}
              rules={[
                { required: true, message: 'Vui lòng xác nhận mật khẩu.' },
                ({ getFieldValue }) => ({
                  validator: (_, value) =>
                    !value || value === getFieldValue('password')
                      ? Promise.resolve()
                      : Promise.reject(new Error('Mật khẩu xác nhận không khớp.')),
                }),
              ]}
            >
              <Input.Password
                autoComplete="new-password"
                prefix={<LockOutlined />}
                placeholder="Nhập lại mật khẩu"
              />
            </Form.Item>
          )}
          <Button type="primary" htmlType="submit" loading={busy} block>
            {register ? 'Đăng ký' : 'Đăng nhập'}
          </Button>
          <p>
            {register ? 'Đã có tài khoản?' : 'Chưa có tài khoản?'}{' '}
            <Link to={register ? '/login' : '/register'}>{register ? 'Đăng nhập' : 'Đăng ký ngay'}</Link>
          </p>
        </Form>
      </section>
    </main>
  );
}
