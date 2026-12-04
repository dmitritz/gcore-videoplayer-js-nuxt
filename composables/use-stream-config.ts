import { computed } from 'vue'

import { trace } from '@gcorevideo/player'

import type { GcoreStreamSettings } from '~/store/settings'
import useSettingsStore from '~/store/settings'

const T = 'use-stream-config'

export default function useStreamConfig(disabled: boolean = false) {
  trace(`${T} enter`, {
    disabled,
  })
  if (disabled) {
    return
  }
  const settings = useSettingsStore()
  const streamConfigUrl = computed(() => {
    if (settings.streamConfigUrl) {
      return settings.streamConfigUrl
    }
    if (!settings.sources.length) {
      return ''
    }
    const mainSource = settings.sources[0]
    const mainSourceUrl =
      typeof mainSource === 'string' ? mainSource : mainSource.source
    const srcUrl = new URL(mainSourceUrl)
    const m = srcUrl.pathname.match(/^\/\w+\/\d+_\w+\//)
    if (!m) {
      return ''
    }
    const path = m[0]
    const domain =
      srcUrl.hostname.includes('preprod') ||
      srcUrl.hostname.includes('gvideo.dev')
        ? 'player.preprod.gvideo.co'
        : 'player.gvideo.co'
    return `https://${domain}${path.replace(/\/$/, '')}/config.json`
  })
  const { data } = useFetch(streamConfigUrl.value)
  watch(
    () => data.value as GcoreStreamSettings | undefined,
    (s: GcoreStreamSettings | undefined) => {
      trace(`${T} Got stream settings`, { s })
      if (!s) {
        return
      }
      settings.setPlaybackType(s.playbackType)
      if (s.multisources.length) {
        for (const ms of s.multisources) {
          if (!ms.live) {
            continue
          }
          trace(`${T} found live source`, {
            id: ms.id,
            source: ms.source,
          })
          settings.setStreamId(ms.id)
          settings.setSources([ms.source])
          settings.setTitle(ms.title, ms.description)
          settings.setThumbnailsURL(ms.sprite)
          settings.setThumbnailsVTT(ms.vtt)
          settings.setPoster(ms.poster)
          break
        }
      }
      settings.setRealtimeStatsUrl(s.realtimeStats)
      // TODO logo, etc
    },
  )
}
