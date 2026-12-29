import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 打包管理端桌面版时生成独立可运行的 server.js（scripts/build-prod.bat）
  output: 'standalone',
  images: {
    unoptimized: true,
  },
  // 生产构建必须过类型检查，禁止带着 TS 错误打出「假正常」的包
  typescript: {
    ignoreBuildErrors: false,
  },
};

export default nextConfig;