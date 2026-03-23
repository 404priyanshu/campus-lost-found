import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../utils/api';
import { useAuth } from '../contexts/AuthContext';
import toast from 'react-hot-toast';
import { timeAgo, getCategoryEmoji } from '../utils/constants';

const AdminDashboard = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [tab, setTab] = useState('overview');
  const [stats, setStats] = useState(null);
  const [matches, setMatches] = useState([]);
  const [claims, setClaims] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user || (user.role !== 'admin' && user.role !== 'superadmin')) {
      navigate('/');
      return;
    }
    loadAll();
  }, [user]);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [s, m, c, u] = await Promise.all([
        api.get('/admin/stats'),
        api.get('/matches'),
        api.get('/claims'),
        api.get('/admin/users'),
      ]);
      setStats(s.data);
      setMatches(m.data.matches);
      setClaims(c.data.claims);
      setUsers(u.data.users);
    } catch {}
    setLoading(false);
  };

  const handleMatchAction = async (matchId, status) => {
    await api.put(`/matches/${matchId}`, { status });
    setMatches(prev => prev.map(m => m.id === matchId ? { ...m, status } : m));
    toast.success(`Match ${status}`);
  };

  const handleClaimAction = async (claimId, status, notes = '') => {
    await api.put(`/claims/${claimId}`, { status, admin_notes: notes });
    setClaims(prev => prev.map(c => c.id === claimId ? { ...c, status, admin_notes: notes } : c));
    toast.success(`Claim ${status}`);
    loadAll();
  };

  if (loading) return <div className="loading-spinner"><div className="spinner" /></div>;

  const tabs = [
    { id: 'overview', label: '📊 Overview' },
    { id: 'matches', label: `🔗 Matches (${matches.filter(m => m.status === 'pending').length} pending)` },
    { id: 'claims', label: `📋 Claims (${claims.filter(c => c.status === 'pending').length} pending)` },
    { id: 'users', label: `👥 Users (${users.length})` },
  ];

  return (
    <div>
      <div className="page-header" style={{ background: 'linear-gradient(135deg, #1e293b 0%, #334155 100%)' }}>
        <div className="container">
          <h1 style={{ fontWeight: 800, fontSize: '1.75rem' }}>👑 Admin Dashboard</h1>
          <p style={{ opacity: 0.7, marginTop: '0.25rem' }}>Manage reports, matches, claims and users</p>
        </div>
      </div>

      <div className="container" style={{ paddingBottom: '3rem' }}>
        <div className="tabs">
          {tabs.map(t => (
            <button key={t.id} className={`tab ${tab === t.id ? 'active' : ''}`} onClick={() => setTab(t.id)}>
              {t.label}
            </button>
          ))}
        </div>

        {/* Overview */}
        {tab === 'overview' && stats && (
          <>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '1rem', marginBottom: '2rem' }}>
              {[
                { v: stats.totalLost, l: 'Total Lost Reports', e: '❌', c: '#dc2626' },
                { v: stats.totalFound, l: 'Total Found Reports', e: '✅', c: '#059669' },
                { v: stats.openLost, l: 'Open Lost Reports', e: '🔓', c: '#d97706' },
                { v: stats.totalMatches, l: 'Matches Made', e: '🔗', c: '#7c3aed' },
                { v: stats.pendingClaims, l: 'Pending Claims', e: '⏳', c: '#f59e0b' },
                { v: stats.totalUsers, l: 'Registered Users', e: '👥', c: '#0ea5e9' },
                { v: stats.claimedItems, l: 'Items Recovered', e: '🎉', c: '#059669' },
                { v: stats.recoveryRate + '%', l: 'Recovery Rate', e: '🎯', c: '#4f46e5' },
              ].map(s => (
                <div key={s.l} style={{ background: 'white', borderRadius: '10px', padding: '1.25rem', boxShadow: '0 1px 3px rgba(0,0,0,0.08)', textAlign: 'center' }}>
                  <div style={{ fontSize: '1.75rem' }}>{s.e}</div>
                  <div style={{ fontWeight: 800, fontSize: '1.75rem', color: s.c, lineHeight: 1.1 }}>{s.v}</div>
                  <div style={{ fontSize: '0.72rem', color: '#64748b', fontWeight: 600, marginTop: '0.25rem' }}>{s.l}</div>
                </div>
              ))}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
              {/* Category breakdown */}
              <div className="card">
                <h3 style={{ fontWeight: 700, marginBottom: '1rem' }}>📦 Lost Items by Category</h3>
                {stats.categoryStats.map(cat => (
                  <div key={cat.category} style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.75rem' }}>
                    <span style={{ fontSize: '1.1rem' }}>{getCategoryEmoji(cat.category)}</span>
                    <div style={{ flex: 1 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.25rem' }}>
                        <span style={{ fontSize: '0.8rem', fontWeight: 600, textTransform: 'capitalize' }}>{cat.category}</span>
                        <span style={{ fontSize: '0.8rem', color: '#64748b' }}>{cat.count}</span>
                      </div>
                      <div style={{ background: '#f1f5f9', borderRadius: '999px', height: '6px' }}>
                        <div style={{ background: '#4f46e5', borderRadius: '999px', height: '6px', width: `${Math.min(100, (cat.count / stats.totalLost) * 100)}%` }} />
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Top locations */}
              <div className="card">
                <h3 style={{ fontWeight: 700, marginBottom: '1rem' }}>📍 Top Loss Locations</h3>
                {stats.topLocations.length === 0 ? (
                  <p style={{ color: '#94a3b8' }}>No data yet</p>
                ) : stats.topLocations.map((loc, i) => (
                  <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.5rem 0', borderBottom: '1px solid #f1f5f9' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <span style={{ background: '#4f46e5', color: 'white', borderRadius: '50%', width: '22px', height: '22px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.7rem', fontWeight: 700 }}>{i + 1}</span>
                      <span style={{ fontSize: '0.875rem', fontWeight: 600 }}>{loc.location}</span>
                    </div>
                    <span style={{ fontWeight: 700, color: '#dc2626' }}>{loc.count} items</span>
                  </div>
                ))}

                <h3 style={{ fontWeight: 700, margin: '1.5rem 0 0.75rem' }}>🏆 Good Samaritans</h3>
                {stats.leaderboard.slice(0, 5).map((u, i) => (
                  <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.4rem 0' }}>
                    <span style={{ fontSize: '0.85rem' }}>
                      {i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : '🏅'} {u.name}
                    </span>
                    <span style={{ fontWeight: 700, color: '#059669', fontSize: '0.85rem' }}>{u.good_samaritan_points} pts</span>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}

        {/* Matches */}
        {tab === 'matches' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {matches.length === 0 ? (
              <div className="empty-state"><span className="empty-state-icon">🔗</span>No matches yet</div>
            ) : matches.map(m => (
              <div key={m.id} style={{ background: 'white', borderRadius: '10px', padding: '1rem', boxShadow: '0 1px 3px rgba(0,0,0,0.08)' }}>
                <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', flexWrap: 'wrap' }}>
                  <div style={{ flex: 1, minWidth: '180px' }}>
                    <p style={{ fontSize: '0.7rem', fontWeight: 700, color: '#dc2626', marginBottom: '0.2rem' }}>❌ LOST</p>
                    <Link to={`/lost/${m.lost_item_id}`} style={{ fontWeight: 700, fontSize: '0.9rem', color: '#1e293b' }}>{m.lost_title}</Link>
                    <p style={{ fontSize: '0.75rem', color: '#64748b' }}>by {m.lost_reporter}</p>
                  </div>

                  <div style={{ background: m.score >= 70 ? '#059669' : m.score >= 50 ? '#d97706' : '#64748b', color: 'white', borderRadius: '50%', width: '48px', height: '48px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: '0.85rem', flexShrink: 0 }}>
                    {m.score}
                  </div>

                  <div style={{ flex: 1, minWidth: '180px' }}>
                    <p style={{ fontSize: '0.7rem', fontWeight: 700, color: '#059669', marginBottom: '0.2rem' }}>✅ FOUND</p>
                    <Link to={`/found/${m.found_item_id}`} style={{ fontWeight: 700, fontSize: '0.9rem', color: '#1e293b' }}>{m.found_title}</Link>
                    <p style={{ fontSize: '0.75rem', color: '#64748b' }}>by {m.found_reporter}</p>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', flexShrink: 0 }}>
                    <span style={{ padding: '0.2rem 0.5rem', borderRadius: '999px', fontWeight: 700, fontSize: '0.7rem',
                      background: m.status === 'confirmed' ? '#d1fae5' : m.status === 'rejected' ? '#fee2e2' : '#fef3c7',
                      color: m.status === 'confirmed' ? '#065f46' : m.status === 'rejected' ? '#991b1b' : '#92400e',
                      textAlign: 'center', textTransform: 'uppercase',
                    }}>{m.status}</span>
                    {m.status === 'pending' && (
                      <div style={{ display: 'flex', gap: '0.3rem' }}>
                        <button onClick={() => handleMatchAction(m.id, 'confirmed')} className="btn btn-success" style={{ fontSize: '0.75rem', padding: '0.3rem 0.6rem' }}>✓ Confirm</button>
                        <button onClick={() => handleMatchAction(m.id, 'rejected')} className="btn btn-danger" style={{ fontSize: '0.75rem', padding: '0.3rem 0.6rem' }}>✗ Reject</button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Claims */}
        {tab === 'claims' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {claims.length === 0 ? (
              <div className="empty-state"><span className="empty-state-icon">📋</span>No claims yet</div>
            ) : claims.map(c => (
              <div key={c.id} style={{ background: 'white', borderRadius: '10px', padding: '1rem', boxShadow: '0 1px 3px rgba(0,0,0,0.08)' }}>
                <div style={{ display: 'flex', gap: '1rem', alignItems: 'flex-start', flexWrap: 'wrap' }}>
                  <div style={{ width: '52px', height: '52px', borderRadius: '8px', background: '#f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.5rem', flexShrink: 0 }}>
                    {getCategoryEmoji(c.category)}
                  </div>
                  <div style={{ flex: 1 }}>
                    <p style={{ fontWeight: 700, fontSize: '0.9rem' }}>{c.item_title}</p>
                    <p style={{ fontSize: '0.78rem', color: '#64748b' }}>Claimant: {c.claimant_name} ({c.claimant_email})</p>
                    <p style={{ fontSize: '0.78rem', color: '#64748b' }}>Location: {c.location_found || '—'}</p>
                    {c.proof_text && (
                      <div style={{ background: '#f8fafc', borderRadius: '6px', padding: '0.5rem 0.75rem', marginTop: '0.5rem' }}>
                        <p style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', marginBottom: '0.2rem' }}>PROOF:</p>
                        <p style={{ fontSize: '0.8rem', color: '#334155' }}>{c.proof_text}</p>
                      </div>
                    )}
                    <p style={{ fontSize: '0.7rem', color: '#94a3b8', marginTop: '0.4rem' }}>{timeAgo(c.created_at)}</p>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', flexShrink: 0 }}>
                    <span style={{ padding: '0.2rem 0.5rem', borderRadius: '999px', fontWeight: 700, fontSize: '0.7rem', textTransform: 'uppercase', textAlign: 'center',
                      background: c.status === 'approved' ? '#d1fae5' : c.status === 'rejected' ? '#fee2e2' : '#fef3c7',
                      color: c.status === 'approved' ? '#065f46' : c.status === 'rejected' ? '#991b1b' : '#92400e',
                    }}>{c.status}</span>
                    {c.status === 'pending' && (
                      <div style={{ display: 'flex', gap: '0.3rem' }}>
                        <button onClick={() => handleClaimAction(c.id, 'approved', 'Verified and approved')} className="btn btn-success" style={{ fontSize: '0.75rem', padding: '0.3rem 0.6rem' }}>✓ Approve</button>
                        <button onClick={() => handleClaimAction(c.id, 'rejected', 'Insufficient proof')} className="btn btn-danger" style={{ fontSize: '0.75rem', padding: '0.3rem 0.6rem' }}>✗ Reject</button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Users */}
        {tab === 'users' && (
          <div className="card" style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.875rem' }}>
              <thead>
                <tr style={{ borderBottom: '2px solid #f1f5f9' }}>
                  {['Name', 'Email', 'Department', 'Role', 'Points', 'Joined'].map(h => (
                    <th key={h} style={{ padding: '0.75rem', textAlign: 'left', fontWeight: 700, color: '#64748b', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {users.map(u => (
                  <tr key={u.id} style={{ borderBottom: '1px solid #f8fafc' }}>
                    <td style={{ padding: '0.75rem', fontWeight: 600 }}>{u.name}</td>
                    <td style={{ padding: '0.75rem', color: '#64748b' }}>{u.email}</td>
                    <td style={{ padding: '0.75rem', color: '#64748b' }}>{u.department || '—'}</td>
                    <td style={{ padding: '0.75rem' }}>
                      <span style={{ padding: '0.2rem 0.5rem', borderRadius: '999px', fontWeight: 700, fontSize: '0.7rem', textTransform: 'uppercase',
                        background: u.role === 'admin' ? '#dbeafe' : '#f1f5f9',
                        color: u.role === 'admin' ? '#1d4ed8' : '#64748b',
                      }}>{u.role}</span>
                    </td>
                    <td style={{ padding: '0.75rem', fontWeight: 700, color: '#059669' }}>{u.good_samaritan_points}</td>
                    <td style={{ padding: '0.75rem', color: '#94a3b8', fontSize: '0.78rem' }}>{timeAgo(u.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default AdminDashboard;
