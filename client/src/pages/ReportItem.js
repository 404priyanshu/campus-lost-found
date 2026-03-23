import React, { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import api from '../utils/api';
import toast from 'react-hot-toast';
import { CATEGORIES, COLORS, LOCATIONS } from '../utils/constants';

const ReportItem = () => {
  const { type } = useParams(); // 'lost' or 'found'
  const isLost = type === 'lost';
  const navigate = useNavigate();

  const [form, setForm] = useState({
    title: '', description: '', category: '', color: '', brand: '',
    date: '', location: '', holding_location: '',
  });
  const [image, setImage] = useState(null);
  const [preview, setPreview] = useState(null);
  const [loading, setLoading] = useState(false);

  const set = (k, v) => setForm(prev => ({ ...prev, [k]: v }));

  const handleImage = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { toast.error('Image must be less than 5MB'); return; }
    setImage(file);
    setPreview(URL.createObjectURL(file));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) { toast.error('Title is required'); return; }
    if (!form.category) { toast.error('Category is required'); return; }

    setLoading(true);
    try {
      const fd = new FormData();
      fd.append('title', form.title);
      fd.append('description', form.description);
      fd.append('category', form.category);
      if (form.color) fd.append('color', form.color);
      if (form.brand) fd.append('brand', form.brand);
      if (isLost) {
        if (form.date) fd.append('date_lost', form.date);
        if (form.location) fd.append('location_lost', form.location);
      } else {
        if (form.date) fd.append('date_found', form.date);
        if (form.location) fd.append('location_found', form.location);
        if (form.holding_location) fd.append('holding_location', form.holding_location);
      }
      if (image) fd.append('image', image);

      const res = await api.post(`/${isLost ? 'lost' : 'found'}`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      toast.success(`${isLost ? 'Lost' : 'Found'} item reported! Smart matching in progress...`);
      navigate(`/${isLost ? 'lost' : 'found'}/${res.data.item.id}`);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to submit report');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <div className="page-header" style={{
        background: isLost
          ? 'linear-gradient(135deg, #dc2626 0%, #b91c1c 100%)'
          : 'linear-gradient(135deg, #059669 0%, #047857 100%)',
      }}>
        <div className="container">
          <h1 style={{ fontWeight: 800, fontSize: '2rem' }}>
            {isLost ? '❌ Report a Lost Item' : '✅ Report a Found Item'}
          </h1>
          <p style={{ opacity: 0.8, marginTop: '0.25rem' }}>
            {isLost
              ? 'Fill in the details of the item you lost. Our system will automatically look for matches.'
              : 'Report an item you found on campus. You\'ll earn a Good Samaritan point!'}
          </p>
        </div>
      </div>

      <div className="container" style={{ maxWidth: '720px', paddingBottom: '3rem' }}>
        <form onSubmit={handleSubmit}>
          <div className="card" style={{ marginBottom: '1.5rem' }}>
            <h2 style={{ fontWeight: 700, marginBottom: '1.25rem', color: '#1e293b' }}>
              📋 Item Details
            </h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div className="form-group">
                <label>Item Title *</label>
                <input
                  type="text" required placeholder="e.g. Blue Dell Laptop, Water Bottle, Student ID Card"
                  value={form.title} onChange={e => set('title', e.target.value)}
                />
              </div>

              <div className="form-grid">
                <div className="form-group">
                  <label>Category *</label>
                  <select required value={form.category} onChange={e => set('category', e.target.value)}>
                    <option value="">Select category</option>
                    {CATEGORIES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label>Color</label>
                  <select value={form.color} onChange={e => set('color', e.target.value)}>
                    <option value="">Select color</option>
                    {COLORS.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
              </div>

              <div className="form-group">
                <label>Brand / Make</label>
                <input
                  type="text" placeholder="e.g. Apple, Dell, Classmate, Tupperware"
                  value={form.brand} onChange={e => set('brand', e.target.value)}
                />
              </div>

              <div className="form-group">
                <label>Description</label>
                <textarea
                  rows={4}
                  placeholder="Describe the item in detail — any unique marks, stickers, engravings, contents, condition, etc."
                  value={form.description}
                  onChange={e => set('description', e.target.value)}
                  style={{ resize: 'vertical' }}
                />
              </div>
            </div>
          </div>

          <div className="card" style={{ marginBottom: '1.5rem' }}>
            <h2 style={{ fontWeight: 700, marginBottom: '1.25rem', color: '#1e293b' }}>
              📍 Location & Time
            </h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div className="form-grid">
                <div className="form-group">
                  <label>{isLost ? 'Date Lost' : 'Date Found'}</label>
                  <input
                    type="date"
                    max={new Date().toISOString().split('T')[0]}
                    value={form.date}
                    onChange={e => set('date', e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label>{isLost ? 'Location Lost' : 'Location Found'}</label>
                  <select value={form.location} onChange={e => set('location', e.target.value)}>
                    <option value="">Select location</option>
                    {LOCATIONS.map(l => <option key={l} value={l}>{l}</option>)}
                  </select>
                </div>
              </div>

              {!isLost && (
                <div className="form-group">
                  <label>Current Holding Location</label>
                  <input
                    type="text"
                    placeholder="e.g. With me (contact via email), Submitted to Library Desk, Security Office"
                    value={form.holding_location}
                    onChange={e => set('holding_location', e.target.value)}
                  />
                </div>
              )}
            </div>
          </div>

          <div className="card" style={{ marginBottom: '1.5rem' }}>
            <h2 style={{ fontWeight: 700, marginBottom: '1.25rem', color: '#1e293b' }}>
              📷 Photo (Optional but Recommended)
            </h2>
            <div
              onClick={() => document.getElementById('img-upload').click()}
              style={{
                border: '2px dashed #cbd5e1', borderRadius: '10px',
                padding: '2rem', textAlign: 'center', cursor: 'pointer',
                background: '#f8fafc', transition: 'border-color 0.15s',
              }}
              onMouseEnter={e => e.currentTarget.style.borderColor = '#4f46e5'}
              onMouseLeave={e => e.currentTarget.style.borderColor = '#cbd5e1'}
            >
              {preview ? (
                <img src={preview} alt="Preview" style={{ maxHeight: '200px', borderRadius: '8px', objectFit: 'contain' }} />
              ) : (
                <>
                  <div style={{ fontSize: '2.5rem', marginBottom: '0.5rem' }}>📷</div>
                  <p style={{ fontWeight: 600, color: '#475569' }}>Click to upload photo</p>
                  <p style={{ fontSize: '0.8rem', color: '#94a3b8', marginTop: '0.25rem' }}>JPEG, PNG up to 5MB</p>
                </>
              )}
            </div>
            <input
              id="img-upload" type="file" accept="image/*"
              style={{ display: 'none' }} onChange={handleImage}
            />
            {preview && (
              <button type="button" onClick={() => { setImage(null); setPreview(null); }}
                style={{ marginTop: '0.5rem', color: '#dc2626', background: 'none', border: 'none', cursor: 'pointer', fontSize: '0.85rem' }}>
                Remove photo
              </button>
            )}
          </div>

          <div style={{ display: 'flex', gap: '1rem' }}>
            <button
              type="button"
              className="btn btn-secondary"
              style={{ flex: 1, padding: '0.875rem' }}
              onClick={() => navigate(-1)}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              style={{ flex: 2, padding: '0.875rem', fontSize: '1rem' }}
              disabled={loading}
            >
              {loading ? 'Submitting...' : `Submit ${isLost ? 'Lost' : 'Found'} Report`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ReportItem;
