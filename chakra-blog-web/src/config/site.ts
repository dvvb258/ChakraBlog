import { Category } from '@/types'

export const CATEGORIES: Category[] = [
  { key: 'all', label: '全部', icon: 'Sparkles', count: 0 },
]

export interface SkillItem {
  label: string
  value: string
  desc: string
}

const rawSiteUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').trim().replace(/\/+$/, '')

/**
 * Static site configuration. Image paths under /images/naruto/ can be replaced with OSS/CDN URLs.
 */
export const siteConfig = {
  name: 'Chakra',
  siteName: 'chakra.blog',
  url: rawSiteUrl,
  title: 'chakra.blog',
  description: '个人技术博客，记录 .NET、AI Agent 与工程实践。',
  keywords: ['.NET', 'C#', 'AI Agent', '工程实践'],

  avatar: '/favicon.svg',
  favicon: '/favicon.svg',
  defaultCover: '/images/naruto/cover-konoha.webp',

  quote: '记录 .NET、AI Agent 与工程实践。',
  authorSubtitle: '作者',
  authorIntro: '主要写 .NET 后端、AI Agent 和容器部署，这里整理日常踩坑和实践笔记。',
  poweredBy: 'Built on ChakraCore',

  hero: {
    readButtonText: '浏览文章',
    seriesButtonText: '专栏',
  },

  home: {
    latestArticlesTitle: '最新文章',
    emptyArticlesText: '暂无已发布文章',
  },

  about: {
    skills: [
      { label: '后端', value: '.NET 10 / C#', desc: 'ASP.NET Core、EF Core 10、Dapper、DbUp' },
      { label: '前端', value: 'Next.js 15 / React 19', desc: 'App Router、TypeScript、Tailwind CSS' },
      { label: '数据库', value: 'PostgreSQL 17', desc: 'Schema 隔离、自增主键与 UUIDv7 对外标识' },
      { label: '部署', value: 'K3s / Docker', desc: 'Cloudflare Tunnel 内网穿透与容器编排' },
    ] as SkillItem[],
  },

  character: {
    light: {
      name: '漩涡鸣人',
      actionPrompt: '点击掌心互动',
      src: '/images/naruto/naruto.webp',
    },
    dark: {
      name: '宇智波佐助',
      actionPrompt: '点击掌心互动',
      src: '/images/naruto/sasuke.webp',
    },
  },

  notFound: {
    title: '页面不存在',
    quote: '抱歉，我在人生的道路上迷失了方向…… —— 旗木卡卡西',
    description: '这个地址不存在，或者已被移除。',
    image: '/images/naruto/kakashi-404.webp',
    imageAlt: '旗木卡卡西 · 迷失方向',
  },

  socials: {
    github: 'https://github.com/dvvb258/ChakraBlog',
    email: '',
  },
}

export type SiteConfig = typeof siteConfig
export const defaultSiteConfig = siteConfig
