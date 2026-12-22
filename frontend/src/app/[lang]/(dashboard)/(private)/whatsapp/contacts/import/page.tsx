// Component Imports
import PageHeader from '@components/dashboard/PageHeader'
import WAContactImport from '@views/whatsapp/WAContactImport'

type Props = {
  params: Promise<{ lang: string }>
}

const WhatsAppContactImportPage = async ({ params }: Props) => {
  const { lang } = await params

  return (
    <div className='flex flex-col gap-6'>
      <PageHeader
        channel='whatsapp'
        title='Import WhatsApp contacts'
        description='Add many people at once from a spreadsheet saved as CSV'
        back={{ label: 'Contacts', href: `/${lang}/whatsapp/contacts` }}
      />
      <WAContactImport />
    </div>
  )
}

export default WhatsAppContactImportPage
