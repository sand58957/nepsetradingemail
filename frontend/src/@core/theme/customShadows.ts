// MUI Imports
import type { Theme } from '@mui/material/styles'

// Type Imports
import type { SystemMode } from '@core/types'

const customShadows = (mode: SystemMode): Theme['customShadows'] => {
  return {
    xs: `0px 1px 2px rgb(var(--mui-mainColorChannels-${mode}Shadow) / ${mode === 'light' ? 0.06 : 0.3})`,
    sm: `0px 2px 8px rgb(var(--mui-mainColorChannels-${mode}Shadow) / ${mode === 'light' ? 0.07 : 0.32})`,
    md: `0px 3px 12px rgb(var(--mui-mainColorChannels-${mode}Shadow) / ${mode === 'light' ? 0.08 : 0.36})`,
    lg: `0px 12px 32px -6px rgb(var(--mui-mainColorChannels-${mode}Shadow) / ${mode === 'light' ? 0.18 : 0.6})`,
    xl: `0px 5px 30px rgb(var(--mui-mainColorChannels-${mode}Shadow) / ${mode === 'light' ? 0.18 : 0.5})`,
    primary: {
      sm: '0px 1px 2px rgb(var(--mui-palette-primary-mainChannel) / 0.25)',
      md: '0px 4px 14px rgb(var(--mui-palette-primary-mainChannel) / 0.25)',
      lg: '0px 6px 20px rgb(var(--mui-palette-primary-mainChannel) / 0.3)'
    },
    secondary: {
      sm: '0px 1px 2px rgb(var(--mui-palette-secondary-mainChannel) / 0.25)',
      md: '0px 4px 16px rgb(var(--mui-palette-secondary-mainChannel) / 0.4)',
      lg: '0px 6px 20px rgb(var(--mui-palette-secondary-mainChannel) / 0.5)'
    },
    error: {
      sm: '0px 1px 2px rgb(var(--mui-palette-error-mainChannel) / 0.25)',
      md: '0px 4px 16px rgb(var(--mui-palette-error-mainChannel) / 0.4)',
      lg: '0px 6px 20px rgb(var(--mui-palette-error-mainChannel) / 0.5)'
    },
    warning: {
      sm: '0px 1px 2px rgb(var(--mui-palette-warning-mainChannel) / 0.25)',
      md: '0px 4px 16px rgb(var(--mui-palette-warning-mainChannel) / 0.4)',
      lg: '0px 6px 20px rgb(var(--mui-palette-warning-mainChannel) / 0.5)'
    },
    info: {
      sm: '0px 1px 2px rgb(var(--mui-palette-info-mainChannel) / 0.25)',
      md: '0px 4px 16px rgb(var(--mui-palette-info-mainChannel) / 0.4)',
      lg: '0px 6px 20px rgb(var(--mui-palette-info-mainChannel) / 0.5)'
    },
    success: {
      sm: '0px 1px 2px rgb(var(--mui-palette-success-mainChannel) / 0.25)',
      md: '0px 4px 16px rgb(var(--mui-palette-success-mainChannel) / 0.4)',
      lg: '0px 6px 20px rgb(var(--mui-palette-success-mainChannel) / 0.5)'
    }
  }
}

export default customShadows
