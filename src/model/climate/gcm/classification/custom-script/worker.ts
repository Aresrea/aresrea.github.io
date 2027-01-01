import type {
	GcmCustomClimateExtremeRequest,
	GcmCustomClimateInput,
	GcmCustomClimateLegendEntry,
	GcmCustomClimateMessage,
	GcmCustomClimateRequest,
	GcmCustomClimateResult,
} from "@/model/climate/gcm/classification/custom-script/types"
import { GCM_DOWNSCALE } from "@/model/climate/gcm/downscale"
import { GCM_FIELDS } from "@/model/climate/gcm/fields"

const PYODIDE_BASE_URL = "https://cdn.jsdelivr.net/pyodide/v0.29.5/full/"

interface PyodideRuntime {
	globals: {
		set(name: string, value: unknown): void
	}
	runPythonAsync(source: string): Promise<unknown>
}

interface PyodideModule {
	loadPyodide(options: { indexURL: string }): Promise<PyodideRuntime>
}

function interpolateExtreme({
	downscale,
	snapshot,
	smoothAir,
	temperature,
	field,
}: GcmCustomClimateExtremeRequest): Float32Array {
	const air = GCM_FIELDS.values({ snapshot, mode: "airTemperature" })
	const surface = GCM_FIELDS.values({ snapshot, mode: "surfaceTemperature" })
	const adjusted = GCM_FIELDS.field({ snapshot, field }).map(
		(value, point) => value - 273.15 + air[point] - surface[point],
	)
	return GCM_DOWNSCALE.interpolate({ downscale, values: adjusted }).map(
		(value, point) => value + temperature[point] - smoothAir[point],
	)
}

