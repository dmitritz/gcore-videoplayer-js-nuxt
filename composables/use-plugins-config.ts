import { onBeforeMount } from 'vue'
import {
  Player,
  AudioTracks,
  BigMuteButton,
  BottomGear,
  ClapprStats,
  ClickToPause,
  Clips,
  ClosedCaptions,
  CmcdConfig,
  ContextMenu,
  DvrControls,
  ErrorScreen,
  Favicon,
  Logo,
  MediaControl,
  // MultiCamera,
  NerdStats,
  PictureInPicture,
  PlaybackRate,
  PlaybackStats,
  Poster,
  QualityLevels,
  SeekTime,
  Share,
  SkipTime,
  SourceController,
  SpinnerThreeBounce,
  Thumbnails,
  TokenRefreshPlugin,
  type PlayerPluginConstructor,
  // trace,
  VolumeFade,
  reportError,
} from '@gcorevideo/player'

import useSettingsStore from '../store/settings'
import { ExampleUI } from '../components/plugins/ExampleUI'
import { PlaybackSettings } from '../components/plugins/PlaybackSettings'
import type { PluginName } from '../types'

type Plugins = Partial<Record<PluginName, PlayerPluginConstructor>>
const _P: PlayerPluginConstructor[] = [
  AudioTracks,
  BigMuteButton,
  BottomGear,
  ClapprStats,
  CmcdConfig,
  NerdStats,
  ClickToPause,
  Clips,
  ClosedCaptions,
  ContextMenu,
  DvrControls,
  ErrorScreen,
  ExampleUI,
  Favicon,
  Logo,
  MediaControl,
  // MultiCamera,
  PictureInPicture,
  PlaybackRate,
  PlaybackSettings,
  PlaybackStats,
  Poster,
  QualityLevels,
  SeekTime,
  Share,
  SkipTime,
  SourceController,
  SpinnerThreeBounce,
  Thumbnails,
  TokenRefreshPlugin,
  VolumeFade,
]
const PLUGINS: Plugins = _P.reduce(
  (ps: Plugins, p: PlayerPluginConstructor) => {
    ps[p.prototype.name as PluginName] = p
    return ps
  },
  {},
) as Plugins

// const T = 'app.use-plugins-config'

const usePluginsConfig = (excludePlugins: PluginName[] = []) => {
  const settings = useSettingsStore()
  const { disabledPlugins } = usePluginsDeps()

  onBeforeMount(configurePlugins)
  onBeforeUnmount(() => {
    settings.plugins.forEach((name) => {
      if (excludePlugins.includes(name)) {
        return
      }
      const plugin = PLUGINS[name as PluginName]
      if (!plugin) {
        reportError(`Plugin ${name} not found`)
        return
      }
      Player.unregisterPlugin(plugin.prototype.name) // TODO or just name
    })
  })

  function configurePlugins() {
    getRegistrationOrder(settings.plugins).forEach((name) => {
      if (excludePlugins.includes(name)) {
        return
      }
      const plugin = PLUGINS[name as PluginName]
      if (plugin === undefined) {
        reportError
      }
      if (!plugin) {
        reportError(`Plugin ${name} not found`)
        return
      }
      if (!disabledPlugins.value.includes(name)) {
        Player.registerPlugin(plugin as PlayerPluginConstructor)
      }
    })
  }
}

export default usePluginsConfig
