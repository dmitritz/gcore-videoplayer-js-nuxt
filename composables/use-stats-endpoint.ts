import {
  type PlaybackStatsReport,
  type PlaybackType,
  reportError,
  trace,
} from '@gcorevideo/player'
import useSettingsStore from '~/store/settings'

enum GcoreRealtimeStatsEvent {
  INIT = 'init',
  START = 'start',
  WATCH = 'watch',
  HEATMAP = 'heatmap',
}

export type GcoreStreamStatsInfo = {
  streamId: number
  uniqueId: string
}

const T = 'useStatsEndpoint'

type HeatmapSender = (data: PlaybackStatsReport, time: number) => void

export default function useStatsEndpoint() {
  trace(`${T} enter`)
  const settings = useSettingsStore()
  const sp = ref<Promise<WebSocket> | null>(null)
  const sendHeatmap = computed<HeatmapSender>(() => {
    trace(`${T} socket has changed`, {
      available: !!sp.value,
    })
    if (!sp.value) {
      return () => {}
    }
    const p = sp.value
    return (data: PlaybackStatsReport, time: number) => {
      trace(`${T} send`, {
        data,
        time,
        type: settings.playbackType,
        streamId: settings.streamId,
      })
      p.then((s) =>
        s.send(
          JSON.stringify(
            buildHeatmapRecord(
              data,
              time,
              settings.streamId,
              settings.visitorId,
              settings.playbackType || 'vod',
            ),
          ),
        ),
      ).catch((error: Error) => {
        reportError(error)
      })
    }
  })
  const close = computed<VoidFunction>(() => {
    if (!sp.value) {
      return () => {}
    }
    const p = sp.value
    return () => {
      p.then((s: WebSocket) => s.close())
      sp.value = null
    }
  })

  watch(
    () => settings.realtimeStatsUrl,
    (url: string) => {
      trace(`${T} settings.realtimeStatsUrl has changed`, {
        value: settings.realtimeStatsUrl,
      })

      if (!url) {
        sp.value = null
        return
      }

      sp.value = openSocket(url)
    },
  )

  function openSocket(url: string): Promise<WebSocket> {
    return new Promise<WebSocket>((resolve, reject) => {
      const socket = new WebSocket(url)
      socket.onopen = () => resolve(socket)
      socket.onerror = (error) => reject(error)
    })
  }

  return {
    sendHeatmap,
    close,
  }
}

function buildHeatmapRecord(
  data: PlaybackStatsReport,
  time: number,
  streamId: number,
  uniqueId: string,
  type: PlaybackType,
) {
  return {
    event: GcoreRealtimeStatsEvent.HEATMAP,
    uniq_id: uniqueId,
    stream_id: streamId,
    timestamp: Math.floor(time),
    lags: data.rebuffers,
    buffering: data.rebufferingTime,
    type,
  }
}
