import './globals.css';
import { AppProvider } from '../context/AppContext';

export const metadata = {
  title: 'PropFlow — Real-Time Property, Maintenance & Amenity Platform',
  description:
    'Centralized real-time maintenance tracking and conflict-free amenity scheduling for tenants, owners, and staff.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#F0FDFA] text-slate-900">
        <AppProvider>{children}</AppProvider>
      </body>
    </html>
  );
}
