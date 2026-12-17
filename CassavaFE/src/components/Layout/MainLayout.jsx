import { useEffect, useState } from 'react';
import { Layout, Menu, Button, Dropdown, Avatar, Drawer, Modal, Descriptions, Grid } from 'antd';
import {
  AppstoreOutlined,
  ApartmentOutlined,
  CloudOutlined,
  LineChartOutlined,
  LogoutOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  UserOutlined,
  TeamOutlined,
  DownOutlined,
  CloseOutlined,
} from '@ant-design/icons';
import { useNavigate, Outlet, useLocation, Navigate, Link } from 'react-router-dom';
import logoUet from '../../assets/images/logo-uet.png';

const { Header, Sider, Content } = Layout;
const sections = [
  { key: '/fields', icon: <AppstoreOutlined />, label: 'Quản lý cánh đồng' },
  { key: '/field-groups', icon: <ApartmentOutlined />, label: 'Nhóm cánh đồng' },
  { key: '/weather', icon: <CloudOutlined />, label: 'Dữ liệu thời tiết' },
  { key: '/predictions', icon: <LineChartOutlined />, label: 'Xem dữ liệu dự đoán' },
  { key: '/users', icon: <TeamOutlined />, label: 'Danh sách người dùng', admin: true },
];

export default function MainLayout() {
  const [collapsed, setCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [profile, setProfile] = useState(false);
  const { lg } = Grid.useBreakpoint();
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const user = JSON.parse(localStorage.getItem('user') || 'null');
  const section = new URLSearchParams(search).has('fieldId') ? '/fields' : '/' + pathname.split('/')[1];
  const current = sections.find((item) => item.key === section);
  useEffect(() => {
    document.title = (current?.label ?? 'Trang chủ') + ' · Smart Farming';
    window.scrollTo(0, 0);
  }, [current, pathname]);

  if (!user?.accessToken) return <Navigate to="/login" replace />;
  if (current?.admin && !user.isAdmin) return <Navigate to="/fields" replace />;
  const role = user.isAdmin ? 'Quản trị viên' : 'Người xem';
  const username = user.username || user.userName || user.email || 'Người dùng';

  const sidebar = (
    <nav aria-label="Điều hướng chính">
      <div className="brand">
        <img src={logoUet} alt="UET" />
        {(!lg || !collapsed) && <span>Smart Farming</span>}
        {!lg && (
          <Button
            type="text"
            aria-label="Đóng menu"
            icon={<CloseOutlined />}
            onClick={() => setDrawerOpen(false)}
          />
        )}
      </div>
      <Menu
        theme="dark"
        mode="inline"
        inlineIndent={16}
        selectedKeys={[section]}
        items={sections
          .filter((item) => !item.admin || user.isAdmin)
          .map(({ key, icon, label }) => ({ key, icon, label }))}
        onClick={({ key }) => {
          setDrawerOpen(false);
          navigate(key);
        }}
      />
    </nav>
  );
  return (
    <Layout className="workspace">
      {lg ? (
        <Sider className="sidebar" width={250} collapsedWidth={76} collapsed={collapsed}>
          {sidebar}
        </Sider>
      ) : (
        <Drawer
          placement="left"
          open={drawerOpen}
          onClose={() => setDrawerOpen(false)}
          size={276}
          styles={{ body: { padding: 0, background: '#103d36' } }}
          closable={false}
        >
          {sidebar}
        </Drawer>
      )}
      <Layout>
        <Header className="topbar">
          <Button
            type="text"
            aria-label={lg && !collapsed ? 'Thu gọn menu' : 'Mở menu'}
            aria-expanded={lg ? !collapsed : drawerOpen}
            icon={lg && !collapsed ? <MenuFoldOutlined /> : <MenuUnfoldOutlined />}
            onClick={() => (lg ? setCollapsed(!collapsed) : setDrawerOpen(true))}
          />
          <Link className="section-link" to={section}>
            {current?.label}
          </Link>
          <Dropdown
            trigger={['click']}
            menu={{
              items: [
                {
                  key: 'profile',
                  label: 'Thông tin cá nhân',
                  icon: <UserOutlined />,
                  onClick: () => setProfile(true),
                },
                { type: 'divider' },
                {
                  key: 'logout',
                  label: 'Đăng xuất',
                  icon: <LogoutOutlined />,
                  danger: true,
                  onClick: () => {
                    localStorage.removeItem('user');
                    navigate('/login', { replace: true });
                  },
                },
              ],
            }}
          >
            <button className="account" aria-label="Menu tài khoản">
              <Avatar style={{ background: '#d6f2e4', color: '#12654e' }}>{username[0].toUpperCase()}</Avatar>
              <span className="account-name">
                {username}
                <small>{role}</small>
              </span>
              <DownOutlined />
            </button>
          </Dropdown>
        </Header>
        <Content className="page">
          <Outlet />
        </Content>
      </Layout>
      <Modal title="Thông tin cá nhân" open={profile} onCancel={() => setProfile(false)} footer={null}>
        <Descriptions
          column={1}
          items={[
            { key: 'name', label: 'Tài khoản', children: username },
            ...(user.email ? [{ key: 'email', label: 'Email', children: user.email }] : []),
            { key: 'role', label: 'Vai trò', children: role },
          ]}
        />
      </Modal>
    </Layout>
  );
}
