import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import api from '../utils/api';
import { timeAgo } from '../utils/constants';

const Navbar = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unread, setUnread] = useState(0);
  const notifRef = useRef(null);

  useEffect(() => {
    if (user) fetchNotifications();
    const interval = setInterval(() => { if (user) fetchNotifications(); }, 30000);
    return () => clearInterval(interval);
  }, [user]);

  useEffect(() => {
    const handleClick = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) setNotifOpen(false);
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const fetchNotifications = async () => {
    try {
      const res = await api.get('/notifications');
      setNotifications(res.data.notifications);
      setUnread(res.data.unreadCount);
    } catch {}
  };

  const markAllRead = async () => {
    await api.put('/notifications/read-all');
    setUnread(0);
    setNotifications(prev => prev.map(n => ({ ...n, is_read: 1 })));
  };

  const handleLogout = () => { logout(); navigate('/'); };

  const isActive = (path) => location.pathname === path;

  const navLinkStyle = (path) => ({
    padding: '0.5rem 0.75rem',
    borderRadius: '8px',
    fontWeight: 600,
    fontSize: '0.875rem',
    color: isActive(path) ? '#4f46e5' : '#475569',
    background: isActive(path) ? '#e0e7ff' : 'transparent',
    transition: 'all 0.15s',
  });

  const typeIcons = { match: '🔗', claim: '📋', claim_approved: '✅', claim_rejected: '❌' };

  return (
    <nav style={{
      background: 'white',
      boxShadow: '0 1px 3px rgba(0,0,0,0.1)',
      position: 'sticky',
      top: 0,
      zIndex: 100,
    }}>
      <div className="container" style={{ display: 'flex', alignItems: 'center', height: '64px', gap: '1rem' }}>
        {/* Logo */}
        <Link to="/" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', textDecoration: 'none' }}>
          <span style={{ fontSize: '1.5rem' }}>🔍</span>
          <span style={{ fontWeight: 800, fontSize: '1.125rem', color: '#4f46e5' }}>
            Campus L&F
          </span>
        </Link>

        {/* Desktop nav */}
        <div style={{ display: 'flex', gap: '0.25rem', marginLeft: '1rem', flex: 1 }}
             className="desktop-nav">
          <Link to="/browse" style={navLinkStyle('/browse')}>Browse Items</Link>
          {user && (
            <>
              <Link to="/report/lost" style={navLinkStyle('/report/lost')}>Report Lost</Link>
              <Link to="/report/found" style={navLinkStyle('/report/found')}>Report Found</Link>
              <Link to="/dashboard" style={navLinkStyle('/dashboard')}>Dashboard</Link>
              {(user.role === 'admin' || user.role === 'superadmin') && (
                <Link to="/admin" style={navLinkStyle('/admin')}>Admin</Link>
              )}
            </>
          )}
        </div>

        {/* Right side */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginLeft: 'auto' }}>
          {user ? (
            <>
              {/* Notifications */}
              <div ref={notifRef} style={{ position: 'relative' }}>
                <button
                  onClick={() => { setNotifOpen(!notifOpen); if (!notifOpen && unread > 0) markAllRead(); }}
                  style={{
                    background: 'none', border: 'none', cursor: 'pointer',
                    padding: '0.5rem', borderRadius: '8px', position: 'relative',
                    color: '#64748b', fontSize: '1.25rem',
                  }}
                >
                  🔔
                  {unread > 0 && (
                    <span style={{
                      position: 'absolute', top: '4px', right: '4px',
                      background: '#ef4444', color: 'white',
                      borderRadius: '999px', width: '18px', height: '18px',
                      fontSize: '0.65rem', fontWeight: 700,
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                    }}>{unread > 9 ? '9+' : unread}</span>
                  )}
                </button>

                {notifOpen && (
                  <div style={{
                    position: 'absolute', right: 0, top: '110%',
                    background: 'white', borderRadius: '12px',
                    boxShadow: '0 10px 25px rgba(0,0,0,0.15)',
                    width: '340px', maxHeight: '400px', overflowY: 'auto',
                    zIndex: 200,
                  }}>
                    <div style={{ padding: '1rem', borderBottom: '1px solid #e2e8f0', fontWeight: 700, fontSize: '0.875rem' }}>
                      Notifications
                    </div>
                    {notifications.length === 0 ? (
                      <div style={{ padding: '2rem', textAlign: 'center', color: '#94a3b8' }}>No notifications</div>
                    ) : (
                      notifications.map(n => (
                        <div key={n.id} style={{
                          padding: '0.875rem 1rem',
                          borderBottom: '1px solid #f1f5f9',
                          background: n.is_read ? 'white' : '#f0f4ff',
                          display: 'flex', gap: '0.75rem', alignItems: 'flex-start',
                        }}>
                          <span style={{ fontSize: '1.25rem' }}>{typeIcons[n.type] || '📢'}</span>
                          <div>
                            <p style={{ fontSize: '0.8rem', color: '#334155', lineHeight: 1.5 }}>{n.message}</p>
                            <p style={{ fontSize: '0.7rem', color: '#94a3b8', marginTop: '0.25rem' }}>{timeAgo(n.created_at)}</p>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>

              {/* User menu */}
              <div style={{ position: 'relative' }}>
                <button
                  onClick={() => setMenuOpen(!menuOpen)}
                  style={{
                    display: 'flex', alignItems: 'center', gap: '0.5rem',
                    background: '#f1f5f9', border: 'none', borderRadius: '8px',
                    padding: '0.4rem 0.75rem', cursor: 'pointer', fontWeight: 600,
                    fontSize: '0.875rem', color: '#334155',
                  }}
                >
                  <div style={{
                    width: '28px', height: '28px', borderRadius: '50%',
                    background: '#4f46e5', color: 'white',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: '0.75rem', fontWeight: 700,
                  }}>
                    {user.name.charAt(0).toUpperCase()}
                  </div>
                  <span style={{ maxWidth: '100px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {user.name.split(' ')[0]}
                  </span>
                  <span style={{ fontSize: '0.6rem' }}>▼</span>
                </button>

                {menuOpen && (
                  <div style={{
                    position: 'absolute', right: 0, top: '110%',
                    background: 'white', borderRadius: '10px',
                    boxShadow: '0 10px 25px rgba(0,0,0,0.15)',
                    minWidth: '160px', zIndex: 200,
                    overflow: 'hidden',
                  }} onClick={() => setMenuOpen(false)}>
                    <Link to="/dashboard" style={{
                      display: 'block', padding: '0.75rem 1rem',
                      fontSize: '0.875rem', color: '#334155',
                    }}>My Dashboard</Link>
                    <hr style={{ margin: 0, borderColor: '#f1f5f9' }} />
                    <button onClick={handleLogout} style={{
                      width: '100%', text: 'left', padding: '0.75rem 1rem',
                      background: 'none', border: 'none', cursor: 'pointer',
                      fontSize: '0.875rem', color: '#dc2626', textAlign: 'left',
                    }}>Sign Out</button>
                  </div>
                )}
              </div>
            </>
          ) : (
            <>
              <Link to="/login" className="btn btn-secondary" style={{ padding: '0.5rem 1rem' }}>Login</Link>
              <Link to="/register" className="btn btn-primary" style={{ padding: '0.5rem 1rem' }}>Sign Up</Link>
            </>
          )}
        </div>
      </div>
    </nav>
  );
};

export default Navbar;
