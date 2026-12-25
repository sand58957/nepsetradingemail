// MUI Imports
import type { Theme } from '@mui/material/styles'

const tableContainer: Theme['components'] = {
  MuiTableContainer: {
    styleOverrides: {
      root: {
        // Keeps hidden labels inside the scrolling table; outside it they widen the page on small phones
        position: 'relative'
      }
    }
  },

  // Lists read as lists: body text at reading size, rows no taller than their menu button needs
  MuiTableCell: {
    styleOverrides: {
      sizeMedium: {
        paddingBlock: '0.5rem'
      },
      body: {
        fontSize: '0.875rem'
      },
      head: {
        paddingBlock: '0.75rem',
        fontSize: '0.8125rem',
        fontWeight: 600,
        color: 'var(--mui-palette-text-secondary)',
        whiteSpace: 'nowrap'
      }
    }
  }
}

export default tableContainer
