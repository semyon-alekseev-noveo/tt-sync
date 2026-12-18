import * as path from "path";
import {resolve} from "path";
import { builtinModules as builtins } from "node:module";
import {svelte, vitePreprocess} from '@sveltejs/vite-plugin-svelte';
import {type UserConfig} from "vite";
import {viteStaticCopy} from "vite-plugin-static-copy";
import {configDefaults, defineConfig} from "vitest/config";
import {pathToFileURL} from "node:url";

const DEV_PATH = path.join("..", "test-vault", ".obsidian", "plugins", "tickticksync-abyss");
// const DEV_PATH = path.join("G:\\My Drive\\SyncFolder\\Obsidian\\", "test-vault-syncthing", ".obsidian", "plugins", "tickticksync-abyss");
function getOutDir(prod: boolean): string | undefined {
	if (!prod)
		return DEV_PATH;
	return undefined;
}

export default defineConfig(({mode}) => {
	const prod = mode === 'production';
	return {
		resolve: {
			tsconfigPaths: true,
		},
		plugins: [
			svelte({
				preprocess: [vitePreprocess()]
			}),
			viteStaticCopy({
				targets: [
					{
						src: "./manifest.json",
						dest: "",
					},
				],
			}),

		],
		build: {
			// We aren't building a website, so we build in library mode
			lib: {
				entry: resolve(__dirname, "src/main.ts"),
				fileName: "main",
				formats: ["cjs"],
			},
			minify: prod,
			sourcemap: prod ? false : 'inline',
			rollupOptions: {
				external: [
					"obsidian",
					"electron",
					"typescript",
					"@codemirror/autocomplete",
					"@codemirror/collab",
					"@codemirror/commands",
					"@codemirror/language",
					"@codemirror/lint",
					"@codemirror/search",
					"@codemirror/state",
					"@codemirror/view",
					"@lezer/common",
					"@lezer/highlight",
					"@lezer/lr",
					...builtins,
				],
				output: {
					// Overwrite default Vite output fileName
					codeSplitting: false,
					manualChunks: undefined,
					entryFileNames: 'main.js',
					chunkFileNames: 'main.js',
					assetFileNames: 'styles.css',
					sourcemapBaseUrl: pathToFileURL(
						DEV_PATH,
					).toString(),
				},

				// Ensure Node/Electron globals aren’t polyfilled into browser code
				optimizeDeps: {
					exclude: [
						'electron',
						'@capacitor/browser'
					]
				},
				// Prevent Vite from trying to polyfill Node built-ins for browser
				define: {
					'process.env': {}
				}
			},
			outDir: getOutDir(prod),
		},
		test: {
			watch: false,
			exclude: [...configDefaults.exclude, ".direnv/**/*"],
			globals: true,
			environment: "jsdom",
			alias: {
				obsidian: resolve(__dirname, "src/test/AppPluginDefinitions.ts"),
				"@": resolve(__dirname, "src"),
			},
			setupFiles: ["./vitest-setup.ts"],
			coverage: {
				provider: "v8",
				reportsDirectory: "coverage",
				reporter: ["text-summary", "json-summary", "lcov"],
				include: ["src/**/*.{ts,svelte}"],
				exclude: ["src/test/**", "src/**/*.test.ts", "src/**/*.d.ts"],
				// Ratchet: initial floors are the measured 2026-12-18 baseline (see docs/TEST-COVERAGE-BASELINE.md).
				// Raise them as tests improve; never lower them without a documented reason.
				thresholds: {
					statements: 44,
					branches: 48,
					functions: 48,
					lines: 46,
					"src/sync/**": { statements: 71, branches: 62, functions: 81, lines: 73 },
					"src/taskParser/**": { statements: 77, branches: 71, functions: 80, lines: 78 },
					"src/api/**": { statements: 38, branches: 47, functions: 50, lines: 38 },
					"src/db/**": { statements: 56, branches: 37, functions: 50, lines: 60 },
					"src/repositories/**": { statements: 29, branches: 38, functions: 40, lines: 29 },
					"src/services/**": { statements: 31, branches: 26, functions: 34, lines: 31 },
					"src/utils/**": { statements: 62, branches: 59, functions: 57, lines: 60 },
					"src/ui/**": { statements: 5, branches: 7, functions: 6, lines: 8 },
					"src/modals/**": { statements: 4, branches: 5, functions: 6, lines: 4 },
					"src/query/**": { statements: 36, branches: 42, functions: 22, lines: 39 },
					"src/redo/**": { statements: 45, branches: 46, functions: 31, lines: 51 },
					"src/*.ts": { statements: 69, branches: 67, functions: 80, lines: 68 },
				},
			},
		},
	} as UserConfig;
});
