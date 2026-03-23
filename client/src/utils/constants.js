export const CATEGORIES = [
  { value: 'electronics', label: '📱 Electronics', emoji: '📱' },
  { value: 'documents', label: '📄 Documents', emoji: '📄' },
  { value: 'clothing', label: '👕 Clothing', emoji: '👕' },
  { value: 'accessories', label: '👜 Accessories', emoji: '👜' },
  { value: 'stationery', label: '✏️ Stationery', emoji: '✏️' },
  { value: 'keys', label: '🔑 Keys', emoji: '🔑' },
  { value: 'wallet', label: '👛 Wallet / Purse', emoji: '👛' },
  { value: 'bottle', label: '🍶 Water Bottle', emoji: '🍶' },
  { value: 'bag', label: '🎒 Bag / Backpack', emoji: '🎒' },
  { value: 'sports', label: '⚽ Sports Equipment', emoji: '⚽' },
  { value: 'others', label: '📦 Others', emoji: '📦' },
];

export const LOCATIONS = [
  'Library', 'Canteen', 'Main Building', 'Science Block', 'Computer Lab',
  'Hostel', 'Sports Complex', 'Auditorium', 'Parking Lot', 'Admin Block',
  'Labs', 'Classroom', 'Corridor', 'Washroom', 'Ground Floor', 'Other',
];

export const COLORS = [
  'Black', 'White', 'Blue', 'Red', 'Green', 'Yellow', 'Orange', 'Purple',
  'Pink', 'Brown', 'Grey', 'Silver', 'Gold', 'Multicolor',
];

export const getCategoryEmoji = (category) => {
  return CATEGORIES.find(c => c.value === category)?.emoji || '📦';
};

export const formatDate = (dateStr) => {
  if (!dateStr) return 'Unknown';
  return new Date(dateStr).toLocaleDateString('en-IN', {
    day: 'numeric', month: 'short', year: 'numeric',
  });
};

export const timeAgo = (dateStr) => {
  const now = new Date();
  const date = new Date(dateStr);
  const diff = now - date;
  const secs = Math.floor(diff / 1000);
  if (secs < 60) return 'just now';
  const mins = Math.floor(secs / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return formatDate(dateStr);
};
