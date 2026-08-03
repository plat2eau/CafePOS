import { MetadataRoute } from 'next'
import { platformBranding } from '@/lib/platform-branding'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: platformBranding.adminAppName,
    short_name: platformBranding.appName,
    description: platformBranding.adminDescription,
    start_url: "/admin/login",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#000000",
    icons: [
      {
        src: platformBranding.logoDarkPath,
        sizes: "192x192",
        type: "image/svg+xml",
      },
    ],
  }
}
