'use client'

// React Imports
import { useState, useEffect, useCallback } from 'react'

// Next Imports
import Link from 'next/link'
import { useParams, useRouter, useSearchParams } from 'next/navigation'

// MUI Imports
import Typography from '@mui/material/Typography'
import IconButton from '@mui/material/IconButton'
import InputAdornment from '@mui/material/InputAdornment'
import Button from '@mui/material/Button'
import Divider from '@mui/material/Divider'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Tabs from '@mui/material/Tabs'
import Tab from '@mui/material/Tab'
import CircularProgress from '@mui/material/CircularProgress'

// Third-party Imports
import { signIn } from 'next-auth/react'
import { GoogleOAuthProvider, GoogleLogin } from '@react-oauth/google'
import { Controller, useForm } from 'react-hook-form'
import { valibotResolver } from '@hookform/resolvers/valibot'
import { email, object, minLength, string, pipe, nonEmpty } from 'valibot'
import type { SubmitHandler } from 'react-hook-form'
import type { InferInput } from 'valibot'

// Type Imports
import type { SystemMode } from '@core/types'
import type { Locale } from '@/configs/i18n'

// Component Imports
import AuthLayout from '@components/layout/auth/AuthLayout'
import CustomTextField from '@core/components/mui/TextField'

// Util Imports
import { getLocalizedUrl } from '@/utils/i18n'

type ErrorType = { message: string[] }
type FormData = InferInput<typeof schema>

const schema = object({
  email: pipe(string(), minLength(1, 'This field is required'), email('Email is invalid')),
  password: pipe(
    string(),
    nonEmpty('This field is required'),
    minLength(5, 'Password must be at least 5 characters long')
  )
})

