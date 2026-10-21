export function MenuDietIndicator({ kind }: { kind: 'veg' | 'egg' | 'non-veg' | null }) {
  if (!kind) return null
  const label = kind === 'veg' ? 'Veg' : kind === 'egg' ? 'Egg' : 'Non veg'
  const color = kind === 'veg' ? 'text-[#2f8f4e]' : kind === 'egg' ? 'text-[#b7791f]' : 'text-[#9f3e2d]'
  return <span className={`relative size-3.5 shrink-0 rounded-[3px] border border-current after:absolute after:inset-[2.5px] after:rounded-full after:bg-current ${color}`} aria-label={label} title={label} />
}
