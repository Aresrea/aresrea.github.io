import type {
	GcmCustomClimateLegendEntry,
	GcmCustomClimateMessage,
	GcmCustomClimateRequest,
	GcmCustomClimateResult,
} from "@/model/climate/gcm/classification/custom-script/types"
import { GCM_DOWNSCALE } from "@/model/climate/gcm/downscale"
import { GCM_FIELDS } from "@/model/climate/gcm/fields"

const PYODIDE_BASE_URL = "https://cdn.jsdelivr.net/pyodide/v0.29.5/full/"

interface ClimateScriptInput {
	width: number
	height: number
	temperatureMonthly: Float32Array[]
	precipitationMonthly: Float32Array[]
}

interface PyodideRuntime {
	globals: {
		set(name: string, value: string): void
	}
	runPythonAsync(source: string): Promise<unknown>
}

interface PyodideModule {
	loadPyodide(options: { indexURL: string }): Promise<PyodideRuntime>
}

function input(request: GcmCustomClimateRequest): ClimateScriptInput {
	const { config, months, downscale } = request
	if (months.length !== 12)
		throw new Error("Custom climate scripts require 12 monthly averages")
	const monthDays = config.yearDays / 12
	if (!Number.isFinite(monthDays) || monthDays <= 0)
		throw new Error("Climate scripts require a positive year length")
	const ordered = months.toSorted((a, b) => a.month - b.month)
	if (new Set(ordered.map(({ month }) => month)).size !== 12)
		throw new Error("Custom climate scripts require one average for each month")
	return {
		width: downscale.width,
		height: downscale.height,
		temperatureMonthly: ordered.map(({ snapshot }) =>
			GCM_DOWNSCALE.temperature({
				downscale,
				values: GCM_FIELDS.values({ snapshot, mode: "airTemperature" }),
			}),
		),
		precipitationMonthly: ordered.map(({ snapshot }) =>
			GCM_DOWNSCALE.interpolate({
				downscale,
				values: GCM_FIELDS.values({ snapshot, mode: "precipitation" }),
			}).map((rate) => Math.max(0, rate) * monthDays),
		),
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
			(candidate.id as number) > 255 ||
			typeof candidate.code !== "string" ||
			candidate.code.length === 0 ||
			typeof candidate.name !== "string" ||
			candidate.name.length === 0 ||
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
			color: color as [number, number, number],
		}
	})
}

function validateResult(
	value: unknown,
	{ width, height }: ClimateScriptInput,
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
			"Climate script classes must be an array of IDs from 0 to 255",
		)
	const classValues = Array.from(rawClasses as ArrayLike<number>)
	if (classValues.length !== width * height)
		throw new Error(
			"Climate script must return one class per downscaled grid cell",
		)
	if (
		classValues.some(
			(classId) => !Number.isInteger(classId) || classId < 0 || classId > 255,
		)
	)
		throw new Error("Climate script class IDs must be integers from 0 to 255")
	const classes = Uint8Array.from(classValues)
	const legend = validateLegend(result.legend)
	const knownIds = new Set(legend.map(({ id }) => id))
	if (classes.some((classId) => !knownIds.has(classId)))
		throw new Error("Climate script classes must all have a legend entry")
	return { width, height, classes, legend }
}

async function executeJavaScript(
	source: string,
	climate: ClimateScriptInput,
): Promise<unknown> {
	const execute = new Function(
		"input",
		`"use strict"; return (async () => { ${source}\n })()`,
	) as (input: ClimateScriptInput) => Promise<unknown>
	return execute(climate)
}

async function executePython(
	source: string,
	climate: ClimateScriptInput,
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
		temperatureMonthly: climate.temperatureMonthly.map((month) =>
			Array.from(month),
		),
		precipitationMonthly: climate.precipitationMonthly.map((month) =>
			Array.from(month),
		),
	}
	pyodide.globals.set("_climate_input_json", JSON.stringify(pythonInput))
	const output = await pyodide.runPythonAsync(
		`${source}
import json
json.dumps(classify(json.loads(_climate_input_json)))`,
	)
	return JSON.parse(String(output))
}

async function run({
	request,
	resultPort,
}: GcmCustomClimateMessage): Promise<void> {
	try {
		const climate = input(request)
		const result =
			request.script.language === "python"
				? await executePython(request.script.source, climate)
				: await executeJavaScript(request.script.source, climate)
		resultPort.postMessage(validateResult(result, climate))
	} catch (error) {
		resultPort.postMessage({
			error: error instanceof Error ? error.message : String(error),
		})
	}
}

self.onmessage = ({ data }: MessageEvent<GcmCustomClimateMessage>) => {
	void run(data)
}
