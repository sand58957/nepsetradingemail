export type PrimaryColorConfig = {
  name?: string
  light?: string
  main: string
  dark?: string
}

// The first entry is the brand colour. Its light and dark versions are set in
// @core/theme/colorSchemes.ts; the rest are only offered by the template customizer.
const primaryColorConfig: PrimaryColorConfig[] = [
  {
    name: 'primary-1',
    light: '#3F6FD6',
    main: '#1D4FB8',
    dark: '#173F94'
  },
  {
    name: 'primary-2',
    light: '#2F9763',
    main: '#0C7A45',
    dark: '#096136'
  },
  {
    name: 'primary-3',
    light: '#DB3A53',
    main: '#C8102E',
    dark: '#A80C25'
  }
]

export default primaryColorConfig
