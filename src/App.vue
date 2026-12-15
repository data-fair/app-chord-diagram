<template>
  <v-app>
    <v-main>
      <chord-diagram
        v-if="!cannotRender"
        class="chord-app"
      />
      <df-application-error
        v-else-if="errorText"
        kind="incompleteConfig"
        :detail="errorText"
      />
      <df-application-error
        v-else-if="missingField"
        kind="fieldNotFound"
        :field="missingField.label || missingField.key"
      />
    </v-main>
    <df-ui-notif />
  </v-app>
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent, nextTick, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import DfApplicationError from '@data-fair/lib-vuetify/application-error.vue'
import DfUiNotif from '@data-fair/lib-vuetify/ui-notif.vue'
import { useConfig } from '@/composables/config'

const { t, te } = useI18n()
const { error, missingField } = useConfig()
const cannotRender = computed(() => !!error.value || !!missingField.value)

const errorText = computed(() => {
  if (!error.value) return undefined
  return te(error.value) ? t(error.value) : error.value
})

const ChordDiagram = defineAsyncComponent(() => import('@/components/ChordDiagram.vue'))

// immediate capture even on an invalid config: the service waits for triggerCapture
watch(cannotRender, async (value) => {
  if (value) {
    await nextTick()
    window.triggerCapture?.()
  }
}, { immediate: true })
</script>

<i18n lang="yaml">
fr:
  noConfig: Il n'y a pas de configuration définie
  noDataset: Veuillez sélectionner une source de données
  noSourceField: Veuillez sélectionner la colonne source
  noTargetField: Veuillez sélectionner la colonne cible
en:
  noConfig: No configuration defined
  noDataset: Please select a data source
  noSourceField: Please select the source column
  noTargetField: Please select the target column
</i18n>

<style scoped>
.chord-app {
  height: 100%;
}
</style>