function input(request: GcmCustomClimateRequest): GcmCustomClimateInput {
	const { config, months, downscale } = request
	if (months.length !== 12)
		throw new Error("Custom climate scripts require 12 monthly averages")
	const monthDays = config.yearDays / 12
	if (!Number.isFinite(monthDays) || monthDays <= 0)
		throw new Error("Climate scripts require a positive year length")
	const ordered = months.toSorted((a, b) => a.month - b.month)
	if (new Set(ordered.map(({ month }) => month)).size !== 12)
		throw new Error("Custom climate scripts require one average for each month")
	const airMonthly = ordered.map(({ snapshot }) =>
		GCM_FIELDS.values({ snapshot, mode: "airTemperature" }),
	)
	const smoothAirMonthly = airMonthly.map((values) =>
		GCM_DOWNSCALE.interpolate({ downscale, values }),
	)
	const temperatureMonthly = airMonthly.map((values) =>
		GCM_DOWNSCALE.temperature({
			downscale,
			values,
		}),
	)
	const surfaceTemperatureMonthly = ordered.map(({ snapshot }) =>
		GCM_DOWNSCALE.temperature({
			downscale,
			values: GCM_FIELDS.values({ snapshot, mode: "surfaceTemperature" }),
		}),
	)
	const minimumTemperature = ordered.map(({ snapshot }, month) =>
		interpolateExtreme({
			downscale,
			snapshot,
			smoothAir: smoothAirMonthly[month],
			temperature: temperatureMonthly[month],
			field: "surfaceTemperatureMin",
		}),
	)
	const maximumTemperature = ordered.map(({ snapshot }, month) =>
		interpolateExtreme({
			downscale,
			snapshot,
			smoothAir: smoothAirMonthly[month],
			temperature: temperatureMonthly[month],
			field: "surfaceTemperatureMax",
		}),
	)
	const precipitationMonthly = ordered.map(({ snapshot }) =>
		GCM_DOWNSCALE.interpolate({
			downscale,
			values: GCM_FIELDS.values({ snapshot, mode: "precipitation" }),
		}).map((rate) => Math.max(0, rate) * monthDays),
	)
	const srad = ordered.map(({ snapshot }) =>
		GCM_DOWNSCALE.interpolate({
			downscale,
			values: GCM_FIELDS.values({ snapshot, mode: "surfaceShortwave" }),
		}),
	)
	const surfaceLongwave = ordered.map(({ snapshot }) =>
		GCM_DOWNSCALE.interpolate({
			downscale,
			values: GCM_FIELDS.values({ snapshot, mode: "surfaceLongwave" }),
		}),
	)
	const actualEvapotranspirationMonthly = ordered.map(({ snapshot }) =>
		GCM_DOWNSCALE.interpolate({
			downscale,
			values: GCM_FIELDS.values({ snapshot, mode: "evaporation" }),
		}).map((rate) => Math.max(0, rate) * monthDays),
	)
	const snowDepthMonthly = ordered.map(({ snapshot }) =>
		GCM_DOWNSCALE.interpolate({
			downscale,
			values: GCM_FIELDS.values({ snapshot, mode: "snowDepth" }),
		}),
	)
	const netSurfaceRadiationMonthly = srad.map((values, month) =>
		values.map((value, point) => value + surfaceLongwave[month][point]),
	)
	const relativeHumidityMonthly = ordered.map(({ snapshot }) =>
		GCM_DOWNSCALE.interpolate({
			downscale,
			values: GCM_FIELDS.values({ snapshot, mode: "relativeHumidity" }),
		}),
	)
	const surfacePressureMonthly = ordered.map(({ snapshot }) =>
		GCM_DOWNSCALE.interpolate({
			downscale,
			values: GCM_FIELDS.values({ snapshot, mode: "surfacePressure" }),
		}),
	)
	const windSpeedMonthly = ordered.map(({ snapshot }) =>
		GCM_DOWNSCALE.interpolate({
			downscale,
			values: GCM_FIELDS.values({ snapshot, mode: "wind" }),
		}),
	)
	const soilTemperatureAvailable = GCM_FIELDS.hasField({
		snapshot: ordered[0].snapshot,
		field: "soilTemperature",
	})
	const soilTemperatureMonthly = soilTemperatureAvailable
		? ordered.map(({ snapshot }) =>
				GCM_DOWNSCALE.interpolate({
					downscale,
					values: GCM_FIELDS.field({ snapshot, field: "soilTemperature" }),
				}).map((temperature) => temperature - 273.15),
			)
		: ordered.map(() =>
				new Float32Array(downscale.width * downscale.height).fill(Number.NaN),
			)
	const vegetationDensityMonthly = ordered.map(({ snapshot }) =>
		GCM_DOWNSCALE.interpolate({
			downscale,
			values: GCM_FIELDS.values({ snapshot, mode: "forestCover" }),
		}),
	)
	const seaIceMonthly = ordered.map(({ snapshot }) =>
		GCM_DOWNSCALE.interpolate({
			downscale,
			values: GCM_FIELDS.values({ snapshot, mode: "seaIce" }),
		}),
	)
	const isOcean = Uint8Array.from(downscale.land, (isLand) =>
		isLand === 0 ? 1 : 0,
	)
	const iceCoverMonthly = seaIceMonthly.map((seaIce, month) =>
		seaIce.map((cover, point) =>
			Math.min(
				100,
				Math.max(
					0,
					isOcean[point]
						? Math.max(cover, snowDepthMonthly[month][point] * 10)
						: snowDepthMonthly[month][point] * 10,
				),
			),
		),
	)
	const minimumOceanIce = new Float32Array(downscale.width * downscale.height)
	const maximumOceanIce = new Float32Array(downscale.width * downscale.height)
	const minimumIceCover = new Float32Array(downscale.width * downscale.height)
	const maximumIceCover = new Float32Array(downscale.width * downscale.height)
	for (let point = 0; point < minimumOceanIce.length; point++) {
		minimumIceCover[point] = Infinity
		minimumOceanIce[point] = isOcean[point] ? Infinity : 0
		for (const month of iceCoverMonthly) {
			minimumIceCover[point] = Math.min(minimumIceCover[point], month[point])
			maximumIceCover[point] = Math.max(maximumIceCover[point], month[point])
			if (isOcean[point]) {
				minimumOceanIce[point] = Math.min(minimumOceanIce[point], month[point])
				maximumOceanIce[point] = Math.max(maximumOceanIce[point], month[point])
			}
		}
	}
	return {
		width: downscale.width,
		height: downscale.height,
		yearDays: config.yearDays,
		isOcean,
		temperatureMonthly,
		averageTemperatureMonthly: temperatureMonthly,
		surfaceTemperatureMonthly,
		minSurfaceTemperatureMonthly: minimumTemperature.map((values, month) =>
			values.map(
				(value, point) =>
					value +
					surfaceTemperatureMonthly[month][point] -
					temperatureMonthly[month][point],
			),
		),
		maxSurfaceTemperatureMonthly: maximumTemperature.map((values, month) =>
			values.map(
				(value, point) =>
					value +
					surfaceTemperatureMonthly[month][point] -
					temperatureMonthly[month][point],
			),
		),
		minT: minimumTemperature,
		maxT: maximumTemperature,
		precipitationMonthly,
		srad,
		actualEvapotranspirationMonthly,
		snowDepthMonthly,
		netSurfaceRadiationMonthly,
		relativeHumidityMonthly,
		surfacePressureMonthly,
		windSpeedMonthly,
		soilTemperatureMonthly,
		soilTemperatureAvailable,
		vegetationDensityMonthly,
		minOceanIce: minimumOceanIce,
		maxOceanIce: maximumOceanIce,
		minIceCover: minimumIceCover,
		maxIceCover: maximumIceCover,
	}
}

