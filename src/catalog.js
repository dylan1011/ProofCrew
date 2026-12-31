// @ts-check
// Shortcuts for well-known services and agent tools, so people do not have to look up addresses and commands.
// Nothing depends on this list: every other service and tool can be connected with its own address or command.

/** @typedef {{ name: string, url: string, speaks: 'openai' | 'anthropic', header?: 'bearer' | 'x-api-key' | 'api-key', key: string }} Service */
/** "key" says where a key is made. Empty means that no key is needed. @type {Readonly<Record<string, Service>>} */
export const SERVICES = Object.freeze({
  openai: { name: 'OpenAI', url: 'https://api.openai.com/v1', speaks: 'openai', key: 'https://platform.openai.com/api-keys' },
  anthropic: { name: 'Anthropic API', url: 'https://api.anthropic.com', speaks: 'anthropic', header: 'x-api-key', key: 'https://console.anthropic.com/settings/keys' },
  gemini: { name: 'Google Gemini', url: 'https://generativelanguage.googleapis.com/v1beta/openai', speaks: 'openai', key: 'https://aistudio.google.com/apikey' },
  xai: { name: 'xAI', url: 'https://api.x.ai/v1', speaks: 'openai', key: 'https://console.x.ai' },
  mistral: { name: 'Mistral', url: 'https://api.mistral.ai/v1', speaks: 'openai', key: 'https://console.mistral.ai/api-keys' },
  deepseek: { name: 'DeepSeek', url: 'https://api.deepseek.com/v1', speaks: 'openai', key: 'https://platform.deepseek.com/api_keys' },
  moonshot: { name: 'Moonshot (Kimi)', url: 'https://api.moonshot.ai/v1', speaks: 'openai', key: 'https://platform.moonshot.ai' },
  zai: { name: 'Z.ai (GLM)', url: 'https://api.z.ai/api/paas/v4', speaks: 'openai', key: 'https://z.ai' },
  qwen: { name: 'Alibaba Cloud (Qwen)', url: 'https://dashscope-intl.aliyuncs.com/compatible-mode/v1', speaks: 'openai', key: 'https://www.alibabacloud.com/product/modelstudio' },
  minimax: { name: 'MiniMax', url: 'https://api.minimax.io/anthropic', speaks: 'anthropic', key: 'https://platform.minimax.io' },
  groq: { name: 'Groq', url: 'https://api.groq.com/openai/v1', speaks: 'openai', key: 'https://console.groq.com/keys' },
  together: { name: 'Together AI', url: 'https://api.together.xyz/v1', speaks: 'openai', key: 'https://api.together.ai' },
  fireworks: { name: 'Fireworks AI', url: 'https://api.fireworks.ai/inference/v1', speaks: 'openai', key: 'https://fireworks.ai' },
  cerebras: { name: 'Cerebras', url: 'https://api.cerebras.ai/v1', speaks: 'openai', key: 'https://cloud.cerebras.ai' },
  huggingface: { name: 'Hugging Face', url: 'https://router.huggingface.co/v1', speaks: 'openai', key: 'https://huggingface.co/settings/tokens' },
  nvidia: { name: 'NVIDIA', url: 'https://integrate.api.nvidia.com/v1', speaks: 'openai', key: 'https://build.nvidia.com' },
  vercel: { name: 'Vercel AI Gateway', url: 'https://ai-gateway.vercel.sh', speaks: 'anthropic', key: 'https://vercel.com/docs/ai-gateway' },
  lmstudio: { name: 'LM Studio', url: 'http://127.0.0.1:1234/v1', speaks: 'openai', key: '' },
  llamacpp: { name: 'llama.cpp', url: 'http://127.0.0.1:8080/v1', speaks: 'openai', key: '' },
  vllm: { name: 'vLLM', url: 'http://127.0.0.1:8000/v1', speaks: 'openai', key: '' },
  litellm: { name: 'LiteLLM', url: 'http://127.0.0.1:4000', speaks: 'anthropic', key: '' },
});

