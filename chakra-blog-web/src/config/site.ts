import { Category } from '@/types'

/**
 * Default category placeholder used before server categories load.
 */
export const CATEGORIES: Category[] = [
  { key: 'all', label: '全部文章', icon: 'Sparkles', count: 0 },
]

/**
 * Skill card metadata for the About page.
 */
export interface SkillMatrixItem {
  element: string
  value: string
  iconName: 'Flame' | 'Waves' | 'Zap' | 'Mountain' | 'Wind' | 'Sparkles'
  color: string
  bg: string
  desc: string
}

const rawSiteUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').trim().replace(/\/+$/, '')

/**
 * Static Naruto anime theme site configuration for ChakraBlog v1.
 * Dynamic overrides via ChakraCore system_configs can be layered in v2.
 */
export const siteConfig = {
  themePreset: 'anime' as const,

  name: 'Chakra',
  siteName: 'chakra.blog',
  url: rawSiteUrl,
  title: 'Chakra - 个人技术博客',
  description: '专注 .NET、架构设计、云原生与 AI Agent 的个人技术博客。',
  keywords: ['.NET', 'C#', '微服务', 'AI Agent'],

  avatar: '/images/naruto/akatsuki-avatar.webp',
  favicon: '/favicon.svg',
  defaultCover: '/images/naruto/cover-konoha.webp',

  workshopName: '技术空间',
  quote: '木叶飞舞之处，火亦生生不息',
  stationStatus: '在线运行',
  footerMotto: '所有的奇迹，都始于日常的专注',
  poweredBy: 'Powered by ChakraBlog (ChakraCore & Next.js 15)',

  authorSubtitle: 'Chakra 博主',
  authorIntro: 'C#、微服务、Agent 等架构实践。',
  wisdom: '专注技术本质，追求优雅架构',

  hero: {
    readButtonText: '浏览文章',
    seriesButtonText: '专题专栏',
    scrollTipText: '向下滚动',
    gameTitle: '代码活跃',
    gameUnit: '次提交',
  },

  home: {
    latestArticlesTitle: '最新文章',
    allArticlesText: '全部文章',
    emptyArticlesText: '暂无最新文章',
  },

  about: {
    cardTitle: '博主介绍',
    regNumber: 'chakra-2026',
    matrixTitle: '核心技术栈介绍',
    systemAssurance: 'Powered by ChakraCore 模块化单体底座',
    skills: [
      {
        element: '火遁 · 核心架构',
        value: '.NET 10 / C#',
        iconName: 'Flame',
        color: 'text-amber-500',
        bg: 'bg-amber-500/10',
        desc: 'ChakraCore 模块化单体 + CQRS / MediatR 架构',
      },
      {
        element: '水遁 · 前端架构',
        value: 'Next.js 15 & React 19',
        iconName: 'Waves',
        color: 'text-sky-500',
        bg: 'bg-sky-500/10',
        desc: 'App Router 流式渲染 + 响应式现代界面交互',
      },
      {
        element: '雷遁 · 部署方式',
        value: 'Docker Compose',
        iconName: 'Zap',
        color: 'text-cyan-500',
        bg: 'bg-cyan-500/10',
        desc: '全栈容器化部署，按需水平扩展',
      },
      {
        element: '土遁 · 存储方式',
        value: 'PostgreSQL 17',
        iconName: 'Mountain',
        color: 'text-yellow-600',
        bg: 'bg-yellow-600/10',
        desc: 'Schema 隔离存储 + 自增主键与外部 UUIDv7',
      },
      {
        element: '风遁 · 通信协议',
        value: 'HTTP & JSON API',
        iconName: 'Wind',
        color: 'text-emerald-500',
        bg: 'bg-emerald-500/10',
        desc: '统一 ApiResult 信封与 UTC ISO-8601 时间契约',
      },
      {
        element: '阴阳遁 · 工程治理',
        value: 'DbUp & NetArchTest',
        iconName: 'Sparkles',
        color: 'text-purple-500',
        bg: 'bg-purple-500/10',
        desc: '显式 SQL 迁移与自动化架构依赖守卫',
      },
    ] as SkillMatrixItem[],
  },

  startupLoader: {
    title: 'CONNECTING...',
    subtitle: '加载中..',
    icon: '/images/naruto/akatsuki-avatar.webp',
  },

  character: {
    light: {
      name: '漩涡鸣人',
      status: '鸣人 · 九尾仙术查克拉就绪',
      activeStatus: '螺旋查克拉 · 暴风凝聚',
      actionPrompt: '点击掌心释放螺旋丸',
      src: '/images/naruto/naruto.webp',
    },
    dark: {
      name: '宇智波佐助',
      status: '佐助 · 须佐千鸟雷遁就绪',
      activeStatus: '雷遁千鸟 · 电光激荡',
      actionPrompt: '点击掌心释放千鸟',
      src: '/images/naruto/sasuke.webp',
    },
  },

  notFound: {
    badge: 'STATUS: 404',
    title: '页面未找到',
    quote: '抱歉，我在人生的道路上迷失了方向…… —— 旗木卡卡西',
    description: '在这条未知的道路上迷路了。或许前方并没有隐藏的秘卷，不如瞬身返回木叶村吧！',
    backHomeText: '返回首页',
    viewArticlesText: '浏览全部文章',
    image: '/images/naruto/kakashi-lost.webp',
    imageAlt: '旗木卡卡西 · 迷失方向',
  },

  backToTop: {
    icon: '/images/naruto/hiraishin-kunai.webp',
    iconAlt: '波风水门特制三叉苦无',
    runeText: '飞雷神✦',
    title: '飞雷神 · 瞬身回到顶部',
  },

  socials: {
    github: 'https://github.com/dvvb258/ChakraBlog',
    email: '',
  },
}

export type SiteConfig = typeof siteConfig
export const defaultSiteConfig = siteConfig
