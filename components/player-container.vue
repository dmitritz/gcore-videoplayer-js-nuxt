<template>
  <div class="relative">
    <div
      class="video-container-wrap bg-black text-white relative"
      :class="{ 'full-page': fullPage }"
    >
      <div ref="container" class="video-container absolute"></div>
    </div>
    <span
      class="absolute inset-1/2 text-white w-20 text-center text-sm no-source"
      v-if="noSource"
      >Source not configured</span
    >
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { $ } from '@clappr/core'
import {
  MediaControl,
  Player,
  type PlayerConfig,
  PlayerEvent,
  trace,
} from '@gcorevideo/player'

import useSettingsStore from '../store/settings'
import { SPEEDTEST_SERVERS } from '../constants'
import strings from '~/assets/strings.json'
import gcoreSvg from '~/assets/img/gcore_orange_001.svg'
import usePluginsConfig from '~/composables/use-plugins-config'
import type { PluginName } from '~/types'
import { getLogoOptions } from '~/utils/plugins'

const T = 'player-container'

const props = defineProps<{
  options?: Partial<PlayerConfig>
  excludePlugins?: PluginName[]
  fullPage?: boolean
}>()
const emit = defineEmits<{
  init: [Player]
}>()

const container = ref<HTMLDivElement | null>(null)
const settings = useSettingsStore()
const noSource = computed(() => !settings.sources.length)

const mediaControlSettings = MediaControl.extendSettings({
  left: ['dvr', 'clips'],
  right: ['*'],
})

useStreamConfig()

const stats = useStatsEndpoint()

const config = computed(() =>
  $.extend(
    true,
    {
      autoPlay: settings.autoplay,
      dash: $.extend(
        true,
        {
          streaming: {
            retryAttempts: {
              MPD: 10,
              IndexSegment: 10,
              InitializationSegment: 10,
            },
          },
        },
        settings.dash,
      ),
      debug: settings.debug,
      mute: settings.mute,
      width: '100%',
      height: '100%',
      // language: "en", // strings plugin
      loop: settings.loop,
      playback: {
        hlsjsConfig: {
          lowLatencyMode: true,
        },
        recycleVideo: !!settings.recycleVideo,
      },
      playbackType: settings.playbackType,
      priorityTransport: settings.priorityTransport,
      sources: settings.sources,
      clapprNerdStats: {
        speedTestServers: SPEEDTEST_SERVERS,
      },
      clips: {
        text: settings.clips,
      },
      contextMenu: {
        options: [
          {
            // label: 'Join us',
            labelKey: 'joinus',
            icon: `<img src="${gcoreSvg}" />`,
            name: 'joinus',
            handler() {
              window.open('https://gcore.com/', '_blank')
            },
          },
        ],
      },
      design: {
        // media_control
        background_color: 'rgba(0,0,0,1.0)',
        foreground_color: 'rgba(255,255,255,1)',
        hover_color: 'rgba(239,144,71,1)',
        text_color: 'rgba(255,255,255,1)',
      },
      errorScreen: {
        reloadOnError: false,
      },
      // disableClickOnPause: true, // vast_ads
      // disableMediaControl: true, // disable_controls, ...
      // embed: true, // share plugin
      mediaControl: mediaControlSettings,
      // hideMediaControlDelay: 3600000,
      faviconColor: '#000',
      // fullscreenDisable: true, // media_control
      levelSelector: {
        labels: {
          '2160': '4K',
          '1080': 'Full HD',
          '720': 'HD',
        },
        restrictResolution: settings.restrictResolution,
      },
      logo: getLogoOptions(settings.logo),
      multisourcesMode: 'show_all', // multi_camera
      playbackSettings: {
        restrictResolution: settings.restrictResolution,
      },
      poster: {
        url: settings.poster,
        showOnError: false,
      },
      spinner: {
        // showOnError: true,
        showOnError: false,
        // showOnStart: true,
      },
      // shareURL: "https://gvideo.co", // share plugin
      subtitles: {
        // language: 'en',
        // language: 'zh',
        language: 'none',
        // mode: 'native',
      },
      thumbnails: {
        // backdropHeight: settings.thumbnails.backdropHeight,
        backdropMinOpacity: 0.9,
        backdropMaxOpacity: 0.99,
        // spotlightHeight: settings.thumbnails.spotlightHeight || 100,
        spotlightHeight: 100,
        vtt: settings.thumbnails.vtt,
        sprite: settings.thumbnails.sprite,
      },
      strings,
    },
    props.options,
  ),
)

let player: Player | undefined

let rob: ReturnType<typeof useResizeObserver> | undefined

usePluginsConfig(props.excludePlugins)

onMounted(() => {
  if (!settings.sources.length) {
    return
  }
  player = new Player(config.value)
  emit('init', player)

  rob = useResizeObserver(({ width, height }) => {
    player?.resize({ width, height })
  })

  const cancel: [VoidFunction] = []

  setTimeout(() => {
    if (!container.value) {
      return
    }
    player?.destroy()
    player?.attachTo(container.value)
    rob?.start(container.value)
  }, 0)

  if (settings.plugins.includes('playback_stats')) {
    cancel.push(runStats(player))
  }

  return () => {
    cancel.forEach(cb => cb())
  }
})

onBeforeUnmount(() => {
  rob?.stop()
  player?.destroy()
  stats.close.value()
})

watch(config, (newConfig) => {
  if (!newConfig.sources.length) {
    return
  }
  player?.configure(newConfig)
  if (container.value) {
    player?.destroy()
    player?.attachTo(container.value)
  }
})

function runStats(player: Player): VoidFunction {
  trace(`${T} runStats`)
  const WATCH_CUTOFF = 5
  const HEATMAP_INTERVAL = 30_000
  let lastHeatmapTime: DOMHighResTimeStamp = 0
  let watchSent = false
  let ended = false
  player.on(PlayerEvent.TimeUpdate, ({ current }) => {
    const mediaControl = player.getPlugin('media_control')
    const playbackStats = player.getPlugin('playback_stats')
    const time = performance.now()
    const playbackType = settings.playbackType
    trace(`${T} on timeupdate`, { current, lastHeatmapTime, playbackType, watchSent })
    if (!watchSent && current >= WATCH_CUTOFF) {
      // statsSender.sendWatch(playbackType)
      // TODO
      watchSent = true
    }
    if (playbackType !== 'vod') {
      return
    }
    if (!lastHeatmapTime || time - lastHeatmapTime >= HEATMAP_INTERVAL) {
      stats.sendHeatmap.value(playbackStats.getStats(), current)
      lastHeatmapTime = time
    }
  })
  player.on(PlayerEvent.Ended, () => {
    if (ended) {
      return
    }
    trace(`${T} stream ended, sending watch record`)
    ended = true
    lastHeatmapTime = 0
    watchSent = false
    const mediaControl = player.getPlugin('media_control')
    const playbackStats = player.getPlugin('playback_stats')
    const playbackType = mediaControl.playback.getPlaybackType()
    stats.sendHeatmap.value(playbackStats.getStats(), player.getDuration())
  })
  return () => {
    trace(`${T} runStats cancelled`)
  }
}
</script>

<style lang="css" scoped>
@reference '~/assets/css/main.css';

.video-container-wrap {
  width: 100%;
  height: 0;
  padding-bottom: 56.25%;
}

.video-container-wrap.full-page {
  padding-bottom: 0;
  height: 100vh;
}

.video-container {
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
}
</style>
