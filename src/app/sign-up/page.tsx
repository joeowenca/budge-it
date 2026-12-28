"use client"

import * as React from "react"
import * as z from "zod"
import { signUp } from "@/app/actions/auth"
import AuthCard from "@/components/AuthCard"

const signUpPasswordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
  .regex(/[0-9]/, "Password must contain at least one number")
  .regex(/[^A-Za-z0-9]/, "Password must contain at least one special character")

export default function SignUpPage() {
  // Set after a successful sign-up: Supabase requires email confirmation, so
  // there is no session yet and the user must click the link in their email
  // before they can sign in.
  const [confirmationSent, setConfirmationSent] = React.useState(false)

  const onSubmit = async (values: { email: string; password: string }) => {
    const formData = new FormData()
    formData.append("email", values.email)
    formData.append("password", values.password)

    const result = await signUp(formData)
    if (!result?.error) setConfirmationSent(true)
    return result?.error ?? null
  }

  return (
    <AuthCard
      title="Create an Account"
      description={
        confirmationSent ? (
          <span className="text-success font-bold">
            Please click the link in your email to verify your account
          </span>
        ) : (
          "Sign up to get started"
        )
      }
      submitLabel="Sign Up"
      submittingLabel="Signing up..."
      footerPrompt="Already have an account?"
      footerLinkText="Sign In"
      footerLinkHref="/sign-in"
      passwordPlaceholder="Create a password"
      passwordSchema={signUpPasswordSchema}
      errorToast="Sign up failed. Please try again."
      onSubmit={onSubmit}
    />
  )
}
