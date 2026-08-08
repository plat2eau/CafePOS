import type { Metadata } from 'next'
import { Figtree } from 'next/font/google'
import Script from 'next/script'
import ClientErrorMonitor from '@/components/ClientErrorMonitor'
import ThemeToggle from '@/components/ThemeToggle'
import { Toaster } from '@/components/ui/sonner'
import { defaultColorScheme, getColorSchemeBootScript } from '@/lib/color-schemes'
import { getNewRelicBrowserTimingHeader } from '@/lib/newrelic-server'
import { platformBranding } from '@/lib/platform-branding'
import { SpeedInsights } from "@vercel/speed-insights/next"
import './globals.css'

const figtree = Figtree({
  subsets: ['latin'],
  variable: '--font-figtree'
})

export const metadata: Metadata = {
  title: platformBranding.appName,
  description: platformBranding.tagline
}

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const browserTimingHeader = await getNewRelicBrowserTimingHeader()

  return (
    <html
      lang="en"
      data-color-scheme={defaultColorScheme}
      className={`${figtree.variable} ${figtree.className}`}
      suppressHydrationWarning
    >
      <body>
        {browserTimingHeader ? (
          <Script
            id="nr-browser-agent"
            strategy="beforeInteractive"
            dangerouslySetInnerHTML={{ __html: browserTimingHeader }}
          />
        ) : null}
        <script dangerouslySetInnerHTML={{ __html: getColorSchemeBootScript() }} />
        <ThemeToggle />
        <ClientErrorMonitor />
        {children}
        <Toaster />
      </body>
      <SpeedInsights />
    </html>
  )
}
