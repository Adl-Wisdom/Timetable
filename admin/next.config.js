/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  output: "standalone",
  poweredByHeader: false,
};

if (!process.env.NEXT_PUBLIC_API_URL) {
  throw new Error(
    "Missing required environment variable NEXT_PUBLIC_API_URL. Copy admin/.env.example to admin/.env.local (or configure NEXT_PUBLIC_API_URL in your deployment environment) and set the timetable backend API URL.",
  );
}

module.exports = nextConfig;
