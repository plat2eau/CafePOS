'use client'

import { useState } from 'react'
import { Pencil } from 'lucide-react'
import type { AdminMenuCategory, AdminMenuItem } from '@cafepos/backend-contract'
import { Input } from '@/components/ui/input'
import {
  ImagePickerDialog,
  ImagePreview
} from '@/features/cafe-settings/ImagePickerDialog'
import { ManagementFormField } from '@/features/management-ui'
import { getMenuItemFormSortOrder, toRupees } from '@/features/menu-management/helpers'

type MenuItemFieldsProps = {
  cafeId: string
  categories: AdminMenuCategory[]
  item?: AdminMenuItem
  items: AdminMenuItem[]
}

function CategorySelect({
  categories,
  id,
  defaultValue,
  onChange
}: {
  categories: AdminMenuCategory[]
  id: string
  defaultValue?: string
  onChange: (value: string) => void
}) {
  return (
    <select
      id={id}
      className="min-h-10 rounded-md border border-input bg-background px-3 text-sm"
      name="categoryId"
      defaultValue={defaultValue}
      onChange={(event) => onChange(event.target.value)}
      aria-label="Category"
      required
    >
      <option value="">Choose category</option>
      {categories.map((category) => (
        <option key={category.id} value={category.id}>
          {category.name}
        </option>
      ))}
    </select>
  )
}

function getImageFallback(itemName: string | undefined) {
  return itemName?.trim().slice(0, 1).toUpperCase() || 'I'
}

export function MenuItemFields({
  cafeId,
  categories,
  item,
  items
}: MenuItemFieldsProps) {
  const [categoryId, setCategoryId] = useState(item?.categoryId ?? '')
  const sortOrder = getMenuItemFormSortOrder(items, categoryId, item)
  const [imageUrl, setImageUrl] = useState(item?.imageUrl ?? '')
  const [localPreviewUrl, setLocalPreviewUrl] = useState<string | null>(null)
  const [isImagePickerOpen, setIsImagePickerOpen] = useState(false)
  const previewUrl = localPreviewUrl ?? (imageUrl.trim() || null)

  return (
    <>
      <ManagementFormField
        htmlFor="item-category"
        label="Category"
        description="Group this item under an active menu category."
      >
        <CategorySelect id="item-category" categories={categories} defaultValue={item?.categoryId} onChange={setCategoryId} />
      </ManagementFormField>
      <ManagementFormField htmlFor="item-name" label="Item name" description="Name shown to staff and guests.">
        <Input id="item-name" name="name" defaultValue={item?.name ?? ''} placeholder="Item name" required />
      </ManagementFormField>
      <ManagementFormField htmlFor="item-diet-type" label="Diet mark" description="Show the veg, egg, or non-veg mark on guest menus.">
        <select
          id="item-diet-type"
          className="min-h-10 rounded-md border border-input bg-background px-3 text-sm"
          name="dietType"
          defaultValue={item?.dietType ?? ''}
          aria-label="Diet mark"
        >
          <option value="">No mark</option>
          <option value="veg">Veg</option>
          <option value="egg">Egg</option>
          <option value="non-veg">Non veg</option>
        </select>
      </ManagementFormField>
      <ManagementFormField htmlFor="item-price" label="Base price" description="Default selling price in rupees.">
        <Input id="item-price" name="price" type="number" min={0} step="0.01" defaultValue={toRupees(item?.priceCents ?? 0)} placeholder="Base price" required />
      </ManagementFormField>
      <ManagementFormField htmlFor="item-half-price" label="Half price" description="Optional smaller portion price.">
        <Input id="item-half-price" name="halfPrice" type="number" min={0} step="0.01" defaultValue={toRupees(item?.halfPriceCents ?? null)} placeholder="Half price" />
      </ManagementFormField>
      <ManagementFormField htmlFor="item-full-price" label="Full price" description="Optional larger portion price.">
        <Input id="item-full-price" name="fullPrice" type="number" min={0} step="0.01" defaultValue={toRupees(item?.fullPriceCents ?? null)} placeholder="Full price" />
      </ManagementFormField>
      <input type="hidden" name="sortOrder" value={sortOrder} />
      <ManagementFormField htmlFor="item-description" label="Description" description="Optional note shown with the item.">
        <Input id="item-description" name="description" defaultValue={item?.description ?? ''} placeholder="Description" />
      </ManagementFormField>
      <ManagementFormField label="Item image" description="Image shown on the guest menu.">
        <input type="hidden" name="imageUrl" value={imageUrl} />
        <div className="relative">
          <ImagePreview
            alt={`${item?.name ?? 'Menu item'} image preview`}
            fallback={getImageFallback(item?.name)}
            url={previewUrl}
          />
          <button
            type="button"
            className="absolute inset-0 z-10 flex items-center justify-center rounded-md bg-background/35 text-sm font-semibold text-foreground backdrop-blur-[2px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            onClick={(event) => {
              event.preventDefault()
              setIsImagePickerOpen(true)
            }}
          >
            <span className="inline-flex items-center gap-2 rounded-md bg-background/95 px-3 py-2 text-foreground shadow-md">
              <Pencil className="size-4" aria-hidden="true" />
              Edit
            </span>
          </button>
        </div>
        <ImagePickerDialog
          context={{
            cafeId,
            menuItemId: item?.id,
            purpose: 'menu-item-image'
          }}
          description="Choose the item image from an image URL or local image."
          imageAlt={`${item?.name ?? 'Menu item'} image preview`}
          initialUrl={imageUrl || null}
          open={isImagePickerOpen}
          title="Edit item image"
          onOpenChange={setIsImagePickerOpen}
          onRemove={() => {
            setImageUrl('')
            setLocalPreviewUrl(null)
          }}
          onSave={({ previewUrl: nextPreviewUrl, url }) => {
            setImageUrl(url)
            setLocalPreviewUrl(nextPreviewUrl)
          }}
          removeLabel="Remove item image"
        />
      </ManagementFormField>
      <ManagementFormField htmlFor="item-available" label="Availability" description="Show this item in ordering menus.">
        <label className="flex min-h-10 items-center gap-2 text-sm font-semibold">
          <input id="item-available" name="isAvailable" type="checkbox" defaultChecked={item?.isAvailable ?? true} />
          Available
        </label>
      </ManagementFormField>
    </>
  )
}
