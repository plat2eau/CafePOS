export type MenuCategoryFormState = {
  fieldErrors?: Record<string, string>
  message: string | null
  ok: boolean
}

export const initialMenuCategoryFormState: MenuCategoryFormState = {
  fieldErrors: {},
  message: null,
  ok: false
}

export type MenuItemFormState = MenuCategoryFormState

export const initialMenuItemFormState = initialMenuCategoryFormState
