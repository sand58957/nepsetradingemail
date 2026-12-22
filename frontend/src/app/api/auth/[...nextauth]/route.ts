// Next Imports
import type { NextRequest } from 'next/server'

// Third-party Imports
import NextAuth from 'next-auth'

// Lib Imports
import { authOptions } from '@/libs/auth'

/*
 * As we do not have backend server, the refresh token feature has not been incorporated into the template.
 * Please refer https://next-auth.js.org/tutorials/refresh-token-rotation link for a reference.
 */

type Context = { params: Promise<{ nextauth: string[] }> }

const handler = NextAuth(authOptions)

// Every provider here is a credentials one, whose callback only takes a POST. NextAuth
// answers a GET with a 500, so crawlers following /api/auth/providers look like a crash.
const GET = async (request: NextRequest, context: Context) => {
  const { nextauth } = await context.params

  if (nextauth[0] === 'callback') {
    return Response.json({ message: 'Method not allowed' }, { status: 405, headers: { Allow: 'POST' } })
  }

  return handler(request, context)
}

export { GET, handler as POST }