function validateLegend(value: unknown): GcmCustomClimateLegendEntry[] {
	if (!Array.isArray(value) || value.length === 0)
		throw new Error("Climate script must return a non-empty legend")
	const ids = new Set<number>()
	return value.map((entry: unknown) => {
		if (!entry || typeof entry !== "object")
			throw new Error("Climate script returned an invalid legend entry")
		const candidate = entry as Record<string, unknown>
		const color = candidate.color
		if (
			!Number.isInteger(candidate.id) ||
			(candidate.id as number) < 0 ||
			(candidate.id as number) > 4_294_967_295 ||
			typeof candidate.code !== "string" ||
			candidate.code.length === 0 ||
			typeof candidate.name !== "string" ||
			candidate.name.length === 0 ||
			(candidate.mapName !== undefined &&
				(typeof candidate.mapName !== "string" ||
					candidate.mapName.length === 0)) ||
			!Array.isArray(color) ||
			color.length !== 3 ||
			!color.every(
				(channel) =>
					typeof channel === "number" &&
					Number.isFinite(channel) &&
					channel >= 0 &&
					channel <= 1,
			)
		)
			throw new Error("Climate script returned an invalid legend entry")
		const id = candidate.id as number
		if (ids.has(id))
			throw new Error("Climate script returned duplicate class IDs")
		ids.add(id)
		return {
			id,
			code: candidate.code,
			name: candidate.name,
			mapName:
				typeof candidate.mapName === "string"
					? candidate.mapName
					: candidate.name,
			color: color as [number, number, number],
		}
	})
}

function validateResult(
	value: unknown,
	{ width, height }: GcmCustomClimateInput,
): GcmCustomClimateResult {
	if (!value || typeof value !== "object")
		throw new Error("Climate script must return classes and a legend")
	const result = value as Record<string, unknown>
	const rawClasses = result.classes
	if (
		!Array.isArray(rawClasses) &&
		(!ArrayBuffer.isView(rawClasses) || rawClasses instanceof DataView)
	)
		throw new Error(
			"Climate script classes must be an array of unsigned 32-bit IDs",
		)
	const classValues = Array.from(rawClasses as ArrayLike<number>)
	if (classValues.length !== width * height)
		throw new Error(
			"Climate script must return one class per downscaled grid cell",
		)
	if (
		classValues.some(
			(classId) =>
				!Number.isInteger(classId) || classId < 0 || classId > 4_294_967_295,
		)
	)
		throw new Error("Climate script class IDs must be unsigned 32-bit integers")
	const classes = Uint32Array.from(classValues)
	const legend = validateLegend(result.legend)
	const knownIds = new Set(legend.map(({ id }) => id))
	if (classes.some((classId) => !knownIds.has(classId)))
		throw new Error("Climate script classes must all have a legend entry")
	return { width, height, classes, legend }
}

async function executeJavaScript(
	source: string,
	climate: GcmCustomClimateInput,
	reportProgress: (percentage: number) => void,
): Promise<unknown> {
	const execute = new Function(
		"input",
		"reportProgress",
		`"use strict"; return (async () => { ${source}\n })()`,
	) as (
		input: GcmCustomClimateInput,
		reportProgress: (percentage: number) => void,
	) => Promise<unknown>
	return execute(climate, reportProgress)
}

