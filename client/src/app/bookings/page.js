'use client';

import { useApp } from '../../context/AppContext';
import AmenitySection from '../../components/AmenitySection';

export default function BookingsPage() {
  const { amenities, refresh } = useApp();
  return <AmenitySection amenities={amenities} onRefresh={refresh} />;
}
