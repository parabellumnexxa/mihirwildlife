/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    turbopack: {
      // Sets the current directory as the workspace root to silence the warning
      root: __dirname,
    }
  }
}

module.exports = nextConfig;
