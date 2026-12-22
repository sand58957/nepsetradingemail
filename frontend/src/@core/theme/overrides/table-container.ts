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
  }
}

export default tableContainer
