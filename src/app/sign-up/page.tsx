"use client"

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
  const onSubmit = async (values: { email: string; password: string }) => {
    const formData = new FormData()
    formData.append("email", values.email)
    formData.append("password", values.password)

    const result = await signUp(formData)
    return result?.error ?? null
  }

  return (
    <AuthCard
      title="Create an Account"
      description="Sign up to get started"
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
