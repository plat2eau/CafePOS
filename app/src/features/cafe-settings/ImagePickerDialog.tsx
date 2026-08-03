'use client'

import { useEffect, useRef, useState } from 'react'
import { ImageUp, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  mediaManager,
  type MediaContext
} from '@/lib/media/media-manager'

type SourceMode = 'url' | 'upload'

type ImagePickerDialogProps = {
  context: MediaContext
  description: string
  imageAlt: string
  initialUrl: string | null
  open: boolean
  title: string
  onOpenChange: (open: boolean) => void
  onRemove?: () => void
  onSave: (result: { previewUrl: string | null; url: string }) => void
  removeLabel?: string
}

export function ImagePreview({
  alt,
  fallback,
  url
}: {
  alt: string
  fallback: string
  url: string | null
}) {
  const [hasError, setHasError] = useState(false)

  useEffect(() => {
    setHasError(false)
  }, [url])

  return (
    <div className="flex min-h-28 w-full items-center justify-center rounded-md border border-border bg-[var(--card-bg)] p-3">
      {url && !hasError ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={url}
          alt={alt}
          className="max-h-24 max-w-full object-contain"
          onError={() => setHasError(true)}
        />
      ) : (
        <div className="grid size-16 place-items-center rounded-md border border-dashed border-border text-2xl font-semibold text-muted-foreground">
          {fallback}
        </div>
      )}
    </div>
  )
}

export function ImagePickerDialog({
  context,
  description,
  imageAlt,
  initialUrl,
  open,
  title,
  onOpenChange,
  onRemove,
  onSave,
  removeLabel = 'Remove image'
}: ImagePickerDialogProps) {
  const [mode, setMode] = useState<SourceMode>('url')
  const [urlInput, setUrlInput] = useState('')
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [localPreviewUrl, setLocalPreviewUrl] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const lastObjectUrlRef = useRef<string | null>(null)
  const previewUrl = mode === 'upload' ? localPreviewUrl : urlInput.trim() || null

  useEffect(() => {
    if (!open) {
      return
    }

    setMode('url')
    setUrlInput(initialUrl ?? '')
    setSelectedFile(null)
    setLocalPreviewUrl(null)
    setError(null)
    clearLocalPreview()
  }, [initialUrl, open])

  useEffect(() => () => {
    clearLocalPreview()
  }, [])

  function clearLocalPreview() {
    if (lastObjectUrlRef.current) {
      URL.revokeObjectURL(lastObjectUrlRef.current)
      lastObjectUrlRef.current = null
    }
  }

  function handleFileChange(file: File | null) {
    clearLocalPreview()
    setSelectedFile(file)
    setError(null)

    if (file) {
      const objectUrl = URL.createObjectURL(file)

      lastObjectUrlRef.current = objectUrl
      setLocalPreviewUrl(objectUrl)
    } else {
      setLocalPreviewUrl(null)
    }
  }

  async function saveImage() {
    setError(null)
    setIsSaving(true)

    try {
      if (mode === 'upload' && !selectedFile) {
        throw new Error('Choose an image file.')
      }

      const result =
        mode === 'upload'
          ? await mediaManager.saveFromFile({
              context,
              file: selectedFile!
            })
          : await mediaManager.saveFromUrl({
              context,
              url: urlInput
            })

      onSave({
        previewUrl: localPreviewUrl,
        url: result.url
      })
      lastObjectUrlRef.current = null
      onOpenChange(false)
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Image could not be saved.')
    } finally {
      setIsSaving(false)
    }
  }

  function removeImage() {
    onRemove?.()
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <div
          className="relative grid grid-cols-2 gap-[3px] rounded-full border border-border bg-[var(--panel)] p-[3px]"
          role="radiogroup"
          aria-label="Logo image source"
        >
          <span
            aria-hidden="true"
            className={`absolute inset-y-[3px] left-[3px] z-0 w-[calc(50%-4.5px)] rounded-full bg-primary shadow-[0_6px_14px_rgb(var(--accent-rgb)/0.22)] transition-transform duration-200 ${
              mode === 'upload' ? 'translate-x-[calc(100%+3px)]' : 'translate-x-0'
            }`}
          />
          <button
            type="button"
            role="radio"
            aria-checked={mode === 'url'}
            className={`relative z-10 min-h-9 min-w-0 rounded-full border-0 bg-transparent px-3 text-sm font-bold transition-colors hover:bg-[rgb(var(--accent-rgb)/0.07)] hover:text-foreground ${
              mode === 'url' ? 'text-primary-foreground' : 'text-muted-foreground'
            }`}
            onClick={() => {
              setMode('url')
              setError(null)
            }}
          >
            Image URL
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={mode === 'upload'}
            className={`relative z-10 min-h-9 min-w-0 rounded-full border-0 bg-transparent px-3 text-sm font-bold transition-colors hover:bg-[rgb(var(--accent-rgb)/0.07)] hover:text-foreground ${
              mode === 'upload' ? 'text-primary-foreground' : 'text-muted-foreground'
            }`}
            onClick={() => {
              setMode('upload')
              setError(null)
            }}
          >
            Upload
          </button>
        </div>
        {mode === 'url' ? (
          <div className="flex flex-col gap-3">
            <Label htmlFor="image-url-input">Image URL</Label>
            <Input
              id="image-url-input"
              value={urlInput}
              placeholder="https://example.com/logo.png"
              onChange={(event) => {
                setUrlInput(event.target.value)
                setError(null)
              }}
            />
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <Label htmlFor="image-upload-input">Image file</Label>
            <Input
              id="image-upload-input"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(event) => handleFileChange(event.target.files?.[0] ?? null)}
            />
          </div>
        )}
        <ImagePreview alt={imageAlt} fallback="I" url={previewUrl} />
        {error ? <p className="text-sm text-destructive">{error}</p> : null}
        <DialogFooter>
          {onRemove ? (
            <Button
              type="button"
              variant="outline"
              className="border-destructive/35 text-destructive hover:border-destructive/60 hover:bg-destructive/10 hover:text-destructive"
              disabled={isSaving}
              onClick={removeImage}
            >
              <Trash2 className="size-4" aria-hidden="true" />
              {removeLabel}
            </Button>
          ) : null}
          <Button
            type="button"
            variant="outline"
            disabled={isSaving}
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            type="button"
            disabled={isSaving || (mode === 'upload' && !selectedFile)}
            onClick={saveImage}
          >
            <ImageUp className="size-4" aria-hidden="true" />
            {isSaving ? 'Saving...' : 'Save image'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
