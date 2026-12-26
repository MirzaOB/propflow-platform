'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { API_URL, api, setToken } from '../../lib/api';

function formatMoney(cents) {
  const inr = (Number(cents) || 0) / 100;
  if (inr >= 10000000) {
    return `₹${(inr / 10000000).toFixed(2)} Cr`;
  }
  return `₹${inr.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
}

function resolveImg(url) {
  if (!url) return '/properties/sunset.svg';
  if (url.startsWith('/api/')) return `${API_URL}${url}`;
  return url;
}

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve({ name: file.name, dataUrl: String(reader.result || '') });
    reader.onerror = () => reject(new Error(`Failed to read ${file.name}`));
    reader.readAsDataURL(file);
  });
}

function Icon({ d, className = 'w-4 h-4' }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d={d} />
    </svg>
  );
}

const ICONS = {
  search: 'M21 21l-4.35-4.35M11 19a8 8 0 100-16 8 8 0 000 16z',
  pin: 'M12 21s-6-5.33-6-10a6 6 0 1112 0c0 4.67-6 10-6 10z M12 11a2 2 0 100-4 2 2 0 000 4z',
  bed: 'M3 7v11m0-4h18v4m0-4v-3a2 2 0 00-2-2H7a4 4 0 00-4 4z M7 10V7',
  bath: 'M4 12h16v3a4 4 0 01-4 4H8a4 4 0 01-4-4v-3z M6 12V6a2 2 0 012-2h1',
  area: 'M4 8V4h4M20 8V4h-4M4 16v4h4M20 16v4h-4',
  mail: 'M4 6h16a2 2 0 012 2v8a2 2 0 01-2 2H4a2 2 0 01-2-2V8a2 2 0 012-2zm18 2l-10 6L2 8',
  phone: 'M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07 19.5 19.5 0 01-6-6A19.79 19.79 0 012.12 4.18 2 2 0 014.11 2h3a2 2 0 012 1.72c.12.96.36 1.9.7 2.81a2 2 0 01-.45 2.11L8.09 9.91a16 16 0 006 6l1.27-1.27a2 2 0 012.11-.45c.91.34 1.85.58 2.81.7A2 2 0 0122 16.92z',
  camera: 'M23 19a2 2 0 01-2 2H3a2 2 0 01-2-2V8a2 2 0 012-2h4l2-3h6l2 3h4a2 2 0 012 2z M12 17a4 4 0 100-8 4 4 0 000 8z',
  close: 'M18 6L6 18M6 6l12 12',
  plus: 'M12 5v14M5 12h14',
  shield: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z',
  arrowRight: 'M5 12h14M13 5l7 7-7 7',
};

export default function ExplorePropertiesPage() {
  const { user, setUser, logout } = useApp();

  const [listings, setListings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [inquiries, setInquiries] = useState([]);
  const [filter, setFilter] = useState('All');
  const [cityFilter, setCityFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState('browse'); // 'browse' | 'manage'

  // Auth modal
  const [authModal, setAuthModal] = useState(null); // 'login' | 'register' | null
  const [authRole, setAuthRole] = useState('tenant'); // 'tenant' | 'owner'
  const [authName, setAuthName] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [showAuthPassword, setShowAuthPassword] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');

  // Property details & inquiry modal
  const [detailProp, setDetailProp] = useState(null);
  const [activePhotoIdx, setActivePhotoIdx] = useState(0);
  const [inquiryType, setInquiryType] = useState('Rent');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // List / Edit Property modal (Owner / Super Admin)
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingProp, setEditingProp] = useState(null);
  const [removeImageIds, setRemoveImageIds] = useState([]);
  const [propForm, setPropForm] = useState({
    name: '',
    address: '',
    listing_type: 'Rent',
    monthly_rent: '1800',
    sale_price: '',
    bedrooms: '2',
    bathrooms: '2',
    area_sqft: '1200',
    owner_phone: '',
    description: '',
  });
  const [selectedImages, setSelectedImages] = useState([]);
  const [creatingProp, setCreatingProp] = useState(false);

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [legalModal, setLegalModal] = useState(null); // 'terms' | 'privacy' | 'cookies' | 'housing' | null

  async function loadListings(currentUser = user) {
    setLoading(true);
    try {
      const data =
        currentUser?.role === 'owner'
          ? await api.getProperties()
          : await api.getPublicProperties();
      setListings(Array.isArray(data) ? data : []);
    } catch {
      setListings([]);
    } finally {
      setLoading(false);
    }
  }

  async function loadInquiries() {
    if (!user) {
      setInquiries([]);
      return;
    }
    try {
      const data = await api.getPropertyInquiries();
      setInquiries(Array.isArray(data) ? data : []);
    } catch {
      setInquiries([]);
    }
  }

  useEffect(() => {
    loadListings(user);
  }, [user?.id, user?.role]);

  useEffect(() => {
    loadInquiries();
  }, [user?.id]);

  useEffect(() => {
    const param = new URLSearchParams(window.location.search).get('auth');
    if ((param === 'register' || param === 'login') && !user) {
      setAuthModal(param);
    }
  }, [user]);

  const isSuperAdmin = user?.role === 'super_admin';
  const isOwner = user?.role === 'owner';
  const canListProperty = isOwner || isSuperAdmin;

  function extractCity(address) {
    const parts = String(address || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    return parts.length >= 2 ? parts[parts.length - 2] : parts[0] || '';
  }

  const cityScopedBase = isOwner
    ? listings.filter((p) => Number(p.owner_id) === Number(user?.id))
    : listings;
  const availableCities = Array.from(
    new Set(cityScopedBase.map((p) => extractCity(p.address)).filter(Boolean))
  ).sort();

  const query = search.trim().toLowerCase();
  const visible = listings.filter((p) => {
    if (isOwner && Number(p.owner_id) !== Number(user?.id)) return false;
    if (cityFilter !== 'All' && extractCity(p.address) !== cityFilter) return false;
    const type = p.listing_type || 'Rent';
    const matchesType =
      filter === 'All' ||
      (filter === 'Rent' && (type === 'Rent' || type === 'Rent & Buy')) ||
      (filter === 'Buy' && (type === 'Buy' || type === 'Rent & Buy'));
    const matchesSearch =
      !query ||
      (p.name || '').toLowerCase().includes(query) ||
      (p.address || '').toLowerCase().includes(query) ||
      (p.owner_name || '').toLowerCase().includes(query);
    return matchesType && matchesSearch;
  });

  const managedListings = isSuperAdmin
    ? listings
    : isOwner
    ? listings.filter((p) => Number(p.owner_id) === Number(user?.id))
    : [];

  async function handlePortalAuth(e) {
    e.preventDefault();
    setAuthError('');
    setAuthBusy(true);
    try {
      const res =
        authModal === 'register'
          ? await api.exploreRegister(authName, authEmail, authPassword, authRole)
          : await api.exploreLogin(authEmail, authPassword);
      if (res?.token) setToken(res.token);
      setUser(res?.user || res);
      setAuthModal(null);
      setAuthName('');
      setAuthEmail('');
      setAuthPassword('');
    } catch (err) {
      setAuthError(err.message || 'Authentication failed');
    } finally {
      setAuthBusy(false);
    }
  }

  function openPropertyDetails(prop, preferredType) {
    const defaultType =
      preferredType || (prop.listing_type === 'Buy' ? 'Buy' : 'Rent');
    setDetailProp(prop);
    setActivePhotoIdx(0);
    setInquiryType(defaultType);
    setMessage(
      defaultType === 'Rent'
        ? `Hi ${prop.owner_name || 'Owner'}, I am interested in renting ${prop.name}.`
        : `Hi ${prop.owner_name || 'Owner'}, I would like to purchase ${prop.name}. Please share details.`
    );
  }

  async function handleSubmitInquiry(e) {
    e.preventDefault();
    if (!user) {
      setAuthModal('login');
      setAuthError('Please sign in or register as a Customer to contact the owner.');
      return;
    }
    if (!detailProp || !message.trim()) return;
    setError('');
    setSuccess('');
    setSubmitting(true);
    try {
      await api.submitPropertyInquiry(detailProp.id, {
        inquiry_type: inquiryType,
        message: message.trim(),
      });
      setSuccess(
        `Sent your ${inquiryType.toLowerCase()} inquiry for ${detailProp.name} to ${detailProp.owner_name || 'the owner'}.`
      );
      setDetailProp(null);
      setMessage('');
      loadInquiries();
    } catch (err) {
      setError(err.message || 'Failed to send inquiry');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleImageSelect(e) {
    const files = Array.from(e.target.files || []).slice(0, 8);
    if (files.length === 0) return;
    try {
      const converted = await Promise.all(files.map(fileToDataUrl));
      setSelectedImages((prev) => [...prev, ...converted].slice(0, 8));
    } catch (err) {
      setError(err.message || 'Could not read image files');
    }
  }

  function openCreateModal() {
    setEditingProp(null);
    setRemoveImageIds([]);
    setSelectedImages([]);
    setPropForm({
      name: '',
      address: '',
      listing_type: 'Rent',
      monthly_rent: '1800',
      sale_price: '',
      bedrooms: '2',
      bathrooms: '2',
      area_sqft: '1200',
      owner_phone: '',
      description: '',
    });
    setShowCreateModal(true);
  }

  function openEditModal(prop) {
    setEditingProp(prop);
    setRemoveImageIds([]);
    setSelectedImages([]);
    setPropForm({
      name: prop.name || '',
      address: prop.address || '',
      listing_type: prop.listing_type || 'Rent',
      monthly_rent: String(Math.round((Number(prop.monthly_rent_cents) || 0) / 100)),
      sale_price: prop.sale_price_cents
        ? String(Math.round(Number(prop.sale_price_cents) / 100))
        : '',
      bedrooms: String(prop.bedrooms || 2),
      bathrooms: String(prop.bathrooms || 2),
      area_sqft: String(prop.area_sqft || 1150),
      owner_phone: prop.owner_phone || '',
      description: prop.description || '',
    });
    setShowCreateModal(true);
  }

  async function handleSaveProperty(e) {
    e.preventDefault();
    setError('');
    setSuccess('');
    setCreatingProp(true);
    try {
      const payload = {
        name: propForm.name,
        address: propForm.address,
        listing_type: propForm.listing_type,
        monthly_rent_cents: Math.round((Number(propForm.monthly_rent) || 0) * 100),
        sale_price_cents: propForm.sale_price
          ? Math.round((Number(propForm.sale_price) || 0) * 100)
          : null,
        bedrooms: Number(propForm.bedrooms) || 1,
        bathrooms: Number(propForm.bathrooms) || 1,
        area_sqft: Number(propForm.area_sqft) || 500,
        owner_phone: propForm.owner_phone,
        description: propForm.description,
        images: selectedImages,
      };
      if (editingProp) {
        await api.updateProperty(editingProp.id, {
          ...payload,
          remove_image_ids: removeImageIds,
        });
        setSuccess(`Property "${propForm.name}" updated.`);
      } else {
        await api.createProperty(payload);
        setSuccess(
          `Property "${propForm.name}" published! Uploaded images were automatically converted to WebP and saved in PostgreSQL.`
        );
      }
      setShowCreateModal(false);
      setEditingProp(null);
      setRemoveImageIds([]);
      setSelectedImages([]);
      await loadListings();
    } catch (err) {
      setError(err.message || 'Failed to save property');
    } finally {
      setCreatingProp(false);
    }
  }

  async function handleDeleteProperty(prop) {
    setError('');
    setSuccess('');
    try {
      await api.deleteProperty(prop.id);
      setSuccess(`Removed listing "${prop.name}".`);
      await loadListings();
    } catch (err) {
      setError(err.message || 'Failed to remove listing');
    }
  }

  const detailGallery =
    detailProp?.images && detailProp.images.length > 0
      ? detailProp.images.map((img) => resolveImg(img.url))
      : [resolveImg(detailProp?.image_url)];

  return (
    <div className="min-h-screen bg-[#F0FDFA] text-slate-900 flex flex-col">
      {/* Sticky Glassmorphic Navigation */}
      <header className="sticky top-0 z-30 bg-white/85 backdrop-blur-xl border-b border-teal-100/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => setActiveTab('browse')}
            className="flex items-center gap-3 cursor-pointer text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 rounded-xl"
          >
            <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-teal-700 to-teal-500 text-white flex items-center justify-center font-bold text-sm shadow-sm">
              PF
            </div>
            <div>
              <p className="text-sm font-bold tracking-tight text-slate-900 leading-none">
                PropFlow Homes
              </p>
              <p className="text-[11px] font-medium text-teal-700 mt-0.5">
                Buy &amp; Rent Marketplace
              </p>
            </div>
          </button>

          <div className="flex items-center gap-2 flex-wrap">
            {canListProperty && (
              <>
                <button
                  type="button"
                  onClick={() => setActiveTab(activeTab === 'manage' ? 'browse' : 'manage')}
                  className={`cursor-pointer inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border transition duration-200 ${
                    activeTab === 'manage'
                      ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <Icon d={ICONS.shield} className="w-3.5 h-3.5" />
                  {activeTab === 'manage'
                    ? 'Browse Listings'
                    : isSuperAdmin
                    ? 'Website Admin'
                    : 'My Listings'}
                </button>
                <button
                  type="button"
                  onClick={openCreateModal}
                  className="cursor-pointer inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-teal-700 hover:bg-teal-800 text-white shadow-sm transition duration-200"
                >
                  <Icon d={ICONS.plus} className="w-3.5 h-3.5" />
                  List Property
                </button>
              </>
            )}

            <Link
              href="/"
              className="hidden sm:inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-medium text-slate-600 hover:text-teal-800 hover:bg-teal-50 transition duration-200"
            >
              Property SaaS
              <Icon d={ICONS.arrowRight} className="w-3.5 h-3.5" />
            </Link>

            {user ? (
              <div className="flex items-center gap-2 pl-1">
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-teal-50 border border-teal-200/70 text-teal-900 text-xs font-semibold">
                  <span className="h-2 w-2 rounded-full bg-teal-600" />
                  {user.name}
                  <span className="text-teal-700 font-normal">
                    ({user.role === 'tenant' ? 'Customer' : user.role})
                  </span>
                </span>
                <button
                  type="button"
                  onClick={logout}
                  className="cursor-pointer px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 transition duration-200"
                >
                  Sign Out
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setAuthError('');
                    setAuthModal('login');
                  }}
                  className="cursor-pointer px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 transition duration-200"
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthError('');
                    setAuthModal('register');
                  }}
                  className="cursor-pointer px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold shadow-sm transition duration-200"
                >
                  Sign Up
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section (Browse Mode) */}
      {activeTab === 'browse' && (
        <section className="relative overflow-hidden border-b border-teal-100/80 bg-gradient-to-b from-white via-[#F0FDFA] to-[#E6FAF5]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
            <div className="max-w-3xl">
              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-slate-900 leading-[1.15]">
                Find a place to rent or own.
              </h1>
              <p className="mt-3 text-sm sm:text-base text-slate-600 max-w-2xl leading-relaxed">
                Browse rental and sale listings with WebP photo galleries, pricing, and direct owner contact details.
              </p>
            </div>

            {/* Floating Glassmorphic Search & Filter Bar */}
            <div className="mt-7 bg-white/90 backdrop-blur-md border border-teal-100 rounded-2xl p-2.5 shadow-sm flex flex-col md:flex-row md:items-center gap-2.5">
              <div className="relative flex-1">
                <Icon
                  d={ICONS.search}
                  className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search by city, neighborhood, property name, or owner..."
                  aria-label="Search properties"
                  className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl bg-slate-50/70 border border-slate-200/80 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:ring-2 focus:ring-teal-600 transition"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2">
                <select
                  aria-label="Filter by city"
                  value={cityFilter}
                  onChange={(e) => setCityFilter(e.target.value)}
                  className="cursor-pointer px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-600"
                >
                  <option value="All">All Cities ({availableCities.length})</option>
                  {availableCities.map((city) => (
                    <option key={city} value={city}>
                      {city}
                    </option>
                  ))}
                </select>
                <div className="inline-flex p-1 rounded-xl bg-slate-100/90 border border-slate-200/60">
                  {['All', 'Rent', 'Buy'].map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setFilter(tab)}
                      className={`cursor-pointer px-4 py-1.5 rounded-lg text-xs font-semibold transition duration-200 ${
                        filter === tab
                          ? 'bg-teal-700 text-white shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {tab === 'All' ? 'All Homes' : `For ${tab}`}
                    </button>
                  ))}
                </div>
                <span className="hidden sm:inline-block px-3 text-xs font-medium text-slate-500">
                  {visible.length} {visible.length === 1 ? 'listing' : 'listings'}
                </span>
              </div>
            </div>

            {availableCities.length > 1 && (
              <div className="mt-3 flex items-center gap-1.5 overflow-x-auto pb-1">
                {['All', ...availableCities].map((city) => (
                  <button
                    key={city}
                    type="button"
                    onClick={() => setCityFilter(city)}
                    className={`cursor-pointer shrink-0 px-3 py-1 rounded-full text-xs font-medium border transition ${
                      cityFilter === city
                        ? 'bg-teal-700 text-white border-teal-700'
                        : 'bg-white/80 text-slate-600 border-teal-100 hover:border-teal-300 hover:text-teal-800'
                    }`}
                  >
                    {city === 'All' ? 'All Cities' : city}
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 flex items-center justify-between gap-2">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => setError('')}
              aria-label="Dismiss error"
              className="cursor-pointer text-rose-500 hover:text-rose-700"
            >
              <Icon d={ICONS.close} className="w-4 h-4" />
            </button>
          </div>
        )}
        {success && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700 flex items-center justify-between gap-2">
            <span>{success}</span>
            <button
              type="button"
              onClick={() => setSuccess('')}
              aria-label="Dismiss notice"
              className="cursor-pointer text-emerald-500 hover:text-emerald-700"
            >
              <Icon d={ICONS.close} className="w-4 h-4" />
            </button>
          </div>
        )}

        {activeTab === 'manage' && canListProperty ? (
          <div className="space-y-6">
            <div className="bg-white/95 border border-teal-100 rounded-2xl p-6 shadow-sm flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="text-xl font-bold text-slate-900">
                  {isSuperAdmin ? 'Super Admin — Website Management' : 'Property Owner — My Listings'}
                </h1>
                <p className="text-sm text-slate-500 mt-0.5">
                  {isSuperAdmin
                    ? 'Manage all properties, moderate listings, and review customer inquiries across PropFlow Homes.'
                    : 'List properties with automatic WebP image optimization and track customer Rent/Buy inquiries.'}
                </p>
              </div>
              <button
                type="button"
                onClick={openCreateModal}
                className="cursor-pointer inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold shadow-sm transition"
              >
                <Icon d={ICONS.plus} className="w-4 h-4" />
                Add Property Listing
              </button>
            </div>

            <div className="bg-white/95 border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
              <h2 className="text-base font-bold text-slate-900">
                {isSuperAdmin
                  ? `All Website Listings (${managedListings.length})`
                  : `Your Properties (${managedListings.length})`}
              </h2>
              {managedListings.length === 0 ? (
                <p className="text-sm text-slate-500">No properties listed yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="text-xs uppercase text-slate-500 border-b border-slate-200">
                      <tr>
                        <th className="py-2.5 pr-4">Property</th>
                        <th className="py-2.5 pr-4">Owner</th>
                        <th className="py-2.5 pr-4">Type</th>
                        <th className="py-2.5 pr-4">Images</th>
                        <th className="py-2.5 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {managedListings.map((p) => (
                        <tr key={p.id} className="hover:bg-slate-50/70 transition">
                          <td className="py-3 pr-4">
                            <p className="font-semibold text-slate-900">{p.name}</p>
                            <p className="text-xs text-slate-500">{p.address}</p>
                          </td>
                          <td className="py-3 pr-4 text-xs text-slate-600">
                            <p className="font-medium text-slate-800">{p.owner_name || 'Owner'}</p>
                            <p>{p.owner_email}</p>
                          </td>
                          <td className="py-3 pr-4 text-xs font-semibold text-teal-700">
                            {p.listing_type}
                          </td>
                          <td className="py-3 pr-4 text-xs text-slate-600">
                            {Array.isArray(p.images) && p.images.length > 0
                              ? `${p.images.length} WebP in DB`
                              : 'Default SVG'}
                          </td>
                          <td className="py-3 text-right space-x-2">
                            <button
                              type="button"
                              onClick={() => openPropertyDetails(p)}
                              className="cursor-pointer px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
                            >
                              View
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditModal(p)}
                              className="cursor-pointer px-3 py-1.5 rounded-lg border border-teal-200 text-xs font-medium text-teal-700 hover:bg-teal-50"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteProperty(p)}
                              className="cursor-pointer px-3 py-1.5 rounded-lg border border-rose-200 text-xs font-medium text-rose-700 hover:bg-rose-50"
                            >
                              Remove
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="bg-white/95 border border-slate-200 rounded-2xl p-6 shadow-sm space-y-3">
              <h2 className="text-base font-bold text-slate-900">
                Customer Inquiries ({inquiries.length})
              </h2>
              {inquiries.length === 0 ? (
                <p className="text-sm text-slate-500">No inquiries yet.</p>
              ) : (
                <div className="space-y-2.5">
                  {inquiries.map((inq) => (
                    <div
                      key={inq.id}
                      className="rounded-xl border border-slate-200 p-3.5 flex flex-wrap justify-between gap-2 bg-slate-50/50"
                    >
                      <div>
                        <p className="text-sm font-semibold text-slate-900">
                          {inq.property_name} —{' '}
                          <span className="text-teal-700">{inq.inquiry_type}</span>
                        </p>
                        <p className="text-xs text-slate-600 mt-0.5">{inq.message}</p>
                      </div>
                      <div className="text-right text-xs text-slate-500">
                        <p className="font-medium text-slate-700">{inq.requester_name}</p>
                        <p>{new Date(inq.created_at).toLocaleDateString()}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="bg-white border border-slate-200/70 rounded-2xl overflow-hidden animate-pulse"
              >
                <div className="h-52 bg-teal-100/60" />
                <div className="p-5 space-y-3">
                  <div className="h-5 bg-slate-200 rounded w-2/3" />
                  <div className="h-3.5 bg-slate-100 rounded w-1/2" />
                  <div className="h-16 bg-slate-100 rounded-xl" />
                </div>
              </div>
            ))}
          </div>
        ) : visible.length === 0 ? (
          <div className="bg-white border border-teal-100 rounded-2xl p-12 text-center shadow-sm">
            <p className="text-base font-semibold text-slate-800">No matching properties found</p>
            <p className="text-sm text-slate-500 mt-1">
              Try clearing your search or switching between Rent and Buy filters.
            </p>
            {(search || filter !== 'All') && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setFilter('All');
                }}
                className="cursor-pointer mt-4 px-4 py-2 rounded-xl bg-teal-700 text-white text-xs font-semibold hover:bg-teal-800 transition"
              >
                Reset Filters
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {visible.map((p) => {
              const type = p.listing_type || 'Rent';
              const canRent = type === 'Rent' || type === 'Rent & Buy';
              const canBuy = type === 'Buy' || type === 'Rent & Buy';
              const coverUrl =
                Array.isArray(p.images) && p.images.length > 0
                  ? resolveImg(p.images[0].url)
                  : resolveImg(p.image_url);

              return (
                <article
                  key={p.id}
                  className="group bg-white border border-slate-200/80 rounded-2xl overflow-hidden shadow-sm hover:shadow-lg hover:border-teal-200 transition-all duration-300 flex flex-col"
                >
                  <button
                    type="button"
                    onClick={() => openPropertyDetails(p)}
                    className="relative aspect-[16/10] bg-teal-50 overflow-hidden text-left w-full cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
                  >
                    <img
                      src={coverUrl}
                      alt={p.name}
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-900/55 via-transparent to-transparent" />
                    <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-white/95 backdrop-blur-sm text-teal-800 shadow-sm">
                      {type}
                    </span>
                    {Array.isArray(p.images) && p.images.length > 1 && (
                      <span className="absolute top-3 right-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium bg-slate-900/75 text-white backdrop-blur-sm">
                        <Icon d={ICONS.camera} className="w-3 h-3" />
                        {p.images.length}
                      </span>
                    )}
                    <div className="absolute bottom-3 left-3 right-3 flex flex-wrap gap-1.5">
                      {canRent && (p.details_locked ? p.approx_rent_range : p.monthly_rent_cents > 0) && (
                        <span className="px-2.5 py-1 rounded-lg bg-white/95 text-teal-900 text-xs font-bold shadow-sm">
                          {p.details_locked
                            ? p.approx_rent_range
                            : `${formatMoney(p.monthly_rent_cents)}/mo`}
                        </span>
                      )}
                      {canBuy && (p.details_locked ? p.approx_sale_range : p.sale_price_cents) && (
                        <span className="px-2.5 py-1 rounded-lg bg-sky-700/95 text-white text-xs font-bold shadow-sm">
                          {p.details_locked
                            ? p.approx_sale_range
                            : formatMoney(p.sale_price_cents)}
                        </span>
                      )}
                    </div>
                  </button>

                  <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                    <div className="space-y-3">
                      <div>
                        <button
                          type="button"
                          onClick={() => openPropertyDetails(p)}
                          className="cursor-pointer text-lg font-bold text-slate-900 group-hover:text-teal-700 transition text-left leading-snug"
                        >
                          {p.name}
                        </button>
                        <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
                          <Icon d={ICONS.pin} className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                          <span className="truncate">{p.address}</span>
                        </p>
                      </div>

                      <div className="grid grid-cols-3 gap-2 py-2 border-y border-slate-100 text-xs text-slate-700 font-medium">
                        <span className="flex items-center gap-1.5">
                          <Icon d={ICONS.bed} className="w-3.5 h-3.5 text-slate-400" />
                          {p.bedrooms || 2} Bed
                        </span>
                        <span className="flex items-center gap-1.5">
                          <Icon d={ICONS.bath} className="w-3.5 h-3.5 text-slate-400" />
                          {p.bathrooms || 2} Bath
                        </span>
                        <span className="flex items-center gap-1.5">
                          <Icon d={ICONS.area} className="w-3.5 h-3.5 text-slate-400" />
                          {(p.area_sqft || 1150).toLocaleString()} sf
                        </span>
                      </div>

                      {p.description && (
                        <p className="text-xs text-slate-600 leading-relaxed line-clamp-2">
                          {p.description}
                        </p>
                      )}

                      <div className="rounded-xl bg-slate-50/90 border border-slate-100 p-3 space-y-1.5 text-xs">
                        <p className="font-semibold text-slate-800">
                          {p.owner_name || 'Property Owner'}
                        </p>
                        {user && !p.details_locked ? (
                          <>
                            {p.owner_email && (
                              <a
                                href={`mailto:${p.owner_email}`}
                                className="flex items-center gap-1.5 text-teal-700 hover:underline truncate"
                              >
                                <Icon d={ICONS.mail} className="w-3.5 h-3.5 shrink-0" />
                                <span className="truncate">{p.owner_email}</span>
                              </a>
                            )}
                            {p.owner_phone && (
                              <a
                                href={`tel:${p.owner_phone}`}
                                className="flex items-center gap-1.5 text-slate-600 hover:text-teal-700"
                              >
                                <Icon d={ICONS.phone} className="w-3.5 h-3.5 shrink-0" />
                                <span>{p.owner_phone}</span>
                              </a>
                            )}
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setAuthError('');
                              setAuthModal('login');
                            }}
                            className="cursor-pointer text-left text-teal-700 font-semibold hover:underline"
                          >
                            Sign in to view full address &amp; owner contact
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="flex gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => openPropertyDetails(p)}
                        className="cursor-pointer px-3.5 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold transition duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
                      >
                        Details
                      </button>
                      {!isOwner && canRent && (
                        <button
                          type="button"
                          onClick={() => openPropertyDetails(p, 'Rent')}
                          className="cursor-pointer flex-1 py-2.5 px-3 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold shadow-sm transition duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
                        >
                          Rent
                        </button>
                      )}
                      {!isOwner && canBuy && (
                        <button
                          type="button"
                          onClick={() => openPropertyDetails(p, 'Buy')}
                          className="cursor-pointer flex-1 py-2.5 px-3 rounded-xl bg-sky-700 hover:bg-sky-800 text-white text-xs font-semibold shadow-sm transition duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600"
                        >
                          Buy
                        </button>
                      )}
                      {(isSuperAdmin || (isOwner && Number(p.owner_id) === Number(user?.id))) && (
                        <>
                          <button
                            type="button"
                            onClick={() => openEditModal(p)}
                            className="cursor-pointer flex-1 px-3 py-2.5 rounded-xl border border-teal-200 bg-teal-50/70 hover:bg-teal-100 text-teal-800 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteProperty(p)}
                            className="cursor-pointer px-3 py-2.5 rounded-xl border border-rose-200 bg-rose-50/70 hover:bg-rose-100 text-rose-700 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-600"
                          >
                            Delete
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      {/* Sign In & Sign Up Modal */}
      {authModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-teal-100 max-w-md w-full overflow-hidden shadow-2xl">
            <div className="bg-gradient-to-r from-[#F0FDFA] via-white to-sky-50/70 px-6 pt-5 pb-4 border-b border-slate-100 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-teal-700 to-teal-500 text-white flex items-center justify-center font-bold text-xs shadow-sm">
                    PF
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-slate-900 leading-tight">
                      {authModal === 'register' ? 'Join PropFlow Homes' : 'Welcome back'}
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {authModal === 'register'
                        ? 'Create a Customer or Property Owner account'
                        : 'Sign in to rent, buy, or manage listings'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setAuthModal(null)}
                  aria-label="Close modal"
                  className="cursor-pointer p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-white/80 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
                >
                  <Icon d={ICONS.close} className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 p-1 rounded-xl bg-slate-100/90 border border-slate-200/70">
                <button
                  type="button"
                  onClick={() => {
                    setAuthError('');
                    setAuthModal('login');
                  }}
                  className={`cursor-pointer py-1.5 rounded-lg text-xs font-semibold transition ${
                    authModal === 'login'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthError('');
                    setAuthModal('register');
                  }}
                  className={`cursor-pointer py-1.5 rounded-lg text-xs font-semibold transition ${
                    authModal === 'register'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Create Account
                </button>
              </div>
            </div>

            <div className="p-6 space-y-4">
              {authError && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-700">
                  {authError}
                </div>
              )}

              {authModal === 'register' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    I am signing up as a
                  </label>
                  <div className="grid grid-cols-2 p-1 rounded-xl bg-slate-100 border border-slate-200/70">
                    <button
                      type="button"
                      onClick={() => setAuthRole('tenant')}
                      className={`cursor-pointer py-2 px-3 rounded-lg text-xs font-semibold transition ${
                        authRole === 'tenant'
                          ? 'bg-teal-700 text-white shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Customer (Buy/Rent)
                    </button>
                    <button
                      type="button"
                      onClick={() => setAuthRole('owner')}
                      className={`cursor-pointer py-2 px-3 rounded-lg text-xs font-semibold transition ${
                        authRole === 'owner'
                          ? 'bg-teal-700 text-white shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Property Owner
                    </button>
                  </div>
                </div>
              )}

              <form onSubmit={handlePortalAuth} className="space-y-3">
                {authModal === 'register' && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Full Name
                    </label>
                    <input
                      type="text"
                      required
                      value={authName}
                      onChange={(e) => setAuthName(e.target.value)}
                      placeholder="Alex Johnson"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600 transition"
                    />
                  </div>
                )}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
                  <input
                    type="email"
                    required
                    value={authEmail}
                    onChange={(e) => setAuthEmail(e.target.value)}
                    placeholder="you@gmail.com"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600 transition"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Password</label>
                  <div className="relative">
                    <input
                      type={showAuthPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={authPassword}
                      onChange={(e) => setAuthPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-3.5 pr-10 py-2.5 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600 transition"
                    />
                    <button
                      type="button"
                      onClick={() => setShowAuthPassword((v) => !v)}
                      aria-label={showAuthPassword ? 'Hide password' : 'Show password'}
                      className="cursor-pointer absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 text-xs font-medium"
                    >
                      {showAuthPassword ? 'Hide' : 'Show'}
                    </button>
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={authBusy}
                  className="cursor-pointer w-full py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold shadow-sm disabled:opacity-50 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
                >
                  {authBusy
                    ? 'Please wait...'
                    : authModal === 'register'
                    ? 'Create Account'
                    : 'Sign In'}
                </button>
              </form>

              {authModal === 'login' && (
                <div className="pt-3 border-t border-slate-100 space-y-2">
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span className="font-semibold text-slate-700">Demo Credentials</span>
                    <span>Password: <code className="font-mono text-slate-700">password123</code></span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { label: 'Customer', email: 'explore.customer@demo.com' },
                      { label: 'Property Owner', email: 'explore.owner@demo.com' },
                    ].map((demo) => (
                      <button
                        key={demo.label}
                        type="button"
                        disabled={authBusy}
                        onClick={async () => {
                          setAuthError('');
                          setAuthBusy(true);
                          try {
                            const res = await api.exploreLogin(demo.email, 'password123');
                            if (res?.token) setToken(res.token);
                            setUser(res?.user || res);
                            setAuthModal(null);
                          } catch (err) {
                            setAuthError(err.message || 'Demo login failed');
                          } finally {
                            setAuthBusy(false);
                          }
                        }}
                        title={demo.email}
                        className="cursor-pointer rounded-xl border border-teal-200 bg-teal-50/70 hover:bg-teal-100 px-3 py-1.5 text-xs font-semibold text-teal-900 transition disabled:opacity-50"
                      >
                        {demo.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Property Details + Gallery + Customer Contact Form Modal */}
      {detailProp && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-2xl w-full p-6 space-y-5 shadow-2xl my-8">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">{detailProp.name}</h2>
                <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                  <Icon d={ICONS.pin} className="w-3.5 h-3.5 text-teal-600" />
                  {detailProp.address}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailProp(null)}
                aria-label="Close property details"
                className="cursor-pointer p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <Icon d={ICONS.close} className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              <div className="h-64 rounded-xl overflow-hidden bg-teal-50 border border-slate-200">
                <img
                  src={detailGallery[activePhotoIdx] || detailGallery[0]}
                  alt={detailProp.name}
                  className="w-full h-full object-cover"
                />
              </div>
              {detailGallery.length > 1 && (
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {detailGallery.map((src, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setActivePhotoIdx(idx)}
                      className={`cursor-pointer h-14 w-20 rounded-lg overflow-hidden border-2 shrink-0 transition ${
                        activePhotoIdx === idx ? 'border-teal-700' : 'border-transparent opacity-70 hover:opacity-100'
                      }`}
                    >
                      <img src={src} alt="" className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-slate-500">Bedrooms</p>
                <p className="font-bold text-slate-900 mt-0.5">{detailProp.bedrooms || 2}</p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-slate-500">Bathrooms</p>
                <p className="font-bold text-slate-900 mt-0.5">{detailProp.bathrooms || 2}</p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-slate-500">Area</p>
                <p className="font-bold text-slate-900 mt-0.5">
                  {(detailProp.area_sqft || 1150).toLocaleString()} sqft
                </p>
              </div>
              <div className="rounded-xl bg-teal-50 p-3">
                <p className="text-teal-700">
                  {detailProp.details_locked ? 'Approx. Price' : 'Price'}
                </p>
                <p className="font-bold text-teal-900 mt-0.5">
                  {detailProp.details_locked
                    ? detailProp.listing_type === 'Buy'
                      ? detailProp.approx_sale_range || 'Sign in'
                      : detailProp.approx_rent_range || detailProp.approx_sale_range || 'Sign in'
                    : detailProp.listing_type === 'Buy'
                    ? formatMoney(detailProp.sale_price_cents)
                    : `${formatMoney(detailProp.monthly_rent_cents)}/mo`}
                </p>
              </div>
            </div>

            {detailProp.description && (
              <p className="text-sm text-slate-600 leading-relaxed">{detailProp.description}</p>
            )}

            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-xs space-y-1">
              <p className="font-semibold text-slate-900">
                Owner Contact: {detailProp.owner_name || 'Property Owner'}
              </p>
              {user && !detailProp.details_locked ? (
                <p className="text-slate-600">
                  Email: {detailProp.owner_email || 'N/A'} | Phone: {detailProp.owner_phone || 'N/A'}
                </p>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setDetailProp(null);
                    setAuthError('');
                    setAuthModal('login');
                  }}
                  className="cursor-pointer text-teal-700 font-semibold hover:underline"
                >
                  Sign in to view full street address, email &amp; phone
                </button>
              )}
            </div>

            <form onSubmit={handleSubmitInquiry} className="space-y-3 border-t border-slate-100 pt-4">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-800">
                  Send {inquiryType} Request to Owner
                </label>
                {detailProp.listing_type === 'Rent & Buy' && (
                  <div className="flex gap-1.5">
                    {['Rent', 'Buy'].map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setInquiryType(t)}
                        className={`cursor-pointer px-2.5 py-1 rounded-lg text-xs font-semibold ${
                          inquiryType === t
                            ? 'bg-teal-700 text-white'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <textarea
                rows={3}
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="w-full rounded-xl border border-slate-200 p-3 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                placeholder="Include your move-in date, offer, or preferred viewing time..."
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDetailProp(null)}
                  className="cursor-pointer px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="cursor-pointer px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold disabled:opacity-50"
                >
                  {submitting ? 'Sending...' : user ? `Send ${inquiryType} Request` : 'Sign In to Send'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Owner / Super Admin — List Property with Automatic WebP Conversion */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-lg w-full p-6 space-y-4 shadow-2xl my-8">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {editingProp ? `Edit "${editingProp.name}"` : 'List a Property'}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  All uploaded photos are automatically converted to WebP and stored in PostgreSQL.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                aria-label="Close list property modal"
                className="cursor-pointer p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <Icon d={ICONS.close} className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveProperty} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Property Name
                  </label>
                  <input
                    type="text"
                    required
                    value={propForm.name}
                    onChange={(e) => setPropForm({ ...propForm, name: e.target.value })}
                    placeholder="Palm Grove Villa"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Listing Type
                  </label>
                  <select
                    value={propForm.listing_type}
                    onChange={(e) => setPropForm({ ...propForm, listing_type: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white"
                  >
                    <option value="Rent">Rent</option>
                    <option value="Buy">Buy</option>
                    <option value="Rent & Buy">Rent &amp; Buy</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Full Address</label>
                <input
                  type="text"
                  required
                  value={propForm.address}
                  onChange={(e) => setPropForm({ ...propForm, address: e.target.value })}
                  placeholder="742 Evergreen Terrace, Austin, TX"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Monthly Rent (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={propForm.monthly_rent}
                    onChange={(e) => setPropForm({ ...propForm, monthly_rent: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Sale Price (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={propForm.sale_price}
                    onChange={(e) => setPropForm({ ...propForm, sale_price: e.target.value })}
                    placeholder="Optional"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Bedrooms</label>
                  <input
                    type="number"
                    min="1"
                    value={propForm.bedrooms}
                    onChange={(e) => setPropForm({ ...propForm, bedrooms: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Bathrooms
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={propForm.bathrooms}
                    onChange={(e) => setPropForm({ ...propForm, bathrooms: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Area (sqft)
                  </label>
                  <input
                    type="number"
                    min="100"
                    value={propForm.area_sqft}
                    onChange={(e) => setPropForm({ ...propForm, area_sqft: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Business Phone
                </label>
                <input
                  type="text"
                  value={propForm.owner_phone}
                  onChange={(e) => setPropForm({ ...propForm, owner_phone: e.target.value })}
                  placeholder="+1 (555) 987-6543"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
                <textarea
                  rows={2}
                  value={propForm.description}
                  onChange={(e) => setPropForm({ ...propForm, description: e.target.value })}
                  placeholder="Highlights, amenities, neighborhood details..."
                  className="w-full rounded-xl border border-slate-200 p-2.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Property Images (auto-converted to WebP &amp; saved in DB)
                </label>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleImageSelect}
                  className="block w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-teal-50 file:text-teal-700 file:font-semibold"
                />
                {editingProp?.images?.length > 0 && (
                  <div className="flex gap-2 mt-2 flex-wrap">
                    {editingProp.images
                      .filter((img) => !removeImageIds.includes(img.id))
                      .map((img) => (
                        <div
                          key={img.id}
                          className="relative h-14 w-14 rounded-lg overflow-hidden border border-slate-200 group"
                        >
                          <img src={resolveImg(img.url)} alt="" className="w-full h-full object-cover" />
                          <button
                            type="button"
                            onClick={() => setRemoveImageIds((prev) => [...prev, img.id])}
                            title="Remove photo"
                            className="cursor-pointer absolute top-0.5 right-0.5 bg-slate-900/75 text-white rounded-full p-0.5 text-[10px]"
                          >
                            <Icon d={ICONS.close} className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                  </div>
                )}
                {selectedImages.length > 0 && (
                  <div className="flex gap-2 mt-2 flex-wrap">
                    {selectedImages.map((img, i) => (
                      <div
                        key={i}
                        className="relative h-14 w-14 rounded-lg overflow-hidden border border-slate-200"
                      >
                        <img src={img.dataUrl} alt={img.name} className="w-full h-full object-cover" />
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="cursor-pointer px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingProp}
                  className="cursor-pointer px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold disabled:opacity-50"
                >
                  {creatingProp
                    ? 'Saving...'
                    : editingProp
                    ? 'Save Changes'
                    : 'Publish Listing'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Footer */}
      <footer className="mt-auto border-t border-teal-100 bg-white/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="space-y-2.5">
              <div className="flex items-center gap-2.5">
                <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-teal-700 to-teal-500 text-white flex items-center justify-center font-bold text-xs">
                  PF
                </div>
                <span className="text-sm font-bold text-slate-900">PropFlow Homes</span>
              </div>
              <p className="text-xs text-slate-500 leading-relaxed max-w-xs">
                Direct residential rental and property purchase marketplace connecting verified owners and prospective residents.
              </p>
            </div>

            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 mb-3">
                Marketplace
              </h3>
              <ul className="space-y-2 text-xs text-slate-600">
                <li>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('browse');
                      setFilter('All');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="cursor-pointer hover:text-teal-700 transition"
                  >
                    All Properties
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('browse');
                      setFilter('Rent');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="cursor-pointer hover:text-teal-700 transition"
                  >
                    Homes for Rent
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('browse');
                      setFilter('Buy');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="cursor-pointer hover:text-teal-700 transition"
                  >
                    Homes for Sale
                  </button>
                </li>
                <li>
                  <Link href="/" className="hover:text-teal-700 transition">
                    PropFlow Property SaaS Login
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 mb-3">
                Legal &amp; Compliance
              </h3>
              <ul className="space-y-2 text-xs text-slate-600">
                {[
                  { key: 'terms', label: 'Terms & Conditions' },
                  { key: 'privacy', label: 'Privacy Policy' },
                  { key: 'cookies', label: 'Cookie Policy' },
                  { key: 'housing', label: 'Fair Housing Notice' },
                ].map((item) => (
                  <li key={item.key}>
                    <button
                      type="button"
                      onClick={() => setLegalModal(item.key)}
                      className="cursor-pointer hover:text-teal-700 transition"
                    >
                      {item.label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="mt-8 pt-6 border-t border-slate-200/80 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
            <p>© {new Date().getFullYear()} PropFlow Homes. All rights reserved.</p>
            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => setLegalModal('terms')}
                className="cursor-pointer hover:text-teal-700 transition"
              >
                Terms
              </button>
              <button
                type="button"
                onClick={() => setLegalModal('privacy')}
                className="cursor-pointer hover:text-teal-700 transition"
              >
                Privacy
              </button>
              <button
                type="button"
                onClick={() => setLegalModal('cookies')}
                className="cursor-pointer hover:text-teal-700 transition"
              >
                Cookies
              </button>
            </div>
          </div>
        </div>
      </footer>

      {/* Legal Information Modal */}
      {legalModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-lg w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-start justify-between">
              <h2 className="text-base font-bold text-slate-900">
                {legalModal === 'terms' && 'Terms & Conditions'}
                {legalModal === 'privacy' && 'Privacy Policy'}
                {legalModal === 'cookies' && 'Cookie Policy'}
                {legalModal === 'housing' && 'Fair Housing Notice'}
              </h2>
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                aria-label="Close legal modal"
                className="cursor-pointer p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <Icon d={ICONS.close} className="w-4 h-4" />
              </button>
            </div>
            <div className="text-xs text-slate-600 leading-relaxed space-y-2.5">
              {legalModal === 'terms' && (
                <>
                  <p>
                    By accessing PropFlow Homes, you agree to provide accurate account information and use property inquiry features solely for legitimate rental or purchase communication.
                  </p>
                  <p>
                    Property owners are responsible for the accuracy of listing prices, availability, business contact details, and uploaded property imagery. PropFlow Homes reserves the right to remove non-compliant listings.
                  </p>
                </>
              )}
              {legalModal === 'privacy' && (
                <>
                  <p>
                    We collect your name, email address, and inquiry messages to facilitate direct communication between customers and property owners.
                  </p>
                  <p>
                    Uploaded property images are automatically converted to WebP and stored securely in our PostgreSQL database. We do not sell personal data to third parties.
                  </p>
                </>
              )}
              {legalModal === 'cookies' && (
                <p>
                  PropFlow Homes uses essential browser storage tokens solely to keep your Customer, Property Owner, or Super Admin session authenticated across page refreshes.
                </p>
              )}
              {legalModal === 'housing' && (
                <p>
                  All properties listed on PropFlow Homes are subject to applicable fair housing laws. We support equal housing opportunity regardless of race, color, religion, sex, disability, familial status, or national origin.
                </p>
              )}
            </div>
            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                className="cursor-pointer px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
