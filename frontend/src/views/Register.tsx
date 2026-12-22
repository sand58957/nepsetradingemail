'use client'

// React Imports
import { useState } from 'react'

// Next Imports
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'

// MUI Imports
import Typography from '@mui/material/Typography'
import IconButton from '@mui/material/IconButton'
import InputAdornment from '@mui/material/InputAdornment'
import Button from '@mui/material/Button'
import Alert from '@mui/material/Alert'

// Third-party Imports
import { signIn } from 'next-auth/react'

// Type Imports
import type { Locale } from '@configs/i18n'

// Component Imports
import AuthLayout from '@components/layout/auth/AuthLayout'
import CustomTextField from '@core/components/mui/TextField'

// Util Imports
import { getLocalizedUrl } from '@/utils/i18n'

// Styled Custom Components
const Register = () => {
  // States
  const [isPasswordShown, setIsPasswordShown] = useState(false)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  // Hooks
  const { lang: locale } = useParams()
  const router = useRouter()

  const handleClickShowPassword = () => setIsPasswordShown(show => !show)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setSuccess('')

    if (!name || !email || !password) {
      setError('All fields are required')

      return
    }

    try {
      setLoading(true)

      // Call the Go backend register endpoint
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || '/api'

      const res = await fetch(`${apiUrl}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password })
      })

      const data = await res.json()

      if (!res.ok) {
        throw new Error(data.message || 'Registration failed')
      }

      setSuccess('Account created! Signing you in...')

      // Auto-login via NextAuth
      const result = await signIn('credentials', {
        email,
        password,
        redirect: false
      })

      if (result?.ok) {
        // Redirect to dashboard (new users get the email marketing dashboard)
        router.push(getLocalizedUrl('/dashboards/email-marketing', locale as Locale))
      } else {
        // If auto-login fails, redirect to login page
        router.push(getLocalizedUrl('/login', locale as Locale))
      }
    } catch (err: any) {
      setError(err.message || 'Registration failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout
      title='Create your free account'
      description='Free for up to 500 subscribers. Upgrade to a paid plan when your list grows.'
    >
      {error && (
        <Alert severity='error' onClose={() => setError('')}>
          {error}
        </Alert>
      )}
      {success && <Alert severity='success'>{success}</Alert>}

      <form noValidate onSubmit={handleSubmit} className='flex flex-col gap-6'>
        <CustomTextField
          autoFocus
          fullWidth
          label='Full name'
          autoComplete='name'
          placeholder='Enter your name'
          value={name}
          onChange={e => setName(e.target.value)}
        />
        <CustomTextField
          fullWidth
          label='Email'
          autoComplete='email'
          placeholder='Enter your email'
          type='email'
          value={email}
          onChange={e => setEmail(e.target.value)}
        />
        <CustomTextField
          fullWidth
          label='Password'
          autoComplete='new-password'
          placeholder='Create a password'
          type={isPasswordShown ? 'text' : 'password'}
          value={password}
          onChange={e => setPassword(e.target.value)}
          slotProps={{
            input: {
              endAdornment: (
                <InputAdornment position='end'>
                  <IconButton
                    edge='end'
                    aria-label={isPasswordShown ? 'Hide password' : 'Show password'}
                    onClick={handleClickShowPassword}
                    onMouseDown={e => e.preventDefault()}
                  >
                    <i className={isPasswordShown ? 'tabler-eye-off' : 'tabler-eye'} />
                  </IconButton>
                </InputAdornment>
              )
            }
          }}
        />
        <Button fullWidth variant='contained' type='submit' disabled={loading}>
          {loading ? 'Creating account…' : 'Create account'}
        </Button>
        <Typography variant='body2' color='text.secondary' className='text-center'>
          By creating an account you agree to the{' '}
          <Link href='/terms' target='_blank' className='underline'>
            Terms of Service
          </Link>{' '}
          and{' '}
          <Link href='/privacy' target='_blank' className='underline'>
            Privacy Policy
          </Link>
          .
        </Typography>
        <div className='flex justify-center items-center flex-wrap gap-2'>
          <Typography variant='body2'>Already have an account?</Typography>
          <Typography
            variant='body2'
            component={Link}
            href={getLocalizedUrl('/login', locale as Locale)}
            color='primary.main'
            className='plb-1'
          >
            Sign in
          </Typography>
        </div>
      </form>
    </AuthLayout>
  )
}

export default Register
