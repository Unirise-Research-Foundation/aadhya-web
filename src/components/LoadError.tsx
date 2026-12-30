import { Button } from '@/components/ui/button'

/** Shown instead of a list that could not be loaded, so it does not look empty. */
export default function LoadError({
  what,
  onRetry,
}: {
  what: string
  onRetry: () => void
}) {
  return (
    <div role='alert' className='py-20 text-center'>
      <p className='mb-4 text-muted-foreground'>{what} could not be loaded.</p>
      <Button variant='outline' onClick={onRetry}>
        Try again
      </Button>
    </div>
  )
}
