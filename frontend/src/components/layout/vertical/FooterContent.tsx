'use client'

// Next Imports
import Link from 'next/link'

// Third-party Imports
import classnames from 'classnames'

// Util Imports
import { verticalLayoutClasses } from '@layouts/utils/layoutClasses'

const FooterContent = () => {
  return (
    <div
      className={classnames(
        verticalLayoutClasses.footerContent,
        'flex items-center justify-center sm:justify-between flex-wrap gap-4'
      )}
    >
      <p>
        <span className='text-textSecondary'>{`\u00A9 ${new Date().getFullYear()} `}</span>
        <Link href='https://nepsetrading.com' target='_blank' className='text-primary font-medium'>
          Marketminds Investment Group Pvt Ltd
        </Link>
        <span className='text-textSecondary'>{`. All rights reserved.`}</span>
      </p>
      <div className='flex gap-4 items-center'>
        <Link href='/privacy' target='_blank' className='plb-1 text-textSecondary text-sm hover:text-primary'>
          Privacy policy
        </Link>
        <Link href='/terms' target='_blank' className='plb-1 text-textSecondary text-sm hover:text-primary'>
          Terms of service
        </Link>
      </div>
    </div>
  )
}

export default FooterContent
