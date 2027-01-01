import type { GcmMonthlyMean } from "@/model/climate/gcm/averages/types"
import type { GcmDownscaleGrid } from "@/model/climate/gcm/downscale/types"
import type { GcmConfig, GcmSnapshot } from "@/model/climate/gcm/types"
import type { RgbColor } from "@/model/shared/color/color-palettes/types"

export type GcmCustomClimateLanguage = "javascript" | "python"

export interface GcmCustomClimateScript {
	name: string
	source: string
	language: GcmCustomClimateLanguage
}

export interface GcmCustomClimateLegendEntry {
	id: number
	code: string
	name: string
	// [JUSTIFICATION] Existing scripts only provide the legend name.
	mapName?: string
	color: RgbColor
}

export interface GcmCustomClimateRequest {
	config: GcmConfig
	months: ReadonlyArray<GcmMonthlyMean>
	downscale: GcmDownscaleGrid
	script: GcmCustomClimateScript
}

export interface GcmCustomClimateInput {
	width: number
	height: number
	yearDays: number
	isOcean: Uint8Array
	temperatureMonthly: Float32Array[]
	averageTemperatureMonthly: Float32Array[]
	surfaceTemperatureMonthly: Float32Array[]
	minSurfaceTemperatureMonthly: Float32Array[]
	maxSurfaceTemperatureMonthly: Float32Array[]
	minT: Float32Array[]
	maxT: Float32Array[]
	precipitationMonthly: Float32Array[]
	srad: Float32Array[]
	actualEvapotranspirationMonthly: Float32Array[]
	snowDepthMonthly: Float32Array[]
	netSurfaceRadiationMonthly: Float32Array[]
	relativeHumidityMonthly: Float32Array[]
	surfacePressureMonthly: Float32Array[]
	windSpeedMonthly: Float32Array[]
	soilTemperatureMonthly: Float32Array[]
	soilTemperatureAvailable: boolean
	vegetationDensityMonthly: Float32Array[]
	minOceanIce: Float32Array
	maxOceanIce: Float32Array
	minIceCover: Float32Array
	maxIceCover: Float32Array
}

export interface GcmCustomClimateScriptRun {
	request: GcmCustomClimateRequest
	signal: AbortSignal
	onProgress: (percentage: number) => void
}

export interface GcmCustomClimateExtremeRequest {
	downscale: GcmDownscaleGrid
	snapshot: GcmSnapshot
	smoothAir: Float32Array
	temperature: Float32Array
	field: "surfaceTemperatureMin" | "surfaceTemperatureMax"
}

export interface GcmCustomClimateResult {
	width: number
	height: number
	classes: Uint32Array
	legend: ReadonlyArray<GcmCustomClimateLegendEntry>
}

export interface GcmCustomClimateMessage {
	request: GcmCustomClimateRequest
	resultPort: MessagePort
	progressPort: MessagePort
}
