import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'

import type { AccountsUsecase } from '../usecase/accounts.usecase.js'
import { accountSchemas, toAccountResponse } from '../utils/account.dto.js'

interface AccountsRoutesOptions {
  accountsUsecase: AccountsUsecase
}

interface CreateBody {
  currency?: string
  name: string
  opening_balance?: number
  type: Parameters<AccountsUsecase['create']>[0]['type']
}

interface PatchBody {
  name?: string
  type?: Parameters<AccountsUsecase['create']>[0]['type']
}

export const accountsRoutes = async (
  app: FastifyInstance,
  options: AccountsRoutesOptions,
): Promise<void> => {
  const { accountsUsecase } = options

  app.post<{ Body: CreateBody }>(
    '/accounts',
    { schema: accountSchemas.create },
    createAccountHandler(accountsUsecase),
  )

  app.get<{ Querystring: { limit: number; offset: number } }>(
    '/accounts',
    { schema: accountSchemas.list },
    listAccountsHandler(accountsUsecase),
  )

  app.get<{ Params: { id: number } }>(
    '/accounts/:id',
    { schema: accountSchemas.get },
    getAccountHandler(accountsUsecase),
  )

  app.patch<{ Body: PatchBody; Params: { id: number } }>(
    '/accounts/:id',
    { schema: accountSchemas.update },
    updateAccountHandler(accountsUsecase),
  )

  app.delete<{ Params: { id: number } }>(
    '/accounts/:id',
    { schema: accountSchemas.remove },
    removeAccountHandler(accountsUsecase),
  )
}

const createAccountHandler =
  (accountsUsecase: AccountsUsecase) =>
  async (request: FastifyRequest<{ Body: CreateBody }>, reply: FastifyReply) => {
    const account = await accountsUsecase.create({
      ...(request.body.currency !== undefined ? { currency: request.body.currency } : {}),
      name: request.body.name,
      ...(request.body.opening_balance !== undefined
        ? { openingBalance: request.body.opening_balance }
        : {}),
      type: request.body.type,
    })

    return reply.code(201).send(toAccountResponse(account))
  }

const listAccountsHandler =
  (accountsUsecase: AccountsUsecase) =>
  async (request: FastifyRequest<{ Querystring: { limit: number; offset: number } }>) => {
    const { limit, offset } = request.query
    const { rows, total } = await accountsUsecase.list({ limit, offset })

    return {
      data: rows.map(toAccountResponse),
      metadata: { limit, offset, total_data: total },
    }
  }

const getAccountHandler =
  (accountsUsecase: AccountsUsecase) =>
  async (request: FastifyRequest<{ Params: { id: number } }>) =>
    toAccountResponse(await accountsUsecase.get(request.params.id))

const updateAccountHandler =
  (accountsUsecase: AccountsUsecase) =>
  async (request: FastifyRequest<{ Body: PatchBody; Params: { id: number } }>) => {
    const account = await accountsUsecase.update(request.params.id, request.body)

    return toAccountResponse(account)
  }

const removeAccountHandler =
  (accountsUsecase: AccountsUsecase) =>
  async (request: FastifyRequest<{ Params: { id: number } }>, reply: FastifyReply) => {
    await accountsUsecase.remove(request.params.id)

    return reply.code(204).send()
  }
