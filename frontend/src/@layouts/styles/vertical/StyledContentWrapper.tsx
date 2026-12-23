'use client'

// Third-party Imports
import styled from '@emotion/styled'

// Util Imports
import { commonLayoutClasses, verticalLayoutClasses } from '@layouts/utils/layoutClasses'

const StyledContentWrapper = styled.div`
  &:has(.${verticalLayoutClasses.content}>.${commonLayoutClasses.contentHeightFixed}) {
    max-block-size: 100dvh;
  }

  /* Room to scroll past the bar at the bottom of a phone */
  @media (max-width: 599px) {
    padding-block-end: calc(5.5rem + env(safe-area-inset-bottom, 0px));
  }
`

export default StyledContentWrapper
