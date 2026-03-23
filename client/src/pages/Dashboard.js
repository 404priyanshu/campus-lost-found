import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../utils/api';
import { useAuth } from '../contexts/AuthContext';
import { getCategoryEmoji, timeAgo, formatDate } from '../utils/constants';

const StatusBadge = ({ status }) => {
  const map = {
    open: { bg: '#dbeafe', color: '#1d4ed8' },
    matched: { bg: '#fef3c7', color: '#92400e' },
    claimed: { bg: '#d1fae5', color: '#065f46' },
    closed: { bg: '#f1f5f9', color: '#64748b' },
    pending: { bg: '#fef3c7', color: '#92400e' },
    approved: { bg: '#d1fae5', color: '#065f46' },
    rejected: { bg: '#fee2e2', color: '#991b1b' },
  };
  const s = map[status] || map.open;
  return (
    <span style={{ padding: '0.2rem 0.55rem', borderRadius: '999px', fontWeight: 700, fontSize: '0.7rem', background: s.bg, color: s.color, textTransform: 'uppercase' }}>
      {status}
    </span>
  );
};

const Dashboard = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [tab, setTab] = useState('lost');
  const [lostItems, setLostItems] = useState([]);
  const [foundItems, setFoundItems] = useState([]);
  const [matches, setMatches] = useState([]);
  const [claims, setClaims] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) { navigate('/login'); return; }
    Promise.all([
      api.get('/lost').then(r => setLostItems(r.data.items.filter(i => i.user_id === user.id || true))),
      api.get('/found'),
      api.get('/matches/my'),
      api.get('/claims/my'),
    ]).then(([l, f, m, c]) => {
      // Filter to user's own items
      setLostItems(l.data.items.filter(i => i.reporter_email === user.email || i.user_id === user.id));
      setFoundItems(f.data.items.filter(i => i.reporter_email === user.email || i.user_id === user.id));
      setMatches(m.data.matches);
      setClaims(c.data.claims);
    }).catch(() => {}).finally(() => setLoading(false));

    // Re-fetch to get user's own items
    Promise.all([
      api.get(`/lost?limit=100`),
      api.get(`/found?limit=100`),
    ]).then(([l, f]) => {
      setLostItems(l.data.items.filter(i => i.user_id === user.id));
      setFoundItems(f.data.items.filter(i => i.user_id === user.id));
    }).catch(() => {});
  }, [user]);

  if (loading) return <div className="loading-spinner"><div className="spinner" /></div>;

  const tabs = [
    { id: 'lost', label: `❌ Lost (${lostItems.length})` },
    { id: 'found', label: `✅ Found (${foundItems.length})` },
    { id: 'matches', label: `🔗 Matches (${matches.length})` },
    { id: 'claims', label: `📋 Claims (${claims.length})` },
  ];

  return (
    <div>
      <div className="page-header">
        <div className="container">
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <div style={{
              width: '56px', height: '56px', borderRadius: '50%',
              background: 'rgba(255,255,255,0.2)', color: 'white',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: '1.5rem', fontWeight: 800,
            }}>
              {user.name.charAt(0).toUpperCase()}
            </div>
            <div>
              <h1 style={{ fontWeight: 800, fontSize: '1.75rem' }}>{user.name}</h1>
              <p style={{ opacity: 0.8 }}>{user.email} · {user.department || 'No department'}</p>
            </div>
            {user.good_samaritan_points > 0 && (
              <div style={{ marginLeft: 'auto', background: 'rgba(255,255,255,0.2)', borderRadius: '10px', padding: '0.75rem 1.25rem', textAlign: 'center' }}>
                <div style={{ fontWeight: 800, fontSize: '1.5rem' }}>{user.good_samaritan_points}</div>
                <div style={{ fontSize: '0.7rem', opacity: 0.8 }}>Good Samaritan Points</div>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="container" style={{ paddingBottom: '3rem' }}>
        {/* Quick actions */}
        <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '1.5rem', flexWrap: 'wrap' }}>
          <Link to="/report/lost" className="btn btn-danger" style={{ background: '#dc2626', padding: '0.6rem 1.25rem' }}>
            + Report Lost Item
          </Link>
          <Link to="/report/found" className="btn btn-success" style={{ padding: '0.6rem 1.25rem' }}>
            + Report Found Item
          </Link>
          <Link to="/browse" className="btn btn-secondary" style={{ padding: '0.6rem 1.25rem' }}>
            Browse All Items
          </Link>
        </div>

        {/* Stats */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '1rem', marginBottom: '1.5rem' }}>
          {[
            { value: lostItems.length, label: 'Items Reported Lost', emoji: '❌', color: '#dc2626' },
            { value: foundItems.length, label: 'Items Reported Found', emoji: '✅', color: '#059669' },
            { value: matches.length, label: 'Potential Matches', emoji: '🔗', color: '#7c3aed' },
            { value: claims.filter(c => c.status === 'pending').length, label: 'Pending Claims', emoji: '⏳', color: '#d97706' },
          ].map(s => (
            <div key={s.label} style={{ background: 'white', borderRadius: '10px', padding: '1rem', boxShadow: '0 1px 3px rgba(0,0,0,0.08)', textAlign: 'center' }}>
              <div style={{ fontSize: '1.75rem' }}>{s.emoji}</div>
              <div style={{ fontWeight: 800, fontSize: '1.75rem', color: s.color, lineHeight: 1 }}>{s.value}</div>
              <div style={{ fontSize: '0.72rem', color: '#64748b', fontWeight: 600, marginTop: '0.2rem' }}>{s.label}</div>
            </div>
          ))}
        </div>

        {/* Tabs */}
        <div className="tabs">
          {tabs.map(t => (
            <button key={t.id} className={`tab ${tab === t.id ? 'active' : ''}`} onClick={() => setTab(t.id)}>
              {t.label}
            </button>
          ))}
        </div>

        {/* Lost tab */}
        {tab === 'lost' && (
          <ItemTable items={lostItems} type="lost" emptyMsg="You haven't reported any lost items yet." />
        )}

        {/* Found tab */}
        {tab === 'found' && (
          <ItemTable items={foundItems} type="found" emptyMsg="You haven't reported any found items yet." />
        )}

        {/* Matches tab */}
        {tab === 'matches' && (
          matches.length === 0 ? (
            <div className="empty-state"><span className="empty-state-icon">🔗</span><p>No matches found yet. Report more items to get better results!</p></div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {matches.map(m => (
                <div key={m.id} style={{ background: 'white', borderRadius: '10px', padding: '1rem', boxShadow: '0 1px 3px rgba(0,0,0,0.08)', display: 'flex', gap: '1rem', alignItems: 'center', flexWrap: 'wrap' }}>
                  <div style={{ flex: 1, minWidth: '200px' }}>
                    <p style={{ fontSize: '0.75rem', fontWeight: 700, color: '#dc2626', marginBottom: '0.25rem' }}>❌ LOST</p>
                    <p style={{ fontWeight: 700, fontSize: '0.9rem' }}>{m.lost_title}</p>
                  </div>
                  <div style={{ background: '#4f46e5', color: 'white', borderRadius: '50%', width: '44px', height: '44px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: '0.85rem', flexShrink: 0 }}>
                    {m.score}%
                  </div>
                  <div style={{ flex: 1, minWidth: '200px' }}>
                    <p style={{ fontSize: '0.75rem', fontWeight: 700, color: '#059669', marginBottom: '0.25rem' }}>✅ FOUND</p>
                    <p style={{ fontWeight: 700, fontSize: '0.9rem' }}>{m.found_title}</p>
                    <p style={{ fontSize: '0.75rem', color: '#64748b' }}>{m.location_found}</p>
                  </div>
                  <StatusBadge status={m.status} />
                  <Link to={`/found/${m.found_item_id || m.found_item_id}`} className="btn btn-primary" style={{ fontSize: '0.8rem', padding: '0.4rem 0.8rem' }}>
                    View
                  </Link>
                </div>
              ))}
            </div>
          )
        )}

        {/* Claims tab */}
        {tab === 'claims' && (
          claims.length === 0 ? (
            <div className="empty-state"><span className="empty-state-icon">📋</span><p>No claims submitted yet.</p></div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {claims.map(c => (
                <div key={c.id} style={{ background: 'white', borderRadius: '10px', padding: '1rem', boxShadow: '0 1px 3px rgba(0,0,0,0.08)', display: 'flex', gap: '1rem', alignItems: 'center', flexWrap: 'wrap' }}>
                  <div style={{ width: '48px', height: '48px', borderRadius: '8px', background: '#f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.5rem', flexShrink: 0 }}>
                    {getCategoryEmoji(c.category)}
                  </div>
                  <div style={{ flex: 1 }}>
                    <p style={{ fontWeight: 700, fontSize: '0.9rem' }}>{c.item_title}</p>
                    <p style={{ fontSize: '0.78rem', color: '#64748b' }}>Submitted {timeAgo(c.created_at)}</p>
                    {c.admin_notes && <p style={{ fontSize: '0.78rem', color: '#334155', marginTop: '0.25rem', fontStyle: 'italic' }}>Admin: {c.admin_notes}</p>}
                  </div>
                  <StatusBadge status={c.status} />
                </div>
              ))}
            </div>
          )
        )}
      </div>
    </div>
  );
};

