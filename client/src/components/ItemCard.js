import React from 'react';
import { useNavigate } from 'react-router-dom';
import { getCategoryEmoji, timeAgo } from '../utils/constants';

const ItemCard = ({ item, type }) => {
  const navigate = useNavigate();
  const isLost = type === 'lost';

  const statusColors = {
    open: { bg: '#dbeafe', color: '#1d4ed8' },
    matched: { bg: '#fef3c7', color: '#92400e' },
    claimed: { bg: '#d1fae5', color: '#065f46' },
    closed: { bg: '#f1f5f9', color: '#64748b' },
  };
  const status = statusColors[item.status] || statusColors.open;

  return (
    <div
      className="item-card"
      onClick={() => navigate(`/${isLost ? 'lost' : 'found'}/${item.id}`)}
    >
      {item.image_url ? (
        <img
          src={item.image_url}
          alt={item.title}
          className="item-card-img"
          onError={(e) => { e.target.style.display = 'none'; e.target.nextSibling.style.display = 'flex'; }}
        />
      ) : null}
      <div
        className="item-card-img-placeholder"
        style={{ display: item.image_url ? 'none' : 'flex' }}
      >
        {getCategoryEmoji(item.category)}
      </div>

      <div className="item-card-body">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem', marginBottom: '0.5rem' }}>
          <h3 style={{ fontWeight: 700, fontSize: '0.9rem', color: '#1e293b', lineHeight: 1.3 }}>
            {item.title}
          </h3>
          <span style={{
            fontSize: '0.7rem', fontWeight: 700, padding: '0.2rem 0.5rem',
            borderRadius: '999px', whiteSpace: 'nowrap',
            background: status.bg, color: status.color,
          }}>
            {item.status.toUpperCase()}
          </span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.78rem', color: '#64748b' }}>
            <span>{getCategoryEmoji(item.category)}</span>
            <span style={{ textTransform: 'capitalize' }}>{item.category}</span>
            {item.color && <><span>·</span><span style={{ textTransform: 'capitalize' }}>{item.color}</span></>}
          </div>

          <div style={{ fontSize: '0.78rem', color: '#64748b', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
            <span>📍</span>
            <span>{isLost ? item.location_lost : item.location_found || 'Location not specified'}</span>
          </div>

          {item.description && (
            <p style={{
              fontSize: '0.78rem', color: '#475569',
              overflow: 'hidden', display: '-webkit-box',
              WebkitLineClamp: 2, WebkitBoxOrient: 'vertical',
              lineHeight: 1.4,
            }}>
              {item.description}
            </p>
          )}
        </div>

        <div style={{
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          marginTop: '0.75rem', paddingTop: '0.75rem', borderTop: '1px solid #f1f5f9',
        }}>
          <div style={{
            display: 'inline-flex', alignItems: 'center', padding: '0.2rem 0.5rem',
            borderRadius: '4px', fontSize: '0.7rem', fontWeight: 700,
            background: isLost ? '#fee2e2' : '#d1fae5',
            color: isLost ? '#991b1b' : '#065f46',
          }}>
            {isLost ? '❌ LOST' : '✅ FOUND'}
          </div>
          <span style={{ fontSize: '0.72rem', color: '#94a3b8' }}>
            {timeAgo(item.created_at)}
          </span>
        </div>
      </div>
    </div>
  );
};

export default ItemCard;
