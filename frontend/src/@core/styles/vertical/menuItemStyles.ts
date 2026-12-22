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
      marginBlockStart: level === 0 ? theme.spacing(0.5) : 1,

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
      [`&.${menuClasses.disabled} > .${menuClasses.button}`]: {
        color: 'var(--mui-palette-text-disabled)',
        '& *': {
          color: 'inherit'
        }
      },

      // The page you are on
      [`&:not(.${menuClasses.subMenuRoot}) > .${menuClasses.button}.${menuClasses.active}`]: {
        backgroundColor: 'var(--mui-palette-primary-lightOpacity)',
        color: 'var(--mui-palette-primary-main)',
        fontWeight: 600,
        [`& .${menuClasses.icon}`]: {
          color: 'inherit'
        }
      }
    }),
    button: ({ level, active }) => ({
      minBlockSize: level === 0 ? 42 : 36,
      paddingBlock: '6px',
      paddingInline: '10px',
      borderRadius: 'var(--mui-shape-borderRadius)',
      color: level === 0 ? 'var(--mui-palette-text-primary)' : 'var(--mui-palette-text-secondary)',
      fontSize: level === 0 ? '0.9375rem' : '0.875rem',

      // Pages line up with the channel name above them
      ...(level > 0 &&
        !popoutCollapsed && {
          marginInlineStart: 38
        }),
      ...(!active && {
        '&:hover, &:focus-visible': {
          backgroundColor: 'var(--mui-palette-action-hover)',
          color: 'var(--mui-palette-text-primary)'
        }
      }),
      [theme.breakpoints.down('lg')]: {
        minBlockSize: 44
      }
    }),
    icon: () => ({
      inlineSize: '1.625rem',
      display: 'flex',
      justifyContent: 'center',
      fontSize: '1.375rem',
      marginInlineEnd: collapsedNotHovered ? 0 : theme.spacing(3),
      transition: `margin-inline-end ${transitionDuration}ms ease-in-out`,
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
          paddingBlockEnd: theme.spacing(1)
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
