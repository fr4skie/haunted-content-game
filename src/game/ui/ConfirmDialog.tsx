import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

export function ConfirmDialog({
  open,
  title,
  description,
  confirm,
  onConfirm,
  onClose,
}: {
  open: boolean
  title: string
  description: string
  /** Leave out for a plain message with only a close button. */
  confirm?: string
  onConfirm?: () => void
  onClose: () => void
}) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="font-display text-3xl font-bold">{title}</DialogTitle>
          <DialogDescription className="text-base">{description}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" data-back onClick={onClose}>
            {confirm ? 'Batal' : 'Tutup'}
          </Button>
          {confirm && (
            <Button
              variant="destructive"
              onClick={() => {
                onClose()
                onConfirm?.()
              }}
            >
              {confirm}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
