// Component Imports
import PageHeader from '@components/dashboard/PageHeader'
import SubscriberImport from '@views/email/subscribers/SubscriberImport'

type Props = {
  params: Promise<{ lang: string }>
}

const SubscriberImportPage = async ({ params }: Props) => {
  const { lang } = await params

  return (
    <div className='flex flex-col gap-6'>
      <PageHeader
        channel='email'
        title='Import subscribers'
        description='Add many people at once'
        back={{ label: 'Subscribers', href: `/${lang}/subscribers/list` }}
      />
      <SubscriberImport />
    </div>
  )
}

export default SubscriberImportPage
