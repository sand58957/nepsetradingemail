// Third-party Imports
import { useSession } from 'next-auth/react'

// Util Imports
import { isAdmin } from '@/utils/roles'

/**
 * Whether the person works with the email lists and subscribers of their own account.
 * Admins work with the shared Listmonk lists instead, which have more settings.
 */
const useOwnEmailBook = () => {
  const { data } = useSession()

  return !isAdmin(data?.role ?? '')
}

export default useOwnEmailBook
