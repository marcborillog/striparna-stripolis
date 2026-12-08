/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: { serverActions: { bodySizeLimit: "8mb" } }, // invoice PDFs
  images: {
    remotePatterns: [{ protocol: "https", hostname: "d2j6dbq0eux0bg.cloudfront.net" }],
  },
  // Until ALLOW_INDEXING=1 is set, every response tells search engines to stay away.
  async headers() {
    if (process.env.ALLOW_INDEXING === "1") return [];
    return [{ source: "/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] }];
  },
};
export default nextConfig;
