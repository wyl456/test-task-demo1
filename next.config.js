/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    serverComponentsExternalPackages: ['@prisma/client', 'better-sqlite3'],
  },
  images: {
    remotePatterns: [],
  },
}

module.exports = nextConfig
