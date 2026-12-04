<template>
  <nuxt-layout>
    <template #header>
      <reference-links>
        <a
          href="https://api.gcore.com/docs/streaming#section/Introduction"
          target="_blank"
          >Streaming API reference</a
        >
        <a
          href="https://gcore.com/docs/streaming-platform/live-streaming/webrtc-to-hls-transcoding#webrtc-ingest-and-transcoding-to-hlsdash"
          target="_blank"
          title="Gcore Streaming API WebRTC to HLS"
          >WebRTC to HLS</a
        >
      </reference-links>
    </template>
    <div class="source-settings w-full px-2">
      <sources-settings />
      <logo-settings />
      <thumbnails-block />
      <clips-settings />
    </div>
  </nuxt-layout>
</template>

<script lang="ts" setup>
</script>

<style lang="css" scoped>
@import 'tailwindcss';

pre {
  word-wrap: break-word;
  overflow-y: auto;
  max-height: var(--content-height);
}

@media (min-width: 1024px) {
  .source-settings {
    --form-height: 150px;
  }

  pre {
    max-height: calc(var(--content-height) - var(--form-height));
  }
}
</style>
