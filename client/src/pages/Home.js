import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import api from '../utils/api';
import { CATEGORIES, getCategoryEmoji } from '../utils/constants';
import ItemCard from '../components/ItemCard';

const StatBox = ({ value, label, emoji, color }) => (
  <div style={{
    background: 'white', borderRadius: '12px', padding: '1.5rem',
    boxShadow: '0 1px 3px rgba(0,0,0,0.1)', textAlign: 'center',
  }}>
    <div style={{ fontSize: '2rem', marginBottom: '0.25rem' }}>{emoji}</div>
    <div style={{ fontSize: '2rem', fontWeight: 800, color, lineHeight: 1 }}>{value}</div>
    <div style={{ fontSize: '0.8rem', color: '#64748b', marginTop: '0.25rem', fontWeight: 600 }}>{label}</div>
  </div>
);

const Home = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [recentLost, setRecentLost] = useState([]);
  const [recentFound, setRecentFound] = useState([]);
  const [stats, setStats] = useState(null);
  const [leaderboard, setLeaderboard] = useState([]);

  useEffect(() => {
    Promise.all([
      api.get('/lost?limit=6'),
      api.get('/found?limit=6'),
    ]).then(([l, f]) => {
      setRecentLost(l.data.items);
      setRecentFound(f.data.items);
    }).catch(() => {});

    if (user?.role === 'admin' || user?.role === 'superadmin') {
      api.get('/admin/stats').then(r => {
        setStats(r.data);
        setLeaderboard(r.data.leaderboard || []);
      }).catch(() => {});
    } else {
      // Public stats approx
      Promise.all([api.get('/lost'), api.get('/found')]).then(([l, f]) => {
        setStats({ totalLost: l.data.total, totalFound: f.data.total });
      }).catch(() => {});
    }
  }, [user]);

  const handleSearch = (e) => {
    e.preventDefault();
    navigate(`/browse?search=${encodeURIComponent(search)}`);
  };

  return (
    <div>
      {/* Hero */}
      <div style={{
        background: 'linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%)',
        color: 'white',
        padding: '5rem 0 4rem',
      }}>
        <div className="container" style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '4rem', marginBottom: '1rem' }}>🔍</div>
          <h1 style={{ fontSize: '2.75rem', fontWeight: 800, marginBottom: '1rem', lineHeight: 1.2 }}>
            Campus Lost & Found
          </h1>
          <p style={{ fontSize: '1.125rem', opacity: 0.9, marginBottom: '2rem', maxWidth: '540px', margin: '0 auto 2rem' }}>
            Digitizing the search. Reuniting what's lost with who lost it — smarter and faster.
          </p>

          {/* Search bar */}
          <form onSubmit={handleSearch} style={{
            display: 'flex', gap: '0', maxWidth: '520px', margin: '0 auto 2rem',
            background: 'white', borderRadius: '12px', padding: '4px',
            boxShadow: '0 10px 25px rgba(0,0,0,0.2)',
          }}>
            <input
              type="text"
              placeholder="Search for lost or found items..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              style={{
                flex: 1, border: 'none', outline: 'none', padding: '0.75rem 1rem',
                borderRadius: '8px', fontSize: '0.95rem', background: 'transparent',
              }}
            />
            <button type="submit" className="btn btn-primary" style={{ borderRadius: '8px' }}>
              Search
            </button>
          </form>

          {/* CTA buttons */}
          <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center', flexWrap: 'wrap' }}>
            <Link to="/report/lost" style={{
              background: 'rgba(255,255,255,0.15)', color: 'white', borderRadius: '10px',
              padding: '0.75rem 1.5rem', fontWeight: 700, border: '2px solid rgba(255,255,255,0.3)',
              fontSize: '0.9rem',
            }}>
              ❌ Report Lost Item
            </Link>
            <Link to="/report/found" style={{
              background: 'rgba(255,255,255,0.15)', color: 'white', borderRadius: '10px',
              padding: '0.75rem 1.5rem', fontWeight: 700, border: '2px solid rgba(255,255,255,0.3)',
              fontSize: '0.9rem',
            }}>
              ✅ Report Found Item
            </Link>
            <Link to="/browse" style={{
              background: 'white', color: '#4f46e5', borderRadius: '10px',
              padding: '0.75rem 1.5rem', fontWeight: 700, fontSize: '0.9rem',
            }}>
              Browse All Items
            </Link>
          </div>
        </div>
      </div>

      {/* Stats */}
      {stats && (
        <div className="container" style={{ marginTop: '-2rem', marginBottom: '2rem' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '1rem' }}>
            <StatBox value={stats.totalLost || 0} label="Items Reported Lost" emoji="❌" color="#dc2626" />
            <StatBox value={stats.totalFound || 0} label="Items Reported Found" emoji="✅" color="#059669" />
            <StatBox value={stats.totalMatches || '—'} label="Smart Matches Made" emoji="🔗" color="#7c3aed" />
            <StatBox value={stats.recoveryRate != null ? stats.recoveryRate + '%' : '—'} label="Recovery Rate" emoji="🎯" color="#4f46e5" />
          </div>
        </div>
      )}

      {/* How it works */}
      <div style={{ background: '#f8fafc', padding: '3rem 0' }}>
        <div className="container">
          <h2 style={{ textAlign: 'center', fontWeight: 800, fontSize: '1.75rem', marginBottom: '2.5rem', color: '#1e293b' }}>
            How It Works
          </h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1.5rem' }}>
            {[
              { step: '1', emoji: '📝', title: 'Report', desc: 'Submit a report for your lost or found item with details & photo.' },
              { step: '2', emoji: '🤖', title: 'Smart Match', desc: 'Our algorithm automatically matches lost & found items by category, color, location, and keywords.' },
              { step: '3', emoji: '🔔', title: 'Get Notified', desc: 'Receive instant notifications when a potential match is found.' },
              { step: '4', emoji: '🤝', title: 'Claim & Collect', desc: 'Submit a claim with proof of ownership and collect your item.' },
            ].map(s => (
              <div key={s.step} style={{
                background: 'white', borderRadius: '12px', padding: '1.75rem',
                textAlign: 'center', boxShadow: '0 1px 3px rgba(0,0,0,0.08)',
              }}>
                <div style={{
                  width: '2.5rem', height: '2.5rem', borderRadius: '50%',
                  background: '#4f46e5', color: 'white', fontWeight: 800,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  margin: '0 auto 1rem', fontSize: '1rem',
                }}>{s.step}</div>
                <div style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>{s.emoji}</div>
                <h3 style={{ fontWeight: 700, marginBottom: '0.5rem', color: '#1e293b' }}>{s.title}</h3>
                <p style={{ fontSize: '0.85rem', color: '#64748b', lineHeight: 1.5 }}>{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Categories */}
      <div className="container" style={{ padding: '3rem 1.5rem' }}>
        <h2 style={{ fontWeight: 800, fontSize: '1.5rem', marginBottom: '1.5rem', color: '#1e293b' }}>
          Browse by Category
        </h2>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}>
          {CATEGORIES.map(cat => (
            <Link
              key={cat.value}
              to={`/browse?category=${cat.value}`}
              style={{
                display: 'flex', alignItems: 'center', gap: '0.5rem',
                padding: '0.6rem 1rem', borderRadius: '8px',
                background: 'white', border: '1.5px solid #e2e8f0',
                fontWeight: 600, fontSize: '0.875rem', color: '#334155',
                transition: 'all 0.15s',
                textDecoration: 'none',
              }}
              onMouseEnter={e => { e.currentTarget.style.borderColor = '#4f46e5'; e.currentTarget.style.color = '#4f46e5'; }}
              onMouseLeave={e => { e.currentTarget.style.borderColor = '#e2e8f0'; e.currentTarget.style.color = '#334155'; }}
            >
              <span>{cat.emoji}</span>
              <span>{cat.label.split(' ').slice(1).join(' ')}</span>
            </Link>
          ))}
        </div>
      </div>

      {/* Recent Items */}
      <div className="container" style={{ paddingBottom: '3rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
          <h2 style={{ fontWeight: 800, fontSize: '1.5rem', color: '#1e293b' }}>Recent Lost Items</h2>
          <Link to="/browse?type=lost" style={{ color: '#4f46e5', fontWeight: 600, fontSize: '0.875rem' }}>View all →</Link>
        </div>
        <div className="items-grid">
          {recentLost.map(item => <ItemCard key={item.id} item={item} type="lost" />)}
        </div>
        {recentLost.length === 0 && (
          <div className="empty-state"><span className="empty-state-icon">📭</span>No lost items reported yet</div>
        )}

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', margin: '2.5rem 0 1.25rem' }}>
          <h2 style={{ fontWeight: 800, fontSize: '1.5rem', color: '#1e293b' }}>Recent Found Items</h2>
          <Link to="/browse?type=found" style={{ color: '#4f46e5', fontWeight: 600, fontSize: '0.875rem' }}>View all →</Link>
        </div>
        <div className="items-grid">
          {recentFound.map(item => <ItemCard key={item.id} item={item} type="found" />)}
        </div>
        {recentFound.length === 0 && (
          <div className="empty-state"><span className="empty-state-icon">📭</span>No found items reported yet</div>
        )}
      </div>

      {/* Leaderboard */}
      {leaderboard.length > 0 && (
        <div style={{ background: 'linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%)', padding: '3rem 0' }}>
          <div className="container">
            <h2 style={{ fontWeight: 800, fontSize: '1.5rem', color: 'white', marginBottom: '1.5rem', textAlign: 'center' }}>
              🏆 Good Samaritan Leaderboard
            </h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
              {leaderboard.slice(0, 6).map((u, i) => (
                <div key={i} style={{
                  background: 'rgba(255,255,255,0.15)', borderRadius: '10px', padding: '1rem',
                  display: 'flex', alignItems: 'center', gap: '0.75rem',
                }}>
                  <span style={{ fontSize: '1.5rem' }}>{i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : '🏅'}</span>
                  <div>
                    <p style={{ color: 'white', fontWeight: 700, fontSize: '0.9rem' }}>{u.name}</p>
                    <p style={{ color: 'rgba(255,255,255,0.7)', fontSize: '0.75rem' }}>{u.good_samaritan_points} points</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Footer */}
      <footer style={{ background: '#1e293b', color: '#94a3b8', padding: '2rem 0', textAlign: 'center' }}>
        <p style={{ fontSize: '0.85rem' }}>
          🔍 Campus Lost & Found Management System — Built with ❤️ for campus life
        </p>
      </footer>
    </div>
  );
};

export default Home;
