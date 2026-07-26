// Prisma client — import and use once migration is run:
//   import { PrismaClient } from '@prisma/client'
//   export const prisma = new PrismaClient()
//
// Until then, this stub prevents import errors without pulling in @prisma/client.

export const prisma = new Proxy(
  {},
  {
    get: () => () => Promise.resolve(null),
  }
) as any;
