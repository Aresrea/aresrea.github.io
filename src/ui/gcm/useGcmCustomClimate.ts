import { useEffect, useState } from "react"
import { GCM_CUSTOM_CLIMATE_SCRIPT } from "@/model/climate/gcm/classification/custom-script"
import type { GcmCustomClimateResult } from "@/model/climate/gcm/classification/custom-script/types"
import type { GcmCustomClimateMapRequest } from "@/ui/gcm/types"

interface GcmCustomClimateResponse {
	request: GcmCustomClimateMapRequest
	result: GcmCustomClimateResult | null
	error: string | null
}

export function useGcmCustomClimate(request: GcmCustomClimateMapRequest): {
	result: GcmCustomClimateResult | null
	pending: boolean
	error: string | null
} {
	const [response, setResponse] = useState<GcmCustomClimateResponse | null>(
		null,
	)
	const { enabled, config, months, downscale, script } = request
	useEffect(() => {
		if (!enabled || !script || !downscale || months.length !== 12) return
		const controller = new AbortController()
		const activeRequest = { enabled, config, months, downscale, script }
		void GCM_CUSTOM_CLIMATE_SCRIPT.run({
			request: { config, months, downscale, script },
			signal: controller.signal,
		}).then(
			(result) => {
				if (!controller.signal.aborted)
					setResponse({ request: activeRequest, result, error: null })
			},
			(error: unknown) => {
				if (!controller.signal.aborted)
					setResponse({
						request: activeRequest,
						result: null,
						error: error instanceof Error ? error.message : String(error),
					})
			},
		)
		return () => controller.abort()
	}, [enabled, config, months, downscale, script])
	const current =
		response?.request.enabled === enabled &&
		response.request.config === config &&
		response.request.months === months &&
		response.request.downscale === downscale &&
		response.request.script === script
	const ready = Boolean(enabled && script && downscale && months.length === 12)
	return {
		result: current ? response.result : null,
		pending: ready && !current,
		error: current ? response.error : null,
	}
}
