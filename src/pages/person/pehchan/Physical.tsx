import { Dumbbell } from 'lucide-react'
import DomainProfile from './DomainProfile'
import { displayName, usePhysicalScores } from '@/hooks/useProfileScores'
import { ATTRIBUTES_BY_DOMAIN } from '@/constants/activity-constants'
import type { DomainProfileConfig } from '@/types/domain-profile'

const config: DomainProfileConfig = {
  domain: 'physical',
  title: 'Physical',
  icon: Dumbbell,
  color: '#059669',
  basePath: '/pehachan/physical',
  attributes: ATTRIBUTES_BY_DOMAIN.physical,
}

function Physical() {
  const query = usePhysicalScores()
  const bands = query.data?.bands
  const names = bands?.map(b => displayName(b.legacyKey, 'physical'))

  return (
    <DomainProfile
      // Only the attributes the server sends bands for get a page
      config={{
        ...config,
        attributes: names
          ? config.attributes.filter(a =>
              names.includes(displayName(a.value, 'physical'))
            )
          : config.attributes,
      }}
      scoresQuery={{ ...query, data: undefined }}
      bands={bands}
    />
  )
}

export default Physical
