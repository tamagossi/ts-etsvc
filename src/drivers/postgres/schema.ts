import type { ColumnType, Generated } from 'kysely'

// Table types for Kysely. Add one entry per table in the same change as its migration.
export type AccountType = 'bank' | 'cash' | 'credit_card' | 'ewallet' | 'loan'
export type CategoryKind = 'expense' | 'income'

export interface UsersTable {
  created_at: Generated<Date>
  id: Generated<number>
}

export interface AccountsTable {
  balance: Generated<number>
  created_at: Generated<Date>
  currency: Generated<string>
  currency_exponent: number
  deleted_at: ColumnType<Date | null, Date | null | undefined, Date | null>
  id: Generated<number>
  name: string
  type: AccountType
  updated_at: Generated<Date>
  user_id: number
}

export interface CategoriesTable {
  created_at: Generated<Date>
  deleted_at: ColumnType<Date | null, Date | null | undefined, Date | null>
  id: Generated<number>
  kind: CategoryKind
  name: string
  updated_at: Generated<Date>
  user_id: number
}

export interface Database {
  accounts: AccountsTable
  categories: CategoriesTable
  users: UsersTable
}
