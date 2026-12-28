import { useEffect, useState } from "react"
import { GCM_CUSTOM_CLIMATE_SCRIPT } from "@/model/climate/gcm/classification/custom-script"
import type {
	GcmCustomClimateMapRequest,
	GcmCustomClimateMapState,
} from "@/ui/gcm/types"

interface GcmCustomClimateResponse {
	request: GcmCustomClimateMapRequest
	result: GcmCustomClimateMapState["result"]
	error: string | null
	progress: number
}

export function useGcmCustomClimate(
	request: GcmCustomClimateMapRequest,
): GcmCustomClimateMapState {
	const [response, setResponse] = useState<GcmCustomClimateResponse | null>(
		null,
	)
	const { enabled, config, months, downscale, script } = request
	useEffect(() => {
		if (!enabled || !script || !downscale || months.length !== 12) return
		const controller = new AbortController()
		const activeRequest = { enabled, config, months, downscale, script }
		setResponse({
			request: activeRequest,
			result: null,
			error: null,
			progress: 0,
		})
		void GCM_CUSTOM_CLIMATE_SCRIPT.run({
			request: { config, months, downscale, script },
			signal: controller.signal,
			onProgress: (progress) => {
				if (!controller.signal.aborted)
					setResponse((current) =>
						current?.request === activeRequest
							? { ...current, progress }
							: current,
					)
			},
		}).then(
			(result) => {
				if (!controller.signal.aborted)
					setResponse({
						request: activeRequest,
						result,
						error: null,
						progress: 100,
					})
			},
			(error: unknown) => {
				if (!controller.signal.aborted)
					setResponse({
						request: activeRequest,
						result: null,
						error: error instanceof Error ? error.message : String(error),
						progress: 0,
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
		pending:
			ready &&
			(!current || (response.result === null && response.error === null)),
		error: current ? response.error : null,
		progress: current ? response.progress : 0,
	}
}
