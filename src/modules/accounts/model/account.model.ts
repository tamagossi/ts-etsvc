export const accountTypes = ['cash', 'bank', 'ewallet', 'credit_card', 'loan'] as const
export type AccountType = (typeof accountTypes)[number]

export interface Account {
  balance: number
  createdAt: Date
  currency: string
  currencyExponent: number
  id: number
  name: string
  type: AccountType
  updatedAt: Date
}
