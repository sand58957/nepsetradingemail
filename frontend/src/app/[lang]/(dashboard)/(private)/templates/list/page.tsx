// Component Imports
import OwnTemplates from '@views/email/templates/OwnTemplates'
import TemplateGrid from '@views/email/templates/TemplateGrid'

// Util Imports
import { worksWithSharedEmail } from '@/utils/sharedEmail'

const TemplateListPage = async () => {
  return (await worksWithSharedEmail()) ? <TemplateGrid /> : <OwnTemplates />
}

export default TemplateListPage
