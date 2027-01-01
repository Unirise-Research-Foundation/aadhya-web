import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import LoadError from '@/components/LoadError'
import { OLD_LINK_TEXT } from '@/lib/roles'
import { educatorApi, type Child } from '@/services/educatorApi'

export default function Children() {
  const navigate = useNavigate()
  const [children, setChildren] = useState<Child[]>([])
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const loadChildren = useCallback(async () => {
    try {
      setLoading(true)
      setFailed(false)
      const data = await educatorApi.fetchMyChildren()
      setChildren(data)
    } catch (err) {
      console.error('Failed to load children:', err)
      setFailed(true)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadChildren()
  }, [loadChildren])

  if (loading) {
    return (
      <div className='flex items-center justify-center py-20'>
        <p className='text-muted-foreground'>Loading children...</p>
      </div>
    )
  }

  if (failed) return <LoadError what='Children' onRetry={loadChildren} />

  return (
    <div>
      <div className='mb-6'>
        <h1 className='text-3xl font-bold text-foreground'>Children</h1>
        <p className='text-muted-foreground mt-1'>
          Children linked to you. A URF administrator manages links and details.
        </p>
      </div>

      {children.length === 0 ? (
        <div className='text-center py-20 border rounded-lg'>
          <p className='text-muted-foreground'>No children yet.</p>
        </div>
      ) : (
        <div className='border rounded-lg'>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Username</TableHead>
                <TableHead>Year of Birth</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {children.map(child => (
                <TableRow
                  key={child.id}
                  {...(child.hasAccess !== false && {
                    className: 'cursor-pointer',
                    onClick: () => navigate(`/dashboard/children/${child.id}`),
                  })}
                >
                  <TableCell className='font-medium'>
                    {child.name}
                    {child.hasAccess === false && (
                      <p className='whitespace-normal text-xs font-normal text-muted-foreground'>
                        {OLD_LINK_TEXT}
                      </p>
                    )}
                  </TableCell>
                  <TableCell className='text-muted-foreground'>
                    {child.username}
                  </TableCell>
                  <TableCell>{child.yob}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  )
}