/** @typedef {{ name: string, command: string, stdin?: boolean, home: string[], keys: string[], signIn: string, install: string, env?: Record<string, string>, note?: string }} AgentTool */
/**
 * The command is not a shell line. {prompt}, {model}, {dir} and {tmp} are filled in as single arguments.
 * A part in [square brackets] is left out when no model is chosen. "stdin" sends the job through the standard input.
 * @type {Readonly<Record<string, AgentTool>>}
 */
export const AGENT_TOOLS = Object.freeze({
  opencode: { name: 'OpenCode', command: 'opencode run --auto [--model {model}] {prompt}', home: ['.config/opencode', '.local/share/opencode', '.local/state/opencode', '.cache/opencode'], keys: ['OPENCODE_'], signIn: 'opencode auth login', install: 'https://opencode.ai/docs' },
  copilot: { name: 'GitHub Copilot CLI', command: 'copilot -s --no-ask-user --no-auto-update --allow-all-tools --allow-all-paths [--model {model}] -p {prompt}', home: ['.copilot'], keys: ['COPILOT_', 'GH_TOKEN', 'GITHUB_TOKEN'], signIn: 'copilot login', install: 'https://docs.github.com/copilot/how-tos/copilot-cli' },
  'gemini-cli': { name: 'Gemini CLI', command: 'gemini --yolo [-m {model}] -p {prompt}', home: ['.gemini'], keys: ['GEMINI_', 'GOOGLE_'], signIn: 'gemini', install: 'https://geminicli.com/docs' },
  'qwen-code': { name: 'Qwen Code', command: 'qwen --yolo [-m {model}] -p {prompt}', home: ['.qwen'], keys: ['QWEN_', 'DASHSCOPE_', 'OPENAI_'], signIn: 'qwen', install: 'https://qwenlm.github.io/qwen-code-docs' },
  grok: { name: 'Grok Build', command: 'grok --no-auto-update --always-approve [-m {model}] -p {prompt}', home: ['.grok'], keys: ['XAI_', 'GROK_'], signIn: 'grok', install: 'https://docs.x.ai/build/overview' },
  goose: { name: 'Goose', command: 'goose run --no-session --quiet [--model {model}] -i -', stdin: true, home: ['.config/goose', '.local/share/goose', '.local/state/goose'], keys: ['GOOSE_'], env: { GOOSE_MODE: 'auto' }, signIn: 'goose configure', install: 'https://goose-docs.ai' },
  droid: { name: 'Factory Droid', command: 'droid exec --skip-permissions-unsafe [-m {model}] {prompt}', home: ['.factory'], keys: ['FACTORY_'], signIn: 'droid', install: 'https://docs.factory.ai' },
  kiro: { name: 'Kiro CLI', command: 'kiro-cli chat --no-interactive --trust-all-tools {prompt}', home: ['.kiro', '.local/share/kiro-cli'], keys: ['KIRO_'], signIn: 'kiro-cli login', install: 'https://kiro.dev/docs/cli', note: 'Choose its model with its own settings.' },
  cline: { name: 'Cline CLI', command: 'cline -y {prompt}', home: ['.cline'], keys: ['CLINE_'], signIn: 'cline auth', install: 'https://docs.cline.bot/cli/overview', note: 'Choose its model with its own settings.' },
  amp: { name: 'Amp', command: 'amp --dangerously-allow-all -x {prompt}', home: ['.config/amp', '.local/share/amp', '.cache/amp'], keys: ['AMP_'], signIn: 'amp login', install: 'https://ampcode.com/manual', note: 'Amp chooses the model itself.' },
  aider: { name: 'Aider', command: 'aider --yes-always --no-auto-commits --no-check-update [--model {model}] --message {prompt}', home: ['.aider'], keys: ['AIDER_', 'OPENAI_', 'ANTHROPIC_', 'GEMINI_', 'DEEPSEEK_'], signIn: 'aider', install: 'https://aider.chat/docs', note: 'It changes files, but it runs few commands itself. It fits the developers better than the test lab.' },
  crush: { name: 'Crush', command: 'crush run --yolo {prompt}', home: ['.config/crush', '.local/share/crush'], keys: ['CRUSH_'], signIn: 'crush', install: 'https://github.com/charmbracelet/crush', note: 'Choose its model with its own settings.' },
});
