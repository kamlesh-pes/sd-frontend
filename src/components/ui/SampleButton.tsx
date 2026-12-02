import React from 'react'
import Button from './Button'

export default function SampleButton({ children }: { children: React.ReactNode }) {
  return <Button>{children}</Button>
}
