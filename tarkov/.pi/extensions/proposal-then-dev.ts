/**
 * Proposal → Dev Router
 *
 * A virtual model that uses Anthropic Claude Haiku 5.5 for OpenSpec proposal
 * work and then switches to DeepSeek V4 Flash for development/implementation.
 *
 * Routing:
 *   - First request (no state) → Haiku 5.5 for proposal phase
 *   - Continuations/retries within the same turn stay on Haiku 5.5
 *   - Subsequent user messages stay on Haiku 5.5 until the user explicitly
 *     signals intent to implement (e.g. "apply", "implement", "let's start")
 *   - Once switched, all subsequent requests stay on DeepSeek V4 Flash
 *
 * Usage:
 *   pi --model my-router/proposal-then-dev
 *   or select via /model in interactive mode
 */

import type { Message } from "@earendil-works/pi-ai";
import type { ExtensionAPI, ExtensionContext, ModelRoute, ModelRouteRequest } from "@earendil-works/pi-coding-agent";

const PROVIDER = "openrouter";
const PROPOSAL_MODEL_ID = "anthropic/claude-haiku-5.5";
const IMPLEMENT_MODEL_ID = "deepseek/deepseek-v4-flash";

/** Phrases in a user message that signal intent to move to implementation. */
const IMPLEMENT_TRIGGERS = [
	"apply",
	"implement",
	"start implementing",
	"let's implement",
	"let's start",
	"let's begin",
	"let's do it",
	"proceed",
	"go ahead",
	"execute",
	"begin development",
	"start development",
	"time to build",
];

interface RouterState {
	phase: "proposal" | "implementation";
}

/** Get the text content of the last user message. */
function lastUserText(messages: readonly Message[]): string {
	const content = messages.filter((m) => m.role === "user").at(-1)?.content ?? "";
	if (typeof content === "string") return content;
	return content.flatMap((block) => (block.type === "text" ? [block.text] : [])).join("\n");
}

/** Check if the user's latest message signals intent to implement. */
function wantsToImplement(messages: readonly Message[]): boolean {
	const text = lastUserText(messages).toLowerCase();
	return IMPLEMENT_TRIGGERS.some((trigger) => text.includes(trigger));
}

function routeTo(
	request: ModelRouteRequest<RouterState>,
	ctx: ExtensionContext,
	modelId: string,
	state?: RouterState,
): ModelRoute<RouterState> {
	const model = ctx.modelRegistry.find(PROVIDER, modelId);
	if (!model) throw new Error(`Model ${PROVIDER}/${modelId} is not in the catalog`);
	return { model, thinkingLevel: request.thinkingLevel, state };
}

export default function (pi: ExtensionAPI) {
	pi.registerVirtualModel<RouterState>({
		provider: "my-router",
		id: "proposal-then-dev",
		name: "Proposal → Dev",
		description: "Haiku 5.5 for proposal, DeepSeek V4 Flash for development",
		thinkingLevels: ["low", "medium", "high"],
		contextWindow: 1_000_000,
		maxTokens: 128_000,
		async route(request, ctx) {
			const state = request.state;

			// First request ever → Haiku 5.5 for proposal phase
			if (!state) {
				return routeTo(request, ctx, PROPOSAL_MODEL_ID, { phase: "proposal" });
			}

			// Proposal phase: stay on Haiku until user explicitly signals implementation
			if (state.phase === "proposal" && request.reason === "user") {
				if (wantsToImplement(request.messages)) {
					return routeTo(request, ctx, IMPLEMENT_MODEL_ID, { phase: "implementation" });
				}
				// Still refining the proposal — stay on Haiku
				return routeTo(request, ctx, PROPOSAL_MODEL_ID, state);
			}

			// Stay on current model (continuations/retries/direct within same turn)
			const currentModelId = state.phase === "proposal" ? PROPOSAL_MODEL_ID : IMPLEMENT_MODEL_ID;
			return routeTo(request, ctx, currentModelId, state);
		},
	});
}