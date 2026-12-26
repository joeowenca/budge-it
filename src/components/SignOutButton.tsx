"use client";

import { LogOut } from "lucide-react";
import { signOut } from "@/app/actions/auth";
import { Button } from "@/components/ui/button";

export default function SignOutButton() {
  return (
    <form action={signOut}>
      <Button
        type="submit"
        variant="outline"
        size="icon"
        aria-label="Sign out"
        title="Sign out"
        className="rounded-full border-0 bg-muted hover:bg-destructive-hover hover:text-destructive-foreground dark:hover:bg-destructive-hover"
      >
        <LogOut className="size-4" />
      </Button>
    </form>
  );
}