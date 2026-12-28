"use client"

import * as React from "react"
import * as z from "zod"
import { signIn } from "@/app/actions/auth"
import AuthCard from "@/components/AuthCard"

const signInPasswordSchema = z.string().min(1, "Password is required")

export default function SignInPage() {
  // Set when the user lands here after clicking the email verification link.
  // The signUp action points Supabase's confirmation redirect at
  // /sign-in?verified=1 (see docs/reference/DEPLOYMENT.md), so the query
  // param is the signal that verification just completed.
  const [verified, setVerified] = React.useState(false)

  React.useEffect(() => {
    setVerified(new URLSearchParams(window.location.search).has("verified"))
  }, [])

  const onSubmit = async (values: { email: string; password: string }) => {
    const formData = new FormData()
    formData.append("email", values.email)
    formData.append("password", values.password)

    const result = await signIn(formData)
    return result?.error ?? null
  }

  return (
    <AuthCard
      title="Welcome Back"
      description={
        verified ? (
          <>
            <span className="text-success font-bold">Account verified!</span> Please
            sign in to continue
          </>
        ) : (
          "Sign in to continue"
        )
      }
      submitLabel="Sign In"
      submittingLabel="Signing in..."
      footerPrompt="Don't have an account?"
      footerLinkText="Sign Up"
      footerLinkHref="/sign-up"
      passwordPlaceholder="Enter your password"
      passwordSchema={signInPasswordSchema}
      errorToast="Sign in failed. Please try again."
      onSubmit={onSubmit}
    />
  )
}
