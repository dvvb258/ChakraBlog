import React from 'react'
import type { Metadata, Viewport } from 'next'
import './globals.css'
import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'
import WebFontLoader from '@/components/layout/WebFontLoader'
import RouteLoadingIndicator from '@/components/loading/RouteLoadingIndicator'
import SiteTracker from '@/components/analytics/SiteTracker'
import BackToTop from '@/components/ui/BackToTop'
import { ThemeProvider } from '@/components/theme/ThemeProvider'
import { buildSiteAlternates, getSiteConfig } from '@/lib/site-config'

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f6f4f0' },
    { media: '(prefers-color-scheme: dark)', color: '#181b21' },
  ],
}

/**
 * 站点元数据：从后端「站点设置」读取，后台修改后 60 秒内生效，无需重新打包
 */
export async function generateMetadata(): Promise<Metadata> {
  const config = await getSiteConfig()

  return {
    title: {
      default: config.title,
      template: `%s · ${config.siteName}`,
    },
    description: config.description,
    keywords: config.keywords,
    authors: [{ name: config.name }],
    creator: config.name,
    metadataBase: new URL(config.url),
    alternates: buildSiteAlternates(config),
    openGraph: {
      type: 'website',
      locale: 'zh_CN',
      siteName: config.siteName,
      title: config.title,
      description: config.description,
    },
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        'max-video-preview': -1,
        'max-image-preview': 'large',
        'max-snippet': -1,
      },
    },
    icons: {
      icon: [
        { url: config.favicon, type: 'image/svg+xml' },
      ],
      apple: config.avatar,
    },
  }
}

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="zh-CN" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://cdn.jsdelivr.net" crossOrigin="anonymous" />
      </head>
      <body className="flex flex-col min-h-screen transition-colors duration-300">
        <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false}>
          <WebFontLoader />
          <RouteLoadingIndicator />
          <SiteTracker />

          <Navbar />
          <main className="flex-grow">
            {children}
          </main>
          <Footer />
          <BackToTop />
        </ThemeProvider>
      </body>
    </html>
  )
}
