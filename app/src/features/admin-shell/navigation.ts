export type AdminShellRole = 'owner' | 'admin' | 'staff' | string

export type AdminShellNavItem = {
  href: string
  label: string
  roles: AdminShellRole[]
}

export type AdminShellNavGroup = {
  label: string
  items: AdminShellNavItem[]
}

const dailyRoles = ['owner', 'admin', 'staff']
const managementRoles = ['owner', 'admin']
const ownerRoles = ['owner']

export const adminShellNavGroups: AdminShellNavGroup[] = [
  {
    label: 'Daily operations',
    items: [
      {
        href: '/admin/orders',
        label: 'Orders',
        roles: dailyRoles
      },
      {
        href: '/admin/tables',
        label: 'Sessions',
        roles: dailyRoles
      },
      {
        href: '/admin/tabs',
        label: 'Tabs',
        roles: dailyRoles
      }
    ]
  },
  {
    label: 'Management',
    items: [
      {
        href: '/admin/menu/categories',
        label: 'Categories',
        roles: managementRoles
      },
      {
        href: '/admin/menu/items',
        label: 'Items',
        roles: managementRoles
      },
      {
        href: '/admin/menu/tables',
        label: 'Tables',
        roles: managementRoles
      },
      {
        href: '/admin/purchases',
        label: 'Purchases',
        roles: managementRoles
      },
      {
        href: '/admin/dashboard',
        label: 'Reports',
        roles: managementRoles
      }
    ]
  },
  {
    label: 'Business',
    items: [
      {
        href: '/admin/owner/account',
        label: 'Settings',
        roles: ownerRoles
      },
      {
        href: '/admin/owner/activity',
        label: 'Activity',
        roles: ownerRoles
      },
      {
        href: '/admin/staff',
        label: 'Staff',
        roles: ownerRoles
      }
    ]
  }
]

export function canSeeAdminShellItem(role: AdminShellRole, item: AdminShellNavItem) {
  return item.roles.includes(role)
}
