import type { NextConfig } from "next"

const nextConfig: NextConfig = {
  // Application de bureau (Electron) : export statique dans /out. Le site web (Vercel) reste inchangé.
  ...(process.env.STATIC_EXPORT === "1" ? { output: "export" as const, trailingSlash: true } : {}),
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    unoptimized: true,
  },
}

export default nextConfig
