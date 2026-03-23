import React, { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import api from '../utils/api';
import { CATEGORIES, COLORS, LOCATIONS } from '../utils/constants';
import ItemCard from '../components/ItemCard';

const Browse = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);

  const [filters, setFilters] = useState({
    type: searchParams.get('type') || 'all',
    search: searchParams.get('search') || '',
    category: searchParams.get('category') || '',
    color: '',
    location: '',
  });

  const fetchItems = useCallback(async (resetPage = false) => {
    setLoading(true);
    const pg = resetPage ? 1 : page;
    if (resetPage) setPage(1);

    try {
      const params = new URLSearchParams({ page: pg, limit: 20 });
      if (filters.search) params.set('search', filters.search);
      if (filters.category) params.set('category', filters.category);
      if (filters.color) params.set('color', filters.color);
      if (filters.location) params.set('location', filters.location);

      if (filters.type === 'lost' || filters.type === 'all') {
        const r = await api.get(`/lost?${params}`);
        if (filters.type === 'lost') {
          setItems(r.data.items.map(i => ({ ...i, _type: 'lost' })));
          setTotal(r.data.total);
        } else {
          const r2 = await api.get(`/found?${params}`);
          const combined = [
            ...r.data.items.map(i => ({ ...i, _type: 'lost' })),
            ...r2.data.items.map(i => ({ ...i, _type: 'found' })),
          ].sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
          setItems(combined);
          setTotal(r.data.total + r2.data.total);
        }
      } else {
        const r = await api.get(`/found?${params}`);
        setItems(r.data.items.map(i => ({ ...i, _type: 'found' })));
        setTotal(r.data.total);
      }
    } catch {}
    setLoading(false);
  }, [filters, page]);

  useEffect(() => { fetchItems(); }, [page]);
  useEffect(() => { fetchItems(true); }, [filters]);

  const setFilter = (key, val) => {
    setFilters(prev => ({ ...prev, [key]: val }));
  };

  return (
    <div>
      <div className="page-header">
        <div className="container">
          <h1 style={{ fontWeight: 800, fontSize: '2rem' }}>Browse Items</h1>
          <p style={{ opacity: 0.8, marginTop: '0.25rem' }}>
            {total} item{total !== 1 ? 's' : ''} found
          </p>
        </div>
      </div>

      <div className="container" style={{ paddingBottom: '3rem' }}>
        {/* Filters */}
        <div className="card" style={{ marginBottom: '1.5rem' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem', alignItems: 'flex-end' }}>
            {/* Search */}
            <div style={{ flex: '2', minWidth: '200px' }}>
              <div className="form-group">
                <label>Search</label>
                <input
                  type="text" placeholder="Search by title or description..."
                  value={filters.search}
                  onChange={e => setFilter('search', e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && fetchItems(true)}
                />
              </div>
            </div>

            {/* Type */}
            <div style={{ minWidth: '130px' }}>
              <div className="form-group">
                <label>Type</label>
                <select value={filters.type} onChange={e => setFilter('type', e.target.value)}>
                  <option value="all">All Items</option>
                  <option value="lost">Lost Only</option>
                  <option value="found">Found Only</option>
                </select>
              </div>
            </div>

            {/* Category */}
            <div style={{ minWidth: '150px' }}>
              <div className="form-group">
                <label>Category</label>
                <select value={filters.category} onChange={e => setFilter('category', e.target.value)}>
                  <option value="">All Categories</option>
                  {CATEGORIES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
                </select>
              </div>
            </div>

            {/* Color */}
            <div style={{ minWidth: '120px' }}>
              <div className="form-group">
                <label>Color</label>
                <select value={filters.color} onChange={e => setFilter('color', e.target.value)}>
                  <option value="">Any Color</option>
                  {COLORS.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
            </div>

            {/* Location */}
            <div style={{ minWidth: '150px' }}>
              <div className="form-group">
                <label>Location</label>
                <select value={filters.location} onChange={e => setFilter('location', e.target.value)}>
                  <option value="">Any Location</option>
                  {LOCATIONS.map(l => <option key={l} value={l}>{l}</option>)}
                </select>
              </div>
            </div>

            <button
              onClick={() => setFilters({ type: 'all', search: '', category: '', color: '', location: '' })}
              className="btn btn-secondary"
            >
              Clear
            </button>
          </div>
        </div>

        {/* Type tabs */}
        <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.5rem', flexWrap: 'wrap' }}>
          {['all', 'lost', 'found'].map(t => (
            <button
              key={t}
              onClick={() => setFilter('type', t)}
              style={{
                padding: '0.5rem 1.25rem', borderRadius: '999px', fontWeight: 600,
                fontSize: '0.85rem', border: 'none', cursor: 'pointer',
                background: filters.type === t ? '#4f46e5' : '#f1f5f9',
                color: filters.type === t ? 'white' : '#64748b',
              }}
            >
              {t === 'all' ? '📋 All Items' : t === 'lost' ? '❌ Lost Items' : '✅ Found Items'}
            </button>
          ))}
        </div>

        {/* Results */}
        {loading ? (
          <div className="loading-spinner"><div className="spinner" /></div>
        ) : items.length === 0 ? (
          <div className="empty-state">
            <span className="empty-state-icon">🔍</span>
            <p style={{ fontWeight: 700, fontSize: '1.1rem', marginBottom: '0.5rem' }}>No items found</p>
            <p style={{ color: '#94a3b8' }}>Try adjusting your search filters</p>
          </div>
        ) : (
          <>
            <div className="items-grid">
              {items.map(item => <ItemCard key={item.id} item={item} type={item._type} />)}
            </div>

            {/* Pagination */}
            {total > 20 && (
              <div style={{ display: 'flex', justifyContent: 'center', gap: '0.5rem', marginTop: '2rem' }}>
                <button className="btn btn-secondary" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>
                  ← Prev
                </button>
                <span style={{ padding: '0.625rem 1rem', fontWeight: 600, color: '#64748b' }}>
                  Page {page} of {Math.ceil(total / 20)}
                </span>
                <button className="btn btn-secondary" onClick={() => setPage(p => p + 1)} disabled={page >= Math.ceil(total / 20)}>
                  Next →
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default Browse;
