// Component Imports
import OwnTemplates from '@views/email/templates/OwnTemplates'
import TemplateEditor from '@views/email/templates/TemplateEditor'

// Util Imports
import { worksWithSharedEmail } from '@/utils/sharedEmail'

const TemplateEditorPage = async (props: { params: Promise<{ id: string }> }) => {
  const { id } = await props.params

  return (await worksWithSharedEmail()) ? <TemplateEditor id={id} /> : <OwnTemplates />
}

export default TemplateEditorPage
