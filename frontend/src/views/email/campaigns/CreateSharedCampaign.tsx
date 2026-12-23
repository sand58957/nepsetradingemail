'use client'

import { useSearchParams } from 'next/navigation'

import CreateCampaign from './CreateCampaign'
import ChooseCampaignType from './ChooseCampaignType'
import TemplateGallery from './TemplateGallery'
import DragDropEmailEditor from './DragDropEmailEditor'

/** The steps an admin takes to a new campaign */
const CreateSharedCampaign = () => {
  const searchParams = useSearchParams()
  const type = searchParams.get('type')
  const template = searchParams.get('template')
  const editor = searchParams.get('editor')

  // Step 1: No type → Choose campaign type
  if (!type) {
    return <ChooseCampaignType />
  }

  // Step 2: Type selected but no template → Show template gallery
  if (!template) {
    return <TemplateGallery campaignType={type} />
  }

  // Step 3: "Start from scratch" opens drag-and-drop editor (unless returning from editor)
  if (template === 'scratch' && editor !== 'done') {
    return <DragDropEmailEditor campaignType={type} />
  }

  // Step 4: Template selected or editor done → Show campaign creation form
  return <CreateCampaign />
}

export default CreateSharedCampaign
