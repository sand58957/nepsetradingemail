// Third-party Imports
import { getServerSession } from 'next-auth'

// Util Imports
import { authOptions } from '@/libs/auth'
import { isAdmin } from './roles'

/**
 * Admins work with the shared Listmonk campaigns, templates and files. Customers have their own,
 * on pages of their own. Decided on the server, so nobody sees the wrong page for a moment.
 */
export const worksWithSharedEmail = async () => isAdmin((await getServerSession(authOptions))?.role ?? '')
