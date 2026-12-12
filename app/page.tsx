"use client"

import dynamic from "next/dynamic"
import { APP_NAME } from "@/lib/copy"

const Stage = dynamic(() => import("@/components/Stage"), {
  ssr: false,
  loading: () => (
    <main className="stage">
      <p className="wordmark">{APP_NAME}</p>
    </main>
  ),
})

export default function Page() {
  return <Stage />
}
