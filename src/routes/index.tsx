import { createFileRoute } from '@tanstack/react-router'
import { HauntedContent } from '@/game/ui/HauntedContent'

export const Route = createFileRoute('/')({
  component: HauntedContent,
})
