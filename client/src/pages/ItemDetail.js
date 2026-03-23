import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import api from '../utils/api';
import toast from 'react-hot-toast';
import { useAuth } from '../contexts/AuthContext';
import { formatDate, timeAgo, getCategoryEmoji } from '../utils/constants';

const ItemDetail = ({ type }) => {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const isLost = type === 'lost';

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [claimForm, setClaimForm] = useState({ show: false, proof: '' });
  const [claiming, setClaiming] = useState(false);

  useEffect(() => {
    api.get(`/${isLost ? 'lost' : 'found'}/${id}`)
      .then(r => setData(r.data))
      .catch(() => navigate('/browse'))
      .finally(() => setLoading(false));
  }, [id, isLost]);

  const handleClaim = async (e) => {
    e.preventDefault();
    if (!user) { navigate('/login'); return; }
    setClaiming(true);
    try {
      await api.post('/claims', {
        found_item_id: isLost ? null : id,
        proof_text: claimForm.proof,
      });
      toast.success('Claim submitted! An admin will review it shortly.');
      setClaimForm({ show: false, proof: '' });
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to submit claim');
    } finally {
      setClaiming(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm('Are you sure you want to delete this report?')) return;
    try {
      await api.delete(`/${isLost ? 'lost' : 'found'}/${id}`);
      toast.success('Report deleted');
      navigate('/dashboard');
    } catch {
      toast.error('Failed to delete');
    }
  };

  if (loading) return <div className="loading-spinner"><div className="spinner" /></div>;
  if (!data) return null;

  const { item, matches } = data;
  const isOwner = user?.id === item.user_id;
  const isAdmin = user?.role === 'admin' || user?.role === 'superadmin';

  const statusStyle = {
    open: { bg: '#dbeafe', color: '#1d4ed8' },
    matched: { bg: '#fef3c7', color: '#92400e' },
    claimed: { bg: '#d1fae5', color: '#065f46' },
    closed: { bg: '#f1f5f9', color: '#64748b' },
  }[item.status] || { bg: '#f1f5f9', color: '#64748b' };

  return (
    <div>
      <div className="page-header" style={{
        background: isLost
          ? 'linear-gradient(135deg, #dc2626 0%, #b91c1c 100%)'
          : 'linear-gradient(135deg, #059669 0%, #047857 100%)',
      }}>
        <div className="container">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <button onClick={() => navigate(-1)}
              style={{ background: 'rgba(255,255,255,0.2)', border: 'none', color: 'white', borderRadius: '8px', padding: '0.4rem 0.8rem', cursor: 'pointer', fontWeight: 700 }}>
              ← Back
            </button>
            <span style={{ color: 'rgba(255,255,255,0.7)' }}>|</span>
            <span style={{ fontWeight: 600, opacity: 0.9 }}>{isLost ? '❌ Lost Item' : '✅ Found Item'}</span>
          </div>
        </div>
      </div>

      <div className="container" style={{ paddingBottom: '3rem', maxWidth: '900px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem', alignItems: 'start' }}>
          {/* Left: Image + status */}
          <div>
            {item.image_url ? (
              <img src={item.image_url} alt={item.title}
                style={{ width: '100%', borderRadius: '12px', boxShadow: '0 4px 12px rgba(0,0,0,0.1)', maxHeight: '320px', objectFit: 'cover' }}
                onError={e => { e.target.style.display = 'none'; }}
              />
            ) : (
              <div style={{
                width: '100%', height: '260px', background: 'linear-gradient(135deg, #f1f5f9 0%, #e2e8f0 100%)',
                borderRadius: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '6rem',
              }}>
                {getCategoryEmoji(item.category)}
              </div>
            )}

            {/* Status */}
            <div style={{ marginTop: '1rem', display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              <span style={{ padding: '0.4rem 0.9rem', borderRadius: '999px', fontWeight: 700, fontSize: '0.8rem', background: statusStyle.bg, color: statusStyle.color }}>
                {item.status.toUpperCase()}
              </span>
              <span style={{ padding: '0.4rem 0.9rem', borderRadius: '999px', fontWeight: 700, fontSize: '0.8rem', background: isLost ? '#fee2e2' : '#d1fae5', color: isLost ? '#991b1b' : '#065f46' }}>
                {isLost ? '❌ LOST' : '✅ FOUND'}
              </span>
            </div>

            {/* Claim button (only on found items, for non-owners) */}
            {!isLost && !isOwner && item.status === 'open' && (
              <div style={{ marginTop: '1.25rem' }}>
                {!claimForm.show ? (
                  <button onClick={() => user ? setClaimForm({ ...claimForm, show: true }) : navigate('/login')}
                    className="btn btn-primary" style={{ width: '100%', padding: '0.875rem', fontSize: '1rem' }}>
                    🙋 This is Mine – Claim Item
                  </button>
                ) : (
                  <form onSubmit={handleClaim} style={{ background: 'white', borderRadius: '12px', padding: '1.25rem', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }}>
                    <h4 style={{ fontWeight: 700, marginBottom: '0.75rem' }}>Submit Ownership Proof</h4>
                    <div className="form-group" style={{ marginBottom: '0.75rem' }}>
                      <label>Describe your proof of ownership</label>
                      <textarea rows={4} required
                        placeholder="Describe unique identifying features, purchase details, what was inside the bag, etc."
                        value={claimForm.proof}
                        onChange={e => setClaimForm({ ...claimForm, proof: e.target.value })}
                        style={{ resize: 'vertical' }}
                      />
                    </div>
                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                      <button type="button" onClick={() => setClaimForm({ show: false, proof: '' })}
                        className="btn btn-secondary" style={{ flex: 1 }}>Cancel</button>
                      <button type="submit" className="btn btn-primary" style={{ flex: 2 }} disabled={claiming}>
                        {claiming ? 'Submitting...' : 'Submit Claim'}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}

            {/* Owner actions */}
            {(isOwner || isAdmin) && (
              <div style={{ marginTop: '1rem', display: 'flex', gap: '0.5rem' }}>
                <Link to={`/edit/${isLost ? 'lost' : 'found'}/${id}`} className="btn btn-secondary" style={{ flex: 1, fontSize: '0.85rem' }}>
                  ✏️ Edit
                </Link>
                <button onClick={handleDelete} className="btn btn-danger" style={{ flex: 1, fontSize: '0.85rem' }}>
                  🗑 Delete
                </button>
              </div>
            )}
          </div>

          {/* Right: Details */}
          <div>
            <div className="card" style={{ marginBottom: '1rem' }}>
              <h1 style={{ fontWeight: 800, fontSize: '1.5rem', color: '#1e293b', marginBottom: '1rem' }}>
                {item.title}
              </h1>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                {[
                  { label: 'Category', value: `${getCategoryEmoji(item.category)} ${item.category}`, show: true },
                  { label: 'Color', value: item.color, show: !!item.color },
                  { label: 'Brand', value: item.brand, show: !!item.brand },
                  { label: isLost ? 'Date Lost' : 'Date Found', value: formatDate(isLost ? item.date_lost : item.date_found), show: true },
                  { label: isLost ? 'Location Lost' : 'Location Found', value: isLost ? item.location_lost : item.location_found, show: true },
                  { label: 'Holding Location', value: item.holding_location, show: !isLost && !!item.holding_location },
                ].filter(r => r.show).map(row => (
                  <div key={row.label} style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', paddingBottom: '0.5rem', borderBottom: '1px solid #f1f5f9' }}>
                    <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em', whiteSpace: 'nowrap' }}>{row.label}</span>
                    <span style={{ fontSize: '0.875rem', color: '#1e293b', fontWeight: 500, textAlign: 'right', textTransform: 'capitalize' }}>{row.value || '—'}</span>
                  </div>
                ))}
              </div>

              {item.description && (
                <div style={{ marginTop: '1rem' }}>
                  <p style={{ fontSize: '0.8rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.4rem' }}>Description</p>
                  <p style={{ fontSize: '0.9rem', color: '#334155', lineHeight: 1.6 }}>{item.description}</p>
                </div>
              )}
            </div>

            {/* Reporter info */}
            <div className="card" style={{ marginBottom: '1rem' }}>
              <h3 style={{ fontWeight: 700, marginBottom: '0.75rem', fontSize: '0.95rem' }}>
                📨 Reported By
              </h3>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <div style={{ width: '40px', height: '40px', borderRadius: '50%', background: '#4f46e5', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: '1.1rem', flexShrink: 0 }}>
                  {item.reporter_name?.charAt(0).toUpperCase()}
                </div>
                <div>
                  <p style={{ fontWeight: 700, fontSize: '0.9rem' }}>{item.reporter_name}</p>
                  <p style={{ fontSize: '0.78rem', color: '#64748b' }}>{item.reporter_email}</p>
                  {item.reporter_phone && <p style={{ fontSize: '0.78rem', color: '#64748b' }}>📞 {item.reporter_phone}</p>}
                </div>
                <div style={{ marginLeft: 'auto', fontSize: '0.75rem', color: '#94a3b8' }}>{timeAgo(item.created_at)}</div>
              </div>
            </div>
          </div>
        </div>

        {/* Matches */}
        {matches && matches.length > 0 && (
          <div className="card" style={{ marginTop: '1.5rem' }}>
            <h2 style={{ fontWeight: 800, marginBottom: '1rem', fontSize: '1.1rem' }}>
              🔗 Potential Matches ({matches.length})
            </h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {matches.map(m => (
                <Link
                  key={m.id}
                  to={isLost ? `/found/${m.found_item_id || m.found_item_id}` : `/lost/${m.lost_item_id}`}
                  style={{
                    display: 'flex', alignItems: 'center', gap: '1rem', padding: '1rem',
                    background: '#f8fafc', borderRadius: '10px', border: '1.5px solid #e2e8f0',
                    textDecoration: 'none', color: 'inherit', transition: 'border-color 0.15s',
                  }}
                  onMouseEnter={e => e.currentTarget.style.borderColor = '#4f46e5'}
                  onMouseLeave={e => e.currentTarget.style.borderColor = '#e2e8f0'}
                >
                  {(isLost ? m.found_image : m.lost_image) ? (
                    <img src={isLost ? m.found_image : m.lost_image} alt=""
                      style={{ width: '56px', height: '56px', borderRadius: '8px', objectFit: 'cover', flexShrink: 0 }} />
                  ) : (
                    <div style={{ width: '56px', height: '56px', borderRadius: '8px', background: '#e2e8f0', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.75rem', flexShrink: 0 }}>
                      {getCategoryEmoji(isLost ? m.found_category : m.lost_category)}
                    </div>
                  )}
                  <div style={{ flex: 1 }}>
                    <p style={{ fontWeight: 700, fontSize: '0.9rem' }}>
                      {isLost ? m.found_title : m.lost_title}
                    </p>
                    <p style={{ fontSize: '0.78rem', color: '#64748b' }}>
                      {isLost ? `Found at: ${m.location_found || '—'}` : `Lost at: ${m.location_lost || '—'}`}
                    </p>
                    <p style={{ fontSize: '0.75rem', color: '#94a3b8' }}>
                      Reported by {isLost ? m.finder_name : m.owner_name}
                    </p>
                  </div>
                  <div style={{ textAlign: 'center' }}>
                    <div style={{
                      width: '52px', height: '52px', borderRadius: '50%', border: '3px solid',
                      borderColor: m.score >= 70 ? '#059669' : m.score >= 50 ? '#d97706' : '#64748b',
                      display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column',
                    }}>
                      <span style={{ fontWeight: 800, fontSize: '0.9rem', color: m.score >= 70 ? '#059669' : m.score >= 50 ? '#d97706' : '#64748b' }}>
                        {m.score}
                      </span>
                    </div>
                    <p style={{ fontSize: '0.65rem', color: '#94a3b8', marginTop: '0.25rem' }}>match</p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>

      <style>{`
        @media (max-width: 640px) {
          .item-detail-grid { grid-template-columns: 1fr !important; }
        }
      `}</style>
    </div>
  );
};

export default ItemDetail;
