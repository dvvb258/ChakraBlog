import React from 'react'

interface BlogLogoProps {
  className?: string
}

/**
 * Minimal geometric spiral-leaf emblem for chakra.blog.
 */
export default function BlogLogo({ className = 'w-6 h-6' }: BlogLogoProps) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <rect width="64" height="64" rx="16" className="fill-[#292521] dark:fill-[#ecf0f5]" />
      <path
        d="M32 14C22.059 14 14 22.059 14 32C14 41.941 22.059 50 32 50C39.2 50 45.41 45.77 48.29 39.66"
        className="stroke-[#f6f4f0] dark:stroke-[#181b21]"
        strokeWidth="4.5"
        strokeLinecap="round"
      />
      <path
        d="M32 22C37.523 22 42 26.477 42 32C42 35.42 40.28 38.44 37.66 40.25"
        className="stroke-theme-primary"
        strokeWidth="4.5"
        strokeLinecap="round"
      />
      <circle cx="32" cy="32" r="4.5" className="fill-theme-primary" />
    </svg>
  )
}
