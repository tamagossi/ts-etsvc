import type { Account, AccountType } from '../../model/account.model.js'

export interface NewAccount {
  balance: number
  currency: string
  currencyExponent: number
  name: string
  type: AccountType
  userId: number
}

export interface AccountPatch {
  name?: string
  type?: AccountType
}

export type DeleteOutcome = 'deleted' | 'not_empty' | 'not_found'

export interface AccountsRepository {
  findActive(userId: number, id: number): Promise<Account | undefined>
  insert(input: NewAccount): Promise<Account>
  listActive(
    userId: number,
    page: { limit: number; offset: number },
  ): Promise<{ rows: Account[]; total: number }>
  softDelete(userId: number, id: number): Promise<DeleteOutcome>
  updateActive(userId: number, id: number, patch: AccountPatch): Promise<Account | undefined>
}
