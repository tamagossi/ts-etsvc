import { AppError, notFound } from '../../../shared/errors/app-error.js'
import type { Account, AccountType } from '../model/account.model.js'
import type {
  AccountPatch,
  AccountsRepository,
} from './interfaces/accounts-repository.interface.js'

// Minor-unit exponent per currency. Adding a currency is adding a row here.
// IDR has no minor units in practice, so 0 means the balance is whole rupiah.
export const currencyExponents: Record<string, number> = {
  BHD: 3,
  EUR: 2,
  IDR: 0,
  JOD: 3,
  JPY: 0,
  KRW: 0,
  KWD: 3,
  OMR: 3,
  SGD: 2,
  USD: 2,
}

// Only these types may hold a negative balance. Enforced by the DB CHECK too.
const negativeAllowedTypes: AccountType[] = ['credit_card', 'loan']

export interface CreateAccountInput {
  currency?: string
  name: string
  openingBalance?: number
  type: AccountType
}

export interface ListAccountsInput {
  limit: number
  offset: number
}

export interface AccountsUsecaseDeps {
  ownerId: number
  repository: AccountsRepository
}

export const createAccountsUsecase = ({ ownerId, repository }: AccountsUsecaseDeps) => {
  const getOrThrow = async (id: number): Promise<Account> => {
    const account = await repository.findActive(ownerId, id)
    if (!account) throw notFound('Account not found.')

    return account
  }

  return {
    create: async (input: CreateAccountInput): Promise<Account> => {
      const currency = input.currency ?? 'IDR'
      const currencyExponent = currencyExponents[currency]
      if (currencyExponent === undefined) {
        throw new AppError(422, 'unsupported_currency', `Currency ${currency} is not supported.`)
      }

      const balance = input.openingBalance ?? 0
      if (balance < 0 && !negativeAllowedTypes.includes(input.type)) {
        throw new AppError(
          422,
          'invariant_violated',
          'Only credit cards and loans can start below zero.',
        )
      }

      return repository.insert({
        balance,
        currency,
        currencyExponent,
        name: input.name.trim(),
        type: input.type,
        userId: ownerId,
      })
    },

    get: getOrThrow,

    list: async ({
      limit,
      offset,
    }: ListAccountsInput): Promise<{ rows: Account[]; total: number }> =>
      repository.listActive(ownerId, { limit, offset }),

    remove: async (id: number): Promise<void> => {
      const outcome = await repository.softDelete(ownerId, id)
      if (outcome === 'not_found') throw notFound('Account not found.')
      if (outcome === 'not_empty') {
        throw new AppError(
          409,
          'account_not_empty',
          'An account with a non-zero balance cannot be deleted.',
        )
      }
    },

    update: async (id: number, patch: AccountPatch): Promise<Account> => {
      // Unknown fields (such as balance) are dropped before this point, so an empty patch can still arrive.
      const changes = {
        ...(patch.name !== undefined ? { name: patch.name.trim() } : {}),
        ...(patch.type !== undefined ? { type: patch.type } : {}),
      }
      if (Object.keys(changes).length === 0) {
        throw new AppError(400, 'validation_failed', 'Send at least one of name or type.')
      }

      await getOrThrow(id)
      const updated = await repository.updateActive(ownerId, id, changes)
      // The row can disappear between the read and the update (soft delete elsewhere). Treat as missing.
      if (!updated) throw notFound('Account not found.')

      return updated
    },
  }
}

export type AccountsUsecase = ReturnType<typeof createAccountsUsecase>