async function executePython(
	source: string,
	climate: GcmCustomClimateInput,
	reportProgress: (percentage: number) => void,
): Promise<unknown> {
	const moduleUrl = `${PYODIDE_BASE_URL}pyodide.mjs`
	const pyodideModule = (await import(
		/* @vite-ignore */ moduleUrl
	)) as PyodideModule
	const pyodide = await pyodideModule.loadPyodide({
		indexURL: PYODIDE_BASE_URL,
	})
	const pythonInput = {
		width: climate.width,
		height: climate.height,
		yearDays: climate.yearDays,
		isOcean: Array.from(climate.isOcean),
		temperatureMonthly: climate.temperatureMonthly.map((month) =>
			Array.from(month),
		),
		averageTemperatureMonthly: climate.averageTemperatureMonthly.map((month) =>
			Array.from(month),
		),
		surfaceTemperatureMonthly: climate.surfaceTemperatureMonthly.map((month) =>
			Array.from(month),
		),
		minSurfaceTemperatureMonthly: climate.minSurfaceTemperatureMonthly.map(
			(month) => Array.from(month),
		),
		maxSurfaceTemperatureMonthly: climate.maxSurfaceTemperatureMonthly.map(
			(month) => Array.from(month),
		),
		minT: climate.minT.map((month) => Array.from(month)),
		maxT: climate.maxT.map((month) => Array.from(month)),
		precipitationMonthly: climate.precipitationMonthly.map((month) =>
			Array.from(month),
		),
		srad: climate.srad.map((month) => Array.from(month)),
		actualEvapotranspirationMonthly:
			climate.actualEvapotranspirationMonthly.map((month) => Array.from(month)),
		snowDepthMonthly: climate.snowDepthMonthly.map((month) =>
			Array.from(month),
		),
		netSurfaceRadiationMonthly: climate.netSurfaceRadiationMonthly.map(
			(month) => Array.from(month),
		),
		relativeHumidityMonthly: climate.relativeHumidityMonthly.map((month) =>
			Array.from(month),
		),
		surfacePressureMonthly: climate.surfacePressureMonthly.map((month) =>
			Array.from(month),
		),
		windSpeedMonthly: climate.windSpeedMonthly.map((month) =>
			Array.from(month),
		),
		soilTemperatureMonthly: climate.soilTemperatureMonthly.map((month) =>
			Array.from(month),
		),
		soilTemperatureAvailable: climate.soilTemperatureAvailable,
		vegetationDensityMonthly: climate.vegetationDensityMonthly.map((month) =>
			Array.from(month),
		),
		minOceanIce: Array.from(climate.minOceanIce),
		maxOceanIce: Array.from(climate.maxOceanIce),
		minIceCover: Array.from(climate.minIceCover),
		maxIceCover: Array.from(climate.maxIceCover),
	}
	pyodide.globals.set("_climate_input_json", JSON.stringify(pythonInput))
	pyodide.globals.set("_report_custom_climate_progress", reportProgress)
	const output = await pyodide.runPythonAsync(
		`${source}
import json
def report_progress(percentage):
    _report_custom_climate_progress(percentage)
json.dumps(classify(json.loads(_climate_input_json)))`,
	)
	return JSON.parse(String(output))
}

async function run({
	request,
	resultPort,
	progressPort,
}: GcmCustomClimateMessage): Promise<void> {
	try {
		progressPort.postMessage(1)
		const climate = input(request)
		progressPort.postMessage(5)
		const reportProgress = (percentage: number) => {
			if (!Number.isFinite(percentage)) return
			const bounded = Math.min(100, Math.max(0, percentage))
			progressPort.postMessage(5 + (bounded * 95) / 100)
		}
		const result =
			request.script.language === "python"
				? await executePython(request.script.source, climate, reportProgress)
				: await executeJavaScript(
						request.script.source,
						climate,
						reportProgress,
					)
		const validated = validateResult(result, climate)
		progressPort.postMessage(100)
		resultPort.postMessage(validated)
	} catch (error) {
		resultPort.postMessage({
			error: error instanceof Error ? error.message : String(error),
		})
	}
}

self.onmessage = ({ data }: MessageEvent<GcmCustomClimateMessage>) => {
	void run(data)
}
