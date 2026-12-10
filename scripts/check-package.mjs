import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { publint } from 'publint';
import { formatMessage } from 'publint/utils';

const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
const failures = [];
const fail = (tool, detail) => {
    failures.push(detail);
    console.error(`[${pkg.name}] ${tool}: ${detail}`);
};

const packTarball = (dir) =>
    JSON.parse(
        execFileSync(
            'pnpm',
            ['pack', '--config.ignore-scripts=true', '--json', '--pack-destination', dir],
            { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] },
        ),
    ).filename;

const runPublint = async (tarball) => {
    const buf = readFileSync(tarball);
    const { messages, pkg: packed } = await publint({
        pack: { tarball: buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) },
    });

    for (const message of messages) {
        const text = formatMessage(message, packed);
        if (message.type === 'suggestion') console.log(`[${pkg.name}] publint suggestion: ${text}`);
        else fail('publint', `${message.type}: ${text}`);
    }
};

const runAttw = (tarball) => {
    const manifest = createRequire(import.meta.url).resolve('@arethetypeswrong/cli/package.json');
    const bin = path.join(
        path.dirname(manifest),
        JSON.parse(readFileSync(manifest, 'utf8')).bin.attw,
    );

    const cssEntrypoints = Object.entries(pkg.exports ?? {})
        .filter(([, target]) => typeof target === 'string' && target.endsWith('.css'))
        .map(([entrypoint]) => entrypoint);
    const exclude = cssEntrypoints.length ? ['--exclude-entrypoints', ...cssEntrypoints] : [];

    const { status } = spawnSync(
        process.execPath,
        [bin, tarball, '--profile', 'node16', ...exclude],
        {
            stdio: 'inherit',
        },
    );
    if (status !== 0) fail('attw', `exited with ${status}, see the table above`);
};

const CLIENT_APIS = [
    'createContext',
    'useState',
    'useEffect',
    'useLayoutEffect',
    'useInsertionEffect',
    'useRef',
    'useReducer',
    'useContext',
    'useSyncExternalStore',
    'useImperativeHandle',
    'useTransition',
    'useDeferredValue',
    'useOptimistic',
    'useActionState',
    'useEffectEvent',
    'startTransition',
    'Component',
    'PureComponent',
];
const apiPattern = CLIENT_APIS.join('|');

const walk = (dir) =>
    readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
        entry.isDirectory() ? walk(path.join(dir, entry.name)) : [path.join(dir, entry.name)],
    );

const DIRECTIVE_PROLOGUE = /^(?:\s|\/\/.*|\/\*[\s\S]*?\*\/|(["'])[^"'\n]*\1;?)*/;

const hasDirective = (code) =>
    DIRECTIVE_PROLOGUE.exec(code)[0]
        .replace(/\/\/.*|\/\*[\s\S]*?\*\//g, '')
        .match(/(["'])use client\1/) !== null;

const usesClientApi = (code) => {
    const src = code.replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, '');

    const named = [
        ...src.matchAll(/import\s*(?:[\w$]+\s*,\s*)?\{([^}]*)\}\s*from\s*["']react["']/g),
    ];
    if (
        named.some(([, list]) =>
            list.split(',').some((s) => CLIENT_APIS.includes(s.trim().split(/\s+as\s+/)[0])),
        )
    ) {
        return true;
    }
    if (new RegExp(`require\\(["']react["']\\)\\)?\\.(?:${apiPattern})\\b`).test(src)) return true;

    const bindings = [
        ...src.matchAll(
            /import\s+(?:\*\s+as\s+)?([\w$]+)\s*(?:,\s*\{[^}]*\})?\s*from\s*["']react["']/g,
        ),
        ...src.matchAll(/(?:let|const|var)\s+([\w$]+)\s*=\s*require\(["']react["']\)/g),
    ].map(([, name]) => name);
    return bindings.some((name) =>
        new RegExp(`\\b${name}(?:\\.default)?\\.(?:${apiPattern})\\b`).test(src),
    );
};

const preservedModuleSource = (file) => {
    const name = file.replace(/\.(?:mjs|cjs)$/, '');
    return ['.ts', '.tsx'].map((ext) => path.join('src', name + ext)).find(existsSync);
};

const records = () =>
    walk('dist')
        .filter((file) => /\.(?:mjs|cjs)$/.test(file))
        .map((file) => {
            const rel = path.relative('dist', file).split(path.sep).join('/');
            const code = readFileSync(file, 'utf8');
            const source = preservedModuleSource(rel);
            return {
                file: rel,
                hasDirective: hasDirective(code),
                usesClientApi: usesClientApi(code),
                srcHasDirective: source ? hasDirective(readFileSync(source, 'utf8')) : false,
            };
        });

const rules = [
    {
        name: 'preserve',
        predicate: (r) => r.srcHasDirective && !r.hasDirective,
        message: "src module has 'use client' but the built file does not start with it",
    },
    {
        name: 'missing',
        predicate: (r) => r.usesClientApi && !r.hasDirective,
        message: "uses a React client API without 'use client' at the top",
    },
    {
        name: 'no-propagation',
        predicate: (r) => /^index\.(?:mjs|cjs)$/.test(r.file) && r.hasDirective,
        message:
            "package entry must not carry 'use client', it would turn every export into a client module",
    },
];

const runUseClient = () => {
    if (!existsSync('dist')) return fail('use-client', 'dist is missing, run the build first');

    const all = records();
    for (const { name, predicate, message } of rules) {
        for (const record of all.filter(predicate)) {
            fail(`use-client/${name}`, `dist/${record.file}: ${message}`);
        }
    }
};

const failOnUnexportedComponents = () => {
    const hasWildcardExport = Boolean(pkg.exports?.['./*']);
    if (!existsSync('src/components') || hasWildcardExport) return;
    for (const name of readdirSync('src/components')) {
        const declared = pkg.exports?.[`./${name}`];
        if (existsSync(path.join('src/components', name, 'index.ts')) && !declared) {
            fail(
                'exports',
                `src/components/${name} has no "./${name}" entry in package.json exports`,
            );
        }
    }
};

const tmp = mkdtempSync(path.join(tmpdir(), 'check-package-'));
try {
    const tarball = packTarball(tmp);
    await runPublint(tarball);
    runAttw(tarball);
    runUseClient();
    failOnUnexportedComponents();
} finally {
    rmSync(tmp, { recursive: true, force: true });
}

if (failures.length) {
    console.error(`[${pkg.name}] check:package failed with ${failures.length} problem(s)`);
    process.exitCode = 1;
} else {
    console.log(`[${pkg.name}] check:package passed`);
}
