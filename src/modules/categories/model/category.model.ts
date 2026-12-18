export const categoryKinds = ['income', 'expense'] as const
export type CategoryKind = (typeof categoryKinds)[number]

export interface Category {
  createdAt: Date
  id: number
  kind: CategoryKind
  name: string
  updatedAt: Date
}
