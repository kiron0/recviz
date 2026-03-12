"use client"

import * as React from "react"
import { LoaderCircle, X } from "lucide-react"

import { cn } from "@/lib/utils"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"

interface AlertDialogHelperProps {
  className?: string
  classNameContent?: string
  title?: string
  description?: string
  trigger?: React.ReactNode
  children?: React.ReactNode
  func?: () => void
  isConfirmHidden?: boolean
  isDescriptionHidden?: boolean
  open?: boolean
  setOpen?: (open: boolean) => void
  disabled?: boolean
  confirmText?: string
}

export function AlertDialogHelper({
  className,
  classNameContent,
  title,
  description,
  trigger,
  children,
  func,
  isConfirmHidden,
  isDescriptionHidden,
  disabled,
  open,
  setOpen,
  confirmText,
}: AlertDialogHelperProps) {
  return (
    <div className={cn("relative", className)}>
      <AlertDialog open={open} onOpenChange={setOpen}>
        {trigger && (
          <AlertDialogTrigger asChild disabled={disabled}>
            {trigger}
          </AlertDialogTrigger>
        )}
        <AlertDialogContent className={cn("max-w-xl", classNameContent)}>
          {isConfirmHidden && (
            <AlertDialogCancel className="absolute top-0 right-0 border-0 opacity-70 hover:bg-transparent">
              <X className="h-4 w-4" />
              <span className="sr-only">Close</span>
            </AlertDialogCancel>
          )}
          <AlertDialogHeader>
            <AlertDialogTitle>
              {title ? <span>{title}</span> : "Are you absolutely sure?"}
            </AlertDialogTitle>
            {!isDescriptionHidden && (
              <AlertDialogDescription>
                {description ??
                  "This action cannot be undone. This will permanently perform the action. Please proceed with caution."}
              </AlertDialogDescription>
            )}
          </AlertDialogHeader>
          <div>{children}</div>
          {!isConfirmHidden && (
            <AlertDialogFooter>
              <AlertDialogCancel disabled={disabled}>Cancel</AlertDialogCancel>
              <Button
                onClick={func}
                disabled={disabled}
                className={cn(disabled ? "flex items-center gap-2" : "")}
              >
                {confirmText || "Continue"}{" "}
                {disabled && (
                  <LoaderCircle size={15} className="animate-spin" />
                )}
              </Button>
            </AlertDialogFooter>
          )}
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
