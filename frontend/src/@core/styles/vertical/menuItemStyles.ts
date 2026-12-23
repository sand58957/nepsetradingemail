// MUI Imports
import type { Theme } from '@mui/material/styles'

// Type Imports
import type { MenuItemStyles } from '@menu/types'
import type { VerticalNavState } from '@menu/contexts/verticalNavContext'

// Util Imports
import { menuClasses } from '@menu/utils/menuClasses'

const menuItemStyles = (verticalNavOptions: VerticalNavState, theme: Theme): MenuItemStyles => {
  // Vars
  const { isCollapsed, isHovered, isPopoutWhenCollapsed, transitionDuration } = verticalNavOptions

  const popoutCollapsed = isPopoutWhenCollapsed && isCollapsed
  const collapsedNotHovered = isCollapsed && !isHovered

  return {
    root: ({ level }) => ({
      marginBlockStart: level === 0 ? theme.spacing(0.5) : 2,

      // The channel you are in: its name is emphasised, its pages are listed below it
      [`&.${menuClasses.subMenuRoot}.${menuClasses.open} > .${menuClasses.button}, &.${menuClasses.subMenuRoot} > .${menuClasses.button}.${menuClasses.active}`]:
        {
          backgroundColor: 'transparent !important',
          color: 'var(--mui-palette-text-primary)',
          fontWeight: 600,
          '&:hover': {
            backgroundColor: 'var(--mui-palette-action-hover) !important'
          }
        },
      [`&.${menuClasses.subMenuRoot} > .${menuClasses.button}.${menuClasses.active} .${menuClasses.icon}`]: {
        color: 'var(--mui-palette-primary-main)'
      },
      [`&.${menuClasses.disabled} > .${menuClasses.button}`]: {
        color: 'var(--mui-palette-text-disabled)',
        '& *': {
          color: 'inherit'
        }
      },

      // The page you are on
      [`&:not(.${menuClasses.subMenuRoot}) > .${menuClasses.button}.${menuClasses.active}`]: {
        backgroundColor: 'rgb(var(--mui-palette-primary-mainChannel) / 0.1)',
        color: 'var(--mui-palette-primary-main)',
        fontWeight: 600,
        [`& .${menuClasses.icon}`]: {
          color: 'inherit'
        }
      },

      // The same page on the line that ties the pages to their channel
      ...(level > 0 &&
        !popoutCollapsed && {
          [`&.${menuClasses.active}::before`]: {
            content: '""',
            position: 'absolute',
            zIndex: 1,
            insetBlock: 8,
            insetInlineStart: 22,
            inlineSize: 2,
            borderRadius: 2,
            backgroundColor: 'var(--mui-palette-primary-main)'
          }
        })
    }),
    button: ({ level, active }) => ({
      minBlockSize: level === 0 ? 42 : 36,
      paddingBlock: '6px',
      paddingInline: '10px',
      borderRadius: 'var(--mui-shape-borderRadius)',
      color: level === 0 ? 'var(--mui-palette-text-primary)' : 'var(--mui-palette-text-secondary)',
      fontSize: level === 0 ? '0.9375rem' : '0.875rem',
      fontWeight: level === 0 ? 500 : 400,
      transition: 'background-color .15s ease, color .15s ease',

      // Pages stand to the right of the line under the channel's icon
      ...(level > 0 &&
        !popoutCollapsed && {
          marginInlineStart: 34
        }),
      ...(!active && {
        '&:hover, &:focus-visible': {
          backgroundColor: 'var(--mui-palette-action-hover)',
          color: 'var(--mui-palette-text-primary)',
          [`& .${menuClasses.icon}`]: {
            color: 'var(--mui-palette-primary-main)'
          }
        }
      }),
      [theme.breakpoints.down('lg')]: {
        minBlockSize: 44
      }
    }),
    icon: ({ level }) => ({
      inlineSize: level === 0 ? '1.625rem' : '1.125rem',
      display: 'flex',
      justifyContent: 'center',
      fontSize: level === 0 ? '1.3125rem' : '1.125rem',
      marginInlineEnd: collapsedNotHovered ? 0 : theme.spacing(level === 0 ? 3 : 2.5),
      color: 'var(--mui-palette-text-secondary)',
      transition: `margin-inline-end ${transitionDuration}ms ease-in-out, color .15s ease`,
      '& > i, & > svg': {
        fontSize: 'inherit'
      }
    }),
    label: ({ level }) => ({
      ...((!isPopoutWhenCollapsed || !isCollapsed || level === 0) && {
        transition: `opacity ${transitionDuration}ms ease-in-out`,
        ...(collapsedNotHovered && {
          opacity: 0
        })
      })
    }),
    suffix: {
      marginInlineStart: theme.spacing(2)
    },
    subMenuExpandIcon: {
      fontSize: '1.125rem',
      marginInlineStart: theme.spacing(2),
      color: 'var(--mui-palette-text-disabled)',
      '& i, & svg': {
        fontSize: 'inherit'
      }
    },
    subMenuContent: ({ level }) => ({
      zIndex: 'calc(var(--drawer-z-index) + 1)',
      borderRadius: 'var(--border-radius)',
      backgroundColor: popoutCollapsed ? 'var(--mui-palette-background-paper)' : 'transparent',
      ...(level === 0 &&
        !popoutCollapsed && {
          paddingBlockEnd: theme.spacing(1.5),

          // A fine line from the channel's icon down along its pages
          '& > ul': {
            position: 'relative',
            '&::before': {
              content: '""',
              position: 'absolute',
              insetBlock: '4px 2px',
              insetInlineStart: 22.5,
              inlineSize: 1,
              backgroundColor: 'var(--mui-palette-divider)'
            }
          }
        }),
      ...(popoutCollapsed &&
        level === 0 && {
          boxShadow: 'var(--mui-customShadows-lg)',
          padding: theme.spacing(2)
        })
    })
  }
}

export default menuItemStyles
