// Component Imports
import MessagePage from '@components/layout/shared/MessagePage'

const NotAuthorized = () => (
  <MessagePage
    code='Error 401'
    title='You don’t have access to this page'
    description='Your account can’t open it. If you think it should, ask the person who manages your account.'
  />
)

export default NotAuthorized