const Login = ({ mode }: { mode: SystemMode }) => {
  // States
  const [isPasswordShown, setIsPasswordShown] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [errorState, setErrorState] = useState<ErrorType | null>(null)
  const [authTab, setAuthTab] = useState(0) // 0: email, 1: phone
  const [phone, setPhone] = useState('')
  const [otpCode, setOtpCode] = useState('')
  const [otpSent, setOtpSent] = useState(false)
  const [otpChannel, setOtpChannel] = useState<'sms' | 'whatsapp'>('sms')
  const [countdown, setCountdown] = useState(0)
  const [otpLoading, setOtpLoading] = useState(false)

  // Hooks
  const router = useRouter()
  const searchParams = useSearchParams()
  const { lang: locale } = useParams()

  const {
    control,
    handleSubmit,
    formState: { errors }
  } = useForm<FormData>({
    resolver: valibotResolver(schema),
    defaultValues: { email: '', password: '' }
  })

  // Countdown timer
  useEffect(() => {
    if (countdown > 0) {
      const timer = setTimeout(() => setCountdown(countdown - 1), 1000)

      return () => clearTimeout(timer)
    }
  }, [countdown])

  const handleRedirectAfterLogin = useCallback(async () => {
    const redirectTo = searchParams.get('redirectTo')

    if (redirectTo && redirectTo.startsWith('/') && !redirectTo.startsWith('//')) {
      router.replace(getLocalizedUrl(redirectTo, locale as Locale))
    } else {
      try {
        const sessionRes = await fetch('/api/auth/session')
        const session = await sessionRes.json()
        const role = session?.role || 'subscriber'

        if (role === 'subscriber') {
          router.replace(getLocalizedUrl('/portal', locale as Locale))
        } else if (!session?.accountId) {
          router.replace(getLocalizedUrl('/choose-account', locale as Locale))
        } else {
          router.replace(getLocalizedUrl('/dashboards/email-marketing', locale as Locale))
        }
      } catch {
        router.replace(getLocalizedUrl('/dashboards/email-marketing', locale as Locale))
      }
    }
  }, [searchParams, router, locale])

  // Email/Password submit
  const onSubmit: SubmitHandler<FormData> = async (data: FormData) => {
    setIsLoading(true)
    setErrorState(null)

    try {
      const res = await signIn('credentials', { email: data.email, password: data.password, redirect: false })

      if (res && res.ok && res.error === null) {
        await handleRedirectAfterLogin()
      } else {
        if (res?.error) {
          try {
            setErrorState(JSON.parse(res.error))
          } catch {
            setErrorState({ message: [res.error || 'Login failed. Please check your credentials.'] })
          }
        }
      }
    } catch {
      setErrorState({ message: ['An unexpected error occurred. Please try again.'] })
    } finally {
      setIsLoading(false)
    }
  }

  // Send OTP
  const handleSendOTP = async (channel: 'sms' | 'whatsapp') => {
    if (!phone || phone.length < 10) {
      setErrorState({ message: ['Please enter a valid 10-digit phone number'] })

      return
    }

    setOtpLoading(true)
    setErrorState(null)
    setOtpChannel(channel)

    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'https://nepalfillings.com/api'

      const res = await fetch(`${apiUrl}/auth/otp/send`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, channel })
      })

      const data = await res.json()

      if (res.ok && data.success) {
        setOtpSent(true)
        setCountdown(60)
      } else {
        setErrorState({ message: [data.message || 'Failed to send OTP'] })
      }
    } catch {
      setErrorState({ message: ['Failed to send OTP. Please try again.'] })
    } finally {
      setOtpLoading(false)
    }
  }

  // Verify OTP
  const handleVerifyOTP = async () => {
    if (!otpCode || otpCode.length !== 6) {
      setErrorState({ message: ['Please enter the 6-digit verification code'] })

      return
    }

    setOtpLoading(true)
    setErrorState(null)

    try {
      const res = await signIn('otp-verify', { phone, code: otpCode, channel: otpChannel, redirect: false })

      if (res && res.ok && res.error === null) {
        await handleRedirectAfterLogin()
      } else {
        if (res?.error) {
          try {
            setErrorState(JSON.parse(res.error))
          } catch {
            setErrorState({ message: [res.error || 'OTP verification failed'] })
          }
        }
      }
    } catch {
      setErrorState({ message: ['Verification failed. Please try again.'] })
    } finally {
      setOtpLoading(false)
    }
  }

  // Google OAuth success
  const handleGoogleSuccess = async (credentialResponse: any) => {
    setIsLoading(true)
    setErrorState(null)

    try {
      const res = await signIn('google-auth', { idToken: credentialResponse.credential, redirect: false })

      if (res && res.ok && res.error === null) {
        await handleRedirectAfterLogin()
      } else {
        if (res?.error) {
          try {
            setErrorState(JSON.parse(res.error))
          } catch {
            setErrorState({ message: [res.error || 'Google login failed'] })
          }
        }
      }
    } catch {
      setErrorState({ message: ['Google login failed. Please try again.'] })
    } finally {
      setIsLoading(false)
    }
  }

  const googleClientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || ''

  return (
    <AuthLayout title='Welcome back' description='Sign in to your Nepal Fillings account'>
      {/* Error display */}
      {errorState && (
        <Alert severity='error' onClose={() => setErrorState(null)}>
          {errorState.message.join(', ')}
        </Alert>
      )}

      {/* Auth method tabs */}
      <Tabs
        value={authTab}
        onChange={(_, v) => {
          setAuthTab(v)
          setErrorState(null)
        }}
        variant='fullWidth'
        sx={{ '& .MuiTab-root': { textTransform: 'none', fontWeight: 600, minHeight: 40 } }}
      >
        <Tab icon={<i className='tabler-mail text-lg' />} iconPosition='start' label='Email' />
        <Tab icon={<i className='tabler-phone text-lg' />} iconPosition='start' label='Phone' />
      </Tabs>

      {/* Email/Password Tab */}
      {authTab === 0 && (
        <form noValidate action={() => {}} onSubmit={handleSubmit(onSubmit)} className='flex flex-col gap-5'>
          <Controller
            name='email'
            control={control}
            rules={{ required: true }}
            render={({ field }) => (
              <CustomTextField
                {...field}
                autoFocus
                fullWidth
                type='email'
                label='Email'
                autoComplete='email'
                placeholder='Enter your email'
                onChange={e => {
                  field.onChange(e.target.value)
                  errorState !== null && setErrorState(null)
                }}
                {...((errors.email || errorState !== null) && { error: true, helperText: errors?.email?.message })}
              />
            )}
          />
          <Controller
            name='password'
            control={control}
            rules={{ required: true }}
            render={({ field }) => (
              <CustomTextField
                {...field}
                fullWidth
                label='Password'
                autoComplete='current-password'
                placeholder='Enter your password'
                type={isPasswordShown ? 'text' : 'password'}
                onChange={e => {
                  field.onChange(e.target.value)
                  errorState !== null && setErrorState(null)
                }}
                slotProps={{
                  input: {
                    endAdornment: (
                      <InputAdornment position='end'>
                        <IconButton
                          edge='end'
                          aria-label={isPasswordShown ? 'Hide password' : 'Show password'}
                          onClick={() => setIsPasswordShown(!isPasswordShown)}
                          onMouseDown={e => e.preventDefault()}
                        >
                          <i className={isPasswordShown ? 'tabler-eye-off' : 'tabler-eye'} />
                        </IconButton>
                      </InputAdornment>
                    )
                  }
                }}
                {...(errors.password && { error: true, helperText: errors.password.message })}
              />
            )}
          />
          <Button fullWidth variant='contained' type='submit' disabled={isLoading}>
            {isLoading ? 'Signing in…' : 'Sign in'}
          </Button>
          <div className='flex justify-end'>
            <Typography
              variant='body2'
              component={Link}
              href={getLocalizedUrl('/forgot-password', locale as Locale)}
              color='primary.main'
              className='plb-1'
              sx={{ textDecoration: 'none', '&:hover': { textDecoration: 'underline' } }}
            >
              Forgot password?
            </Typography>
          </div>
        </form>
      )}

      {/* Phone OTP Tab */}
      {authTab === 1 && (
        <div className='flex flex-col gap-4'>
          {!otpSent ? (
            <>
              <CustomTextField
                fullWidth
                label='Phone number'
                placeholder='98XXXXXXXX'
                value={phone}
                onChange={e => {
                  setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))
                  setErrorState(null)
                }}
                slotProps={{
                  input: {
                    startAdornment: (
                      <InputAdornment position='start'>
                        <Typography variant='body2' sx={{ fontWeight: 600 }}>
                          +977
                        </Typography>
                      </InputAdornment>
                    )
                  }
                }}
              />
              <div className='flex gap-3'>
                <Button
                  fullWidth
                  variant='outlined'
                  color='secondary'
                  startIcon={
                    otpLoading ? <CircularProgress size={18} color='inherit' /> : <i className='tabler-message-2' />
                  }
                  onClick={() => handleSendOTP('sms')}
                  disabled={otpLoading || phone.length < 10}
                >
                  Text message
                </Button>
                <Button
                  fullWidth
                  variant='outlined'
                  color='secondary'
                  startIcon={
                    otpLoading ? (
                      <CircularProgress size={18} color='inherit' />
                    ) : (
                      <i className='tabler-brand-whatsapp' />
                    )
                  }
                  onClick={() => handleSendOTP('whatsapp')}
                  disabled={otpLoading || phone.length < 10}
                >
                  WhatsApp
                </Button>
              </div>
              <Typography variant='caption' color='text.secondary' className='text-center'>
                We’ll send a 6-digit code to this number.
              </Typography>
            </>
          ) : (
            <>
              <Alert
                severity='success'
                icon={<i className={otpChannel === 'sms' ? 'tabler-message-2' : 'tabler-brand-whatsapp'} />}
              >
                Code sent via {otpChannel === 'sms' ? 'SMS' : 'WhatsApp'} to +977 {phone}
              </Alert>
              <CustomTextField
                fullWidth
                label='Verification code'
                autoComplete='one-time-code'
                inputMode='numeric'
                placeholder='Enter 6-digit code'
                value={otpCode}
                onChange={e => {
                  setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))
                  setErrorState(null)
                }}
                slotProps={{
                  input: {
                    style: { letterSpacing: '0.5em', textAlign: 'center', fontSize: '1.2rem', fontWeight: 700 }
                  }
                }}
              />
              <Button
                fullWidth
                variant='contained'
                onClick={handleVerifyOTP}
                disabled={otpLoading || otpCode.length !== 6}
                startIcon={
                  otpLoading ? <CircularProgress size={18} color='inherit' /> : <i className='tabler-shield-check' />
                }
              >
                {otpLoading ? 'Verifying…' : 'Verify and sign in'}
              </Button>
              <Box className='flex justify-between items-center'>
                <Button
                  size='small'
                  onClick={() => {
                    setOtpSent(false)
                    setOtpCode('')
                  }}
                >
                  <i className='tabler-arrow-left mie-1' /> Change number
                </Button>
                {countdown > 0 ? (
                  <Typography variant='caption' color='text.secondary'>
                    Resend in {countdown}s
                  </Typography>
                ) : (
                  <Button size='small' onClick={() => handleSendOTP(otpChannel)}>
                    Resend code
                  </Button>
                )}
              </Box>
            </>
          )}
        </div>
      )}

      {googleClientId && (
        <>
          <Divider sx={{ '& .MuiDivider-wrapper': { px: 2 } }}>
            <Typography variant='caption' color='text.secondary'>
              or
            </Typography>
          </Divider>
          <GoogleOAuthProvider clientId={googleClientId}>
            <Box className='flex justify-center'>
              <GoogleLogin
                onSuccess={handleGoogleSuccess}
                onError={() => setErrorState({ message: ['Google login failed'] })}
                theme={mode === 'dark' ? 'filled_black' : 'outline'}
                size='large'
                width='100%'
                text='signin_with'
                shape='pill'
              />
            </Box>
          </GoogleOAuthProvider>
        </>
      )}

      {/* Register link */}
      <div className='flex justify-center items-center flex-wrap gap-2'>
        <Typography variant='body2'>New to Nepal Fillings?</Typography>
        <Typography
          variant='body2'
          component={Link}
          href={getLocalizedUrl('/register', locale as Locale)}
          color='primary.main'
          className='plb-1'
        >
          Create an account
        </Typography>
      </div>
    </AuthLayout>
  )
}

export default Login
