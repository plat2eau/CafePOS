import type { Metadata } from 'next'
import { Figtree } from 'next/font/google'
import ClientErrorMonitor from '@/components/ClientErrorMonitor'
import ThemeToggle from '@/components/ThemeToggle'
import { Toaster } from '@/components/ui/sonner'
import { defaultColorScheme, getColorSchemeBootScript } from '@/lib/color-schemes'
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

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      data-color-scheme={defaultColorScheme}
      className={`${figtree.variable} ${figtree.className}`}
      suppressHydrationWarning
    >
      <body>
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
