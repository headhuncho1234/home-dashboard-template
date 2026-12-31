/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // The Photo tile's picture lives in private/ and ships only with its own route.
  outputFileTracingIncludes: { "/api/photo": ["./private/**"] },
};
export default nextConfig;
