import './admin.css'
import '@/features/admin-shell/admin-shell.css'

export const dynamic = 'force-dynamic'

export default async function AdminLayout({
  children
}: Readonly<{ children: React.ReactNode }>) {
  return children
}
