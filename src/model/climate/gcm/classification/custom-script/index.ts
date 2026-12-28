import type {
	GcmCustomClimateMessage,
	GcmCustomClimateRequest,
	GcmCustomClimateResult,
} from "@/model/climate/gcm/classification/custom-script/types"

const SCRIPT_TIMEOUT_MS = 60_000

function run({
	request,
	signal,
}: {
	request: GcmCustomClimateRequest
	signal: AbortSignal
}): Promise<GcmCustomClimateResult> {
	return new Promise((resolve, reject) => {
		if (signal.aborted) {
			reject(new DOMException("Climate script cancelled", "AbortError"))
			return
		}
		const worker = new Worker(new URL("./worker.ts", import.meta.url), {
			type: "module",
		})
		const channel = new MessageChannel()
		let timeout: ReturnType<typeof setTimeout>
		const dispose = () => {
			clearTimeout(timeout)
			channel.port1.close()
			worker.terminate()
			signal.removeEventListener("abort", abort)
		}
		const abort = () => {
			dispose()
			reject(new DOMException("Climate script cancelled", "AbortError"))
		}
		signal.addEventListener("abort", abort, { once: true })
		timeout = setTimeout(() => {
			dispose()
			reject(new Error("Climate script exceeded the 60 second time limit"))
		}, SCRIPT_TIMEOUT_MS)
		worker.onerror = (event) => {
			dispose()
			reject(new Error(event.message || "Climate script failed"))
		}
		channel.port1.onmessage = ({
			data,
		}: MessageEvent<GcmCustomClimateResult | { error: string }>) => {
			dispose()
			if ("error" in data) reject(new Error(data.error))
			else resolve(data)
		}
		channel.port1.onmessageerror = () => {
			dispose()
			reject(new Error("Unable to read climate script result"))
		}
		try {
			worker.postMessage(
				{
					request,
					resultPort: channel.port2,
				} satisfies GcmCustomClimateMessage,
				[channel.port2],
			)
		} catch (error) {
			dispose()
			reject(error)
		}
	})
}

export const GCM_CUSTOM_CLIMATE_SCRIPT = { run }
