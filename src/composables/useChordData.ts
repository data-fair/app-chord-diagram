import type { ChordMatrix } from '@/utils/matrix'
import type { ValuesAggResponse } from '@/utils/matrix'
import { computed, watch } from 'vue'
import { useFetch } from '@data-fair/lib-vue/fetch.js'
import { getErrorMsg, useUiNotif } from '@data-fair/lib-vue/ui-notif.js'
import { useConceptFilters } from '@data-fair/lib-vue/concept-filters.js'
import { filters2params } from '@data-fair/lib-utils/filters/index.js'
import reactiveSearchParams from '@data-fair/lib-vue/reactive-search-params-global.js'
import { useConfig } from './config'
import { buildChordMatrix } from '@/utils/matrix'

export function useChordData () {
  const { config, dataset, datasetUrl, finalizedAt, staticFilters } = useConfig()
  const { sendUiNotif } = useUiNotif()

  const conceptFilters = useConceptFilters(reactiveSearchParams, dataset.value?.id)

  const sourceKey = computed(() => config.value.sourceField?.key)
  const targetKey = computed(() => config.value.targetField?.key)

  // null url as long as the config is incomplete: useFetch stays inactive
  const url = computed(() =>
    (datasetUrl.value && sourceKey.value && targetKey.value)
      ? `${datasetUrl.value}/values_agg`
      : null)

  const query = computed(() => ({
    field: `${sourceKey.value};${targetKey.value}`,
    // two levels of buckets (source then target), capped at the number of nodes
    agg_size: `${config.value.maxNodes ?? 20};${config.value.maxNodes ?? 20}`,
    finalizedAt: finalizedAt.value,
    ...filters2params(staticFilters.value),
    ...conceptFilters
  }))

  const { data, loading, error } = useFetch<ValuesAggResponse>(url, { query, notifError: false })

  const datasetNotFound = computed(() => error.value?.status === 404)

  // fleet convention (see app-charts): the details of a failure go to a global
  // notification, the visualization area only shows that there is nothing to draw
  watch(error, (e) => {
    if (e && !datasetNotFound.value) sendUiNotif({ type: 'error', msg: getErrorMsg(e) })
  })

  const chordMatrix = computed<ChordMatrix>(() =>
    buildChordMatrix(data.value ?? {}, {
      maxNodes: config.value.maxNodes,
      nodeSort: config.value.nodeSort
    }))

  return { chordMatrix, loading, dataError: error, datasetNotFound }
}
