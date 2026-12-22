// Component Imports
import PageHeader from '@components/dashboard/PageHeader'
import AdminCreditManager from '@views/admin/AdminCreditManager'

const AdminCreditsPage = () => {
  return (
    <div className='flex flex-col gap-6'>
      <PageHeader title='API credits' description='What each account has left, and what it has used' />
      <AdminCreditManager />
    </div>
  )
}

export default AdminCreditsPage
