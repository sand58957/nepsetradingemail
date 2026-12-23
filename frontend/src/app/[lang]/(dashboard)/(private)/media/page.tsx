// Component Imports
import FileManagerPage from '@views/email/media/FileManagerPage'
import OwnPictures from '@views/email/media/OwnPictures'

// Util Imports
import { worksWithSharedEmail } from '@/utils/sharedEmail'

const MediaPage = async () => {
  return (await worksWithSharedEmail()) ? <FileManagerPage /> : <OwnPictures />
}

export default MediaPage