const ItemTable = ({ items, type, emptyMsg }) => {
  const isLost = type === 'lost';
  if (items.length === 0)
    return <div className="empty-state"><span className="empty-state-icon">{isLost ? '❌' : '✅'}</span><p>{emptyMsg}</p></div>;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
      {items.map(item => (
        <Link key={item.id} to={`/${type}/${item.id}`} style={{
          display: 'flex', gap: '1rem', alignItems: 'center',
          background: 'white', borderRadius: '10px', padding: '0.875rem',
          boxShadow: '0 1px 3px rgba(0,0,0,0.08)', textDecoration: 'none', color: 'inherit',
          transition: 'box-shadow 0.15s',
        }}
          onMouseEnter={e => e.currentTarget.style.boxShadow = '0 4px 12px rgba(0,0,0,0.12)'}
          onMouseLeave={e => e.currentTarget.style.boxShadow = '0 1px 3px rgba(0,0,0,0.08)'}
        >
          {item.image_url ? (
            <img src={item.image_url} alt="" style={{ width: '52px', height: '52px', borderRadius: '8px', objectFit: 'cover', flexShrink: 0 }} />
          ) : (
            <div style={{ width: '52px', height: '52px', borderRadius: '8px', background: '#f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.5rem', flexShrink: 0 }}>
              {getCategoryEmoji(item.category)}
            </div>
          )}
          <div style={{ flex: 1, minWidth: 0 }}>
            <p style={{ fontWeight: 700, fontSize: '0.9rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.title}</p>
            <p style={{ fontSize: '0.775rem', color: '#64748b' }}>
              {isLost ? item.location_lost : item.location_found || '—'} · {timeAgo(item.created_at)}
            </p>
          </div>
          <span style={{ padding: '0.2rem 0.55rem', borderRadius: '999px', fontWeight: 700, fontSize: '0.7rem', background: '#dbeafe', color: '#1d4ed8', textTransform: 'uppercase', flexShrink: 0 }}>
            {item.status}
          </span>
        </Link>
      ))}
    </div>
  );
};

export default Dashboard;
