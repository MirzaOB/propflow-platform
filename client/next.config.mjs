/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  async redirects() {
    return [
      { source: '/register', destination: '/explore?auth=register', permanent: false },
      { source: '/signup', destination: '/explore?auth=register', permanent: false },
      { source: '/login', destination: '/', permanent: false },
    ];
  },
};

export default nextConfig;
