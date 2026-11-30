import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // the pop-up book (a static three.js page in public/paper) is the home page; the VivOS desktop lives at /desktop.
  // beforeFiles: "/" must resolve to the book before any app route is matched.
  async rewrites() {
    return {
      beforeFiles: [
        { source: "/", destination: "/paper/index.html" },
        { source: "/paper", destination: "/paper/index.html" },
      ],
      afterFiles: [],
      fallback: [],
    };
  },
};

export default nextConfig;
