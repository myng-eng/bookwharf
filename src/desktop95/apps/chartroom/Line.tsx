import type { ReactNode } from 'react'

export const Line = ({ label, children }: { label: string; children: ReactNode }) => <label className="line"><span>{label}:</span>{children}</label>
