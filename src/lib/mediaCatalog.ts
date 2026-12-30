import type { MediaAsset, MediaGroupId } from '@/data/mediaLibrary'
import mediaFile from '@/data/generated/media.json'

type GeneratedMediaFile = { media?: MediaAsset[] }

function snapshotMedia(): MediaAsset[] {
  const payload = mediaFile as GeneratedMediaFile
  return Array.isArray(payload.media) ? payload.media : []
}

export function getActiveMediaLibrary(): MediaAsset[] {
  return snapshotMedia()
}

export function getActiveMediaByGroup(group: MediaGroupId | 'all') {
  const list = getActiveMediaLibrary()
  if (group === 'all') return list
  return list.filter((item) => item.group === group)
}

export function useMediaCatalog() {
  return { items: snapshotMedia(), error: '' }
}
