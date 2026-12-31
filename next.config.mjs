/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // The "Set up now" button reads the table setup script at run time.
  outputFileTracingIncludes: { "/api/setup-db": ["./supabase/setup.sql"] },
};
export default nextConfig;
